import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readManifest, imageReference } from '../src/manifest.mjs';
import { parseJsonc } from '../../bio-plane/scripts/jsonc.mjs';
import { containerDescriptor, discoverMembers, isGuarded } from '../../bio-plane/scripts/fleet-bundle.mjs';
import { installRuntime, loadWorker, fakeCtx } from './stubs/runtime.mjs';
import { stubSdk, success, startRunner } from './helpers.mjs';
/** @import { JsonValue, JsonObject } from '../../bio-plane/scripts/jsonc.mjs' */
/** @import { FleetMember, FleetMarker } from '../../bio-plane/scripts/fleet-bundle.mjs' */

/** @typedef {{ skip?: boolean | string, todo?: boolean | string, timeout?: number }} TestOptions a test's options, as node:test takes them */
/** @typedef {{ fetch: (request: Request) => Promise<Response> }} ProxyFetch the outbound proxy a test drives */

// R35 (N1197, K3611): the class answers every request 410 and passes nothing to its container, so the tests that drive
// its `fetch` are suspended, not deleted; they run again when R35 is lifted.
/** @type {TestOptions} */
const SUSPENDED = { skip: 'suspended while R35 holds: the class answers 410 and passes nothing to its container' };

const WRANGLER_URL = new URL('../wrangler.jsonc', import.meta.url);
/** @returns {JsonObject} the configuration, checked to be an object before it is read */
const wrangler = () => objectOf(parseJsonc(readFileSync(WRANGLER_URL, 'utf8'), 'wrangler.jsonc'));
/** @param {JsonValue | undefined} v @returns {JsonObject} v, checked to be a JSON object */
function objectOf(v) { assert.ok(v && typeof v === 'object' && !Array.isArray(v)); return v; }
/** @param {JsonValue | undefined} v @returns {JsonValue[]} v, checked to be a JSON array */
function arrayOf(v) { assert.ok(Array.isArray(v)); return v; }
/** @param {JsonValue | undefined} v @returns {string} v, checked to be a string */
function textOf(v) { assert.ok(typeof v === 'string'); return v; }
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const UNPUBLISHED = 'UNPUBLISHED';

test('R13 the wrangler configuration declares the container: class, binding, migration, max_instances, image by digest', () => {
  const w = wrangler(), m = readManifest();
  assert.equal(w.name, 'agent-runner');
  assert.equal(w.account_id, '20b533579290b9b93168345edd3b7f72');
  assert.equal(w.main, m.bundle.outfile, 'the guarded bundle of the Worker deploys');
  const containers = arrayOf(w.containers);
  assert.equal(containers.length, 1);
  const c = objectOf(containers[0]);
  assert.equal(c.class_name, 'AgentRunner');
  const max = c.max_instances;
  assert.ok(typeof max === 'number' && Number.isInteger(max) && max >= 1);
  assert.deepEqual(objectOf(w.durable_objects).bindings, [{ name: 'AGENT_RUNNER', class_name: 'AgentRunner' }]);
  assert.ok(arrayOf(w.migrations).some((g) => arrayOf(objectOf(g).new_sqlite_classes || []).includes('AgentRunner')), 'a SQLite-backed class migration');
  // the image is named only as <repository>@sha256:<64 hex>, the marker's digest; UNPUBLISHED until the release writes it
  const image = textOf(c.image);
  const at = image.lastIndexOf('@');
  assert.ok(at > 0, 'named by digest, never by tag');
  assert.equal(image.slice(0, at), m.image.repository);
  const digest = image.slice(at + 1);
  if (m.image.digest === null) assert.equal(digest, `sha256:${UNPUBLISHED}`);
  else { assert.match(digest, DIGEST); assert.equal(image, imageReference(m)); }
});

test('R13 the image\'s base is pinned by digest', () => {
  const froms = readFileSync(new URL('../Dockerfile', import.meta.url), 'utf8').split('\n').filter((l) => /^FROM\s/i.test(l));
  assert.ok(froms.length >= 1);
  for (const f of froms) assert.match(f, /^FROM\s+\S+@sha256:[0-9a-f]{64}(\s|$)/, f);
});

test('R13 R10 the egress, the model API and the sign-in\'s host only, is declared in the member\'s own configuration and applied by its class', SUSPENDED, async () => {
  assert.deepEqual(readManifest().egress, ['api.anthropic.com', 'platform.claude.com']);
  // the image trusts the CA through which HTTPS egress is applied, and passes it to the query (runner R2's env)
  assert.match(readFileSync(new URL('../Dockerfile', import.meta.url), 'utf8'), /NODE_EXTRA_CA_CERTS=\/etc\/cloudflare\/certs\/cloudflare-containers-ca\.crt/);
  const restore = installRuntime();
  const { sdk } = stubSdk(async () => success());
  const image = await startRunner(sdk);
  let restoreFetch = () => {};
  try {
    const mod = await loadWorker();
    const ctx = fakeCtx(image.base);
    await new mod.AgentRunner(ctx, {}).fetch(new Request('https://agent-runner/version'));
    const [start] = ctx.seen.starts;
    assert.ok(start && typeof start === 'object' && 'enableInternet' in start);
    assert.equal(start.enableInternet, false, 'no internet but the allowed hosts');
    const https = ctx.seen.intercepts.filter((i) => i.scheme === 'https');
    const http = ctx.seen.intercepts.filter((i) => i.scheme === 'http');
    assert.ok(https.some((i) => i.host === '*'), 'all HTTPS goes through the outbound proxy');
    assert.ok(http.some((i) => i.host === '*'), 'all HTTP goes through the outbound proxy');
    for (const i of ctx.seen.intercepts) {
      const props = i.props;
      assert.ok(props && typeof props === 'object' && 'allowedHosts' in props && 'enableInternet' in props);
      assert.deepEqual(props.allowedHosts, ['api.anthropic.com', 'platform.claude.com']);
      assert.equal(props.enableInternet, false);
    }
    // the proxy with those props: the model API and the sign-in's token host pass, anything else is refused
    /** @type {string[]} */
    const passed = [];
    const fetchStub = mock.property(globalThis, 'fetch', async (/** @type {string | URL | Request} */ req) => {
      assert.ok(req instanceof Request); passed.push(new URL(req.url).hostname); return new Response('{}', { status: 200 });
    });
    restoreFetch = () => fetchStub.mock.restore();
    const first = https[0];
    assert.ok(first);
    /** @type {ProxyFetch} the library's proxy, as the bundle exports it */
    const proxy = new mod.ContainerProxy({ props: first.props }, {});
    for (const url of ['https://api.anthropic.com/v1/messages', 'http://api.anthropic.com/', 'https://platform.claude.com/v1/oauth/token']) {
      assert.equal((await proxy.fetch(new Request(url, { method: 'POST' }))).status, 200, url);
    }
    for (const url of ['https://example.com/', 'https://statsig.anthropic.com/', 'http://169.254.169.254/latest', 'https://api.anthropic.com.evil.test/',
      'https://claude.ai/', 'https://claude.com/cai/oauth/authorize', 'https://x.platform.claude.com/', 'https://mcp-proxy.anthropic.com/']) {
      assert.equal((await proxy.fetch(new Request(url))).status, 520, url);
    }
    assert.deepEqual(passed, ['api.anthropic.com', 'api.anthropic.com', 'platform.claude.com']);
  } finally { restoreFetch(); restore(); await image.stop(); }
});

// While R35 holds the container never starts, so the egress is read from what the class declares for its start, and
// the library's proxy is given those same props.
test('R13 R10 the class declares the egress, the model API and the sign-in\'s host only, from the member\'s own configuration', async () => {
  const egress = ['api.anthropic.com', 'platform.claude.com'];
  assert.deepEqual(readManifest().egress, egress);
  assert.match(readFileSync(new URL('../Dockerfile', import.meta.url), 'utf8'), /NODE_EXTRA_CA_CERTS=\/etc\/cloudflare\/certs\/cloudflare-containers-ca\.crt/);
  const restore = installRuntime();
  let restoreFetch = () => {};
  try {
    const mod = await loadWorker();
    const runner = new mod.AgentRunner(fakeCtx('127.0.0.1:9'), {});
    assert.deepEqual(runner.allowedHosts, egress);
    assert.equal(runner.enableInternet, false, 'no internet but the allowed hosts');
    assert.equal(runner.interceptHttps, true, 'all HTTPS goes through the outbound proxy');
    const byHost = mod.AgentRunner.outboundByHost;
    assert.ok(byHost);
    assert.deepEqual(Object.keys(byHost).sort(), [...egress].sort(), 'one handler per egress host');
    /** @type {string[]} */
    const passed = [];
    const fetchStub = mock.property(globalThis, 'fetch', async (/** @type {string | URL | Request} */ req) => {
      assert.ok(req instanceof Request); passed.push(new URL(req.url).hostname); return new Response('{}', { status: 200 });
    });
    restoreFetch = () => fetchStub.mock.restore();
    /** @type {ProxyFetch} the library's proxy, as the bundle exports it */
    const proxy = new mod.ContainerProxy({ props: { allowedHosts: runner.allowedHosts, enableInternet: runner.enableInternet, interceptAll: true } }, {});
    for (const url of ['https://api.anthropic.com/v1/messages', 'https://platform.claude.com/v1/oauth/token'])
      assert.equal((await proxy.fetch(new Request(url, { method: 'POST' }))).status, 200, url);
    for (const url of ['https://example.com/', 'https://claude.ai/', 'https://api.anthropic.com.evil.test/', 'http://169.254.169.254/latest'])
      assert.equal((await proxy.fetch(new Request(url))).status, 520, url);
    assert.deepEqual(passed, ['api.anthropic.com', 'platform.claude.com']);
  } finally { restoreFetch(); restore(); }
});

test('R14 the marker states kind, image, bundle, class_name, max_instances, bind and image.digest for bundler', () => {
  const m = readManifest();
  assert.equal(m.kind, 'container');
  assert.equal(typeof m.image, 'object');
  assert.ok(m.image.digest === null || DIGEST.test(m.image.digest), 'sha256:<64 lowercase hex>, or null until the release');
  assert.equal(m.class_name, 'AgentRunner');
  assert.equal(m.max_instances, objectOf(arrayOf(wrangler().containers)[0]).max_instances, 'one figure in the marker and the config');
  assert.deepEqual(m.bind, [{ member: 'agent-worker', binding: 'RUNNER' }]);
  assert.equal(m.bundle.entry, 'src/worker.mjs');
  // bundler lists it and guards its Worker (its R24)
  const listed = discoverMembers().find((x) => x.name === 'agent-runner');
  assert.ok(listed);
  assert.equal(listed.kind, 'container');
  assert.ok(isGuarded(listed));
  // its container.json part (bundler R25): refused by name until the digest is written, then built from these fields
  const names = discoverMembers().map((x) => x.name);
  if (m.image.digest === null) assert.deepEqual(containerDescriptor(listed, names), { missing: ['image.digest'] });
  // the listed member, its marker's image given a digest: the fields containerDescriptor reads, from what is listed
  const bundle = listed.bundle;
  assert.ok(bundle);
  /** @type {FleetMarker} */
  const marker = { class_name: m.class_name, max_instances: m.max_instances, bind: m.bind, image: { ...m.image, digest: 'sha256:' + 'c'.repeat(64) } };
  /** @type {FleetMember} */
  const withDigest = { dir: listed.dir, name: listed.name, abs: listed.abs, bundle, marker };
  assert.deepEqual(containerDescriptor(withDigest, names).descriptor, {
    class_name: 'AgentRunner', image: `${m.image.repository}@sha256:${'c'.repeat(64)}`, scheduling_policy: 'default',
    max_instances: m.max_instances, bind: [{ member: 'agent-worker', binding: 'RUNNER' }],
  });
});

test('R33 the container runs at Cloudflare\'s instance type standard-1, declared in its deploy configuration; its max_instances and image are unchanged', () => {
  const c = objectOf(arrayOf(wrangler().containers)[0]);
  assert.equal(c.instance_type, 'standard-1');
  // control: the figures the container had before R33
  assert.equal(c.max_instances, 10);
  assert.equal(c.image, imageReference(readManifest()), 'the image is the manifest\'s digest-pinned reference, whichever release wrote it');
});
