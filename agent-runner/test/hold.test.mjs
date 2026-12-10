// The Worker class (R25, R26, R30), loaded from its committed bundle over a stubbed runtime whose container's port is
// the real image's server (stubs/runtime.mjs), with a fake clock.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { stubSdk, success, startRunner } from './helpers.mjs';
import { installRuntime, loadWorker, fakeCtx } from './stubs/runtime.mjs';
import { GOOD_CODE } from './stubs/claude-values.mjs';
import { readManifest } from '../src/manifest.mjs';
import { SIGNIN_HOLD_MS, CODE_WAIT_MS, OUTCOME_WAIT_MS } from '../src/waits.mjs';
/** @import { RunnerAnswer } from './helpers.mjs' */

/** @typedef {{ skip?: boolean | string, todo?: boolean | string, timeout?: number }} TestOptions a test's options, as node:test takes them */
/**
 * @typedef {Object} ClassLine a line the class logs (src/worker.mjs): a lifecycle event, an egress call, or a refused one
 * @property {string} event
 * @property {string} [instance_ref]
 * @property {string} [what]
 * @property {number} [ms]
 * @property {string} [error_head]
 * @property {boolean} [signin_hold]
 * @property {string} [host]
 * @property {string} [method]
 * @property {string | null} [path_template]
 * @property {number | null} [status]
 */
/**
 * @typedef {Object} NotStarted the class's own answer when the library cannot start the container (R26)
 * @property {boolean} ok
 * @property {string} code
 * @property {number} status
 * @property {string} detail
 * @property {string} library_detail
 * @property {string} trace
 */
/**
 * @typedef {Object} ClassAnswer a POST's answer through the class: its status and its JSON body
 * @property {number} status
 * @property {RunnerAnswer} body
 */
/** @typedef {(path: string, body: object) => Promise<ClassAnswer>} ClassPost */
/**
 * @typedef {Object} ProxyInstance the class's outbound proxy, as a test drives it
 * @property {(request: Request) => Promise<Response>} fetch
 */
/** @typedef {new (init: { props: object }, env: object) => ProxyInstance} ProxyClass */

// R35 (N1197, K3611): the class answers every request 410 and passes nothing to its container, so the tests that drive
// its `fetch` are suspended, not deleted; they run again when R35 is lifted.
/** @type {TestOptions} */
const SUSPENDED = { skip: 'suspended while R35 holds: the class answers 410 and passes nothing to its container' };

const M = 'member-7d1e';
const MIN = 60_000;
const ID = 'f3a9c1d2e4b5' + '0'.repeat(52);
// The fake clock's start: a fixed instant, not the real clock (R22).
const T0 = Date.UTC(2026, 0, 1);

// The class over the image in `mode`, its clock the runner's mock Date, its stops counted, its console lines kept.
/** @param {string} [mode] */
async function hosted(mode = 'ok') {
  const restore = installRuntime();
  const image = await startRunner(stubSdk(async () => success()).sdk, { mode });
  const mod = await loadWorker();
  const ctx = fakeCtx(image.base);
  ctx.id = { toString: () => ID };
  const runner = new mod.AgentRunner(ctx, {});
  mock.timers.enable({ apis: ['Date'], now: T0 });
  /** @type {ClassLine[]} */
  const lines = [];
  const log = mock.property(console, 'log', /** @param {unknown[]} a */ (...a) => {
    const s = a.join(' ');
    try { lines.push(/** @type {ClassLine} the class's own line */ (JSON.parse(s))); } catch { /* the library's own words */ }
  });
  let stops = 0;
  runner.stop = async () => { stops += 1; };
  /** @type {ClassPost} */
  const post = async (path, body) => {
    const res = await runner.fetch(new Request(`https://agent-runner${path}`, { method: 'POST', body: JSON.stringify(body) }));
    return { status: res.status, body: /** @type {RunnerAnswer} the class's answer: the image's own, passed through */ (await res.json()) };
  };
  await runner.fetch(new Request('https://agent-runner/version'));         // the container is running
  return {
    mod, ctx, runner, image, lines, post, stops: () => stops,
    /** @param {number} ms */
    expire: async (ms) => { mock.timers.tick(ms); await runner.onActivityExpired(); },
    stop: async () => { mock.timers.reset(); log.mock.restore(); restore(); await image.stop(); },
  };
}

test('R25 the hold is from start to the code\'s outcome plus 30 s, 10 min 90 s from R18\'s constants', () => {
  assert.equal(SIGNIN_HOLD_MS, CODE_WAIT_MS + OUTCOME_WAIT_MS + 30_000);
  assert.equal(SIGNIN_HOLD_MS, 10 * MIN + 90_000);
});

test('R25 after a 200 start, expiries at +3 and +9 minutes stop nothing, and one at +12 minutes stops the container', SUSPENDED, async () => {
  const h = await hosted();
  try {
    const s = await h.post('/signin', { member: M });
    assert.equal(s.status, 200);
    assert.equal(typeof await h.ctx.storage.get(h.mod.AgentRunner.HOLD_KEY), 'number', 'the hold is in the class\'s own storage');
    await h.expire(3 * MIN);
    assert.equal(h.stops(), 0, '+3 min: held awake');
    await h.expire(6 * MIN);
    assert.equal(h.stops(), 0, '+9 min: held awake');
    assert.equal(h.image.signin.waiting?.member, M, 'the attempt still waits');
    await h.expire(3 * MIN);
    assert.equal(h.stops(), 1, '+12 min: past the hold, the container stops');
    assert.equal(await h.ctx.storage.get(h.mod.AgentRunner.HOLD_KEY), undefined, 'the hold is cleared');
    const whats = h.lines.filter((l) => l.event === 'runner.lifecycle').map((l) => [l.what, l.signin_hold]);
    assert.deepEqual(whats.filter(([w]) => w === 'held_awake' || w === 'activity_expired'),
      [['held_awake', true], ['held_awake', true], ['activity_expired', false]]);
  } finally { await h.stop(); }
});

test('R25 after a code answer the next expiry stops it; a 409 that keeps the attempt keeps the hold', SUSPENDED, async () => {
  const h = await hosted();
  try {
    const first = await h.post('/signin', { member: M });
    const second = await h.post('/signin', { member: M });
    const superseded = await h.post('/signin/code', { member: M, code: GOOD_CODE, attempt: first.body.attempt });
    assert.equal(superseded.body.code, 'ATTEMPT_SUPERSEDED');
    const bad = await h.post('/signin/code', { member: M, code: '' , attempt: second.body.attempt });
    assert.equal(bad.body.code, 'BAD_CODE');
    await h.expire(5 * MIN);
    assert.equal(h.stops(), 0, 'still held: the attempt waits');
    const done = await h.post('/signin/code', { member: M, code: GOOD_CODE, attempt: second.body.attempt });
    assert.equal(done.status, 200);
    await h.expire(2 * MIN);
    assert.equal(h.stops(), 1, 'the outcome ends the hold');
  } finally { await h.stop(); }
  // a refused code, and a sign-out, end it too
  /** @type {[string, (post: ClassPost) => Promise<ClassAnswer>][]} */
  const ends = [['refuses', (post) => post('/signin/code', { member: M, code: GOOD_CODE })], ['ok', (post) => post('/signout', { member: M })]];
  for (const [mode, end] of ends) {
    const h = await hosted(mode);
    try {
      await h.post('/signin', { member: M });
      await end(h.post);
      await h.expire(2 * MIN);
      assert.equal(h.stops(), 1, mode);
    } finally { await h.stop(); }
  }
});

test('R25 after a start answered 502 the next expiry stops it; control: an instance that never saw start stops at its first expiry', SUSPENDED, async () => {
  const h = await hosted('foreign');
  try {
    assert.equal((await h.post('/signin', { member: M })).status, 502);
    await h.expire(2 * MIN);
    assert.equal(h.stops(), 1);
  } finally { await h.stop(); }
  const c = await hosted();
  try {
    await c.post('/signin/state', { member: M });
    await c.expire(2 * MIN);
    assert.equal(c.stops(), 1, 'a conversation-only instance sleeps as before');
  } finally { await c.stop(); }
});

test('R26 a start the library cannot make is answered JSON 503 RUNNER_NOT_STARTED with its status, never its plain text', SUSPENDED, async () => {
  const h = await hosted();
  try {
    /** @type {[number, string][]} */
    const cases = [
      [500, 'Failed to start container: the image could not be pulled from https://registry.test/v2/x?token=sk-ant-oat01-LEAK-9f2c and more words to pass one hundred and twenty characters'],
      [503, 'There is no Container instance available at this time.'],
      [429, 'Too many requests'],
      [500, 'Error proxying request to container: Network connection lost.'],
    ];
    for (const [status, text] of cases) {
      h.runner.containerFetch = async () => new Response(text, { status, headers: { 'content-type': 'text/plain' } });
      const res = await h.runner.fetch(new Request('https://agent-runner/signin', { method: 'POST', body: '{}', headers: { 'x-civicsmith-trace': 'tr-26' } }));
      assert.equal(res.status, 503);
      assert.match(res.headers.get('content-type') ?? '', /^application\/json/);
      const body = /** @type {NotStarted} the class's own answer */ (await res.json());
      assert.equal(body.ok, false);
      assert.equal(body.code, 'RUNNER_NOT_STARTED');
      assert.equal(body.status, status, 'the library\'s own status');
      assert.equal(body.trace, 'tr-26');
      assert.ok(body.detail.length <= 300 && !/\binstance\b|\bcontainer\b/i.test(body.detail), 'member-readable (R31)');
      assert.ok(body.library_detail.length <= 120, 'the library\'s words, at most 120 characters');
      assert.ok(!body.library_detail.includes('?') && !body.library_detail.includes('LEAK'), 'no URL query, nothing token-shaped');
      assert.ok(text.startsWith(body.library_detail.slice(0, 20)));
    }
    // a library that throws is the same
    h.runner.containerFetch = async () => { throw new Error('boom'); };
    const thrown = await h.runner.fetch(new Request('https://agent-runner/version'));
    assert.equal(/** @type {NotStarted} the class's own answer */ (await thrown.json()).code, 'RUNNER_NOT_STARTED');
    // control: a JSON answer passes through unchanged
    h.runner.containerFetch = async () => new Response('{"ok":false,"code":"BAD_MEMBER","detail":"x"}', { status: 400, headers: { 'content-type': 'application/json' } });
    const passed = await h.runner.fetch(new Request('https://agent-runner/signin', { method: 'POST', body: '{}' }));
    assert.equal(passed.status, 400);
    assert.deepEqual(await passed.json(), { ok: false, code: 'BAD_MEMBER', detail: 'x' });
  } finally { await h.stop(); }
});

test('R30 each lifecycle hook writes one line: start, started, held_awake, activity_expired, stop, error', SUSPENDED, async () => {
  const h = await hosted();
  try {
    const life = () => h.lines.filter((l) => l.event === 'runner.lifecycle');
    const startup = life().map((l) => l.what);
    assert.deepEqual(startup, ['start', 'started'], 'the container\'s start, then its readiness');
    assert.equal(typeof life()[1]?.ms, 'number');
    const n = life().length;
    await h.runner.onStop({ exitCode: 0, reason: 'exit' });
    await assert.rejects(h.runner.onError(new Error('the port broke at https://x.test/p?q=sk-ant-oat01-LEAK-77')));
    await h.post('/signin', { member: M });
    await h.expire(3 * MIN);
    await h.expire(10 * MIN);
    const after = life().slice(n);
    assert.deepEqual(after.map((l) => l.what), ['stop', 'error', 'held_awake', 'activity_expired']);
    for (const l of life()) {
      assert.equal(l.instance_ref, ID.slice(0, 12), 'the first 12 hex characters of the Durable Object id');
      assert.equal(typeof l.signin_hold, 'boolean');
      assert.deepEqual(Object.keys(l).filter((k) => !['event', 'instance_ref', 'what', 'ms', 'error_head', 'signin_hold'].includes(k)), []);
    }
    const head = after.find((l) => l.what === 'error')?.error_head;
    assert.ok(typeof head === 'string');
    assert.match(head, /the port broke/);
    assert.ok(!head.includes('LEAK') && !head.includes('?'));
    assert.equal(after.find((l) => l.what === 'held_awake')?.signin_hold, true);
  } finally { await h.stop(); }
});

test('R30 R10 one egress handler per egress host passes the request through unchanged and logs its status, never its query, headers or body', SUSPENDED, async () => {
  const h = await hosted();
  const SENT = 'sk-ant-oat01-EGRESS-SENTINEL-3c1d';
  /** @type {(string | URL | Request)[]} */
  const seen = [];
  const fetched = mock.property(globalThis, 'fetch', async (/** @type {string | URL | Request} */ req) => { seen.push(req); return new Response('{}', { status: 401 }); });
  try {
    const handlers = h.mod.AgentRunner.outboundByHost;
    assert.ok(handlers);
    assert.deepEqual(Object.keys(handlers), readManifest().egress, 'control: the handlers\' hosts are the egress list');
    const req = new Request(`https://platform.claude.com/v1/oauth/token/${'a'.repeat(30)}?code=${SENT}`, {
      method: 'POST', headers: { authorization: `Bearer ${SENT}`, 'x-other': SENT }, body: JSON.stringify({ code: SENT }) });
    const handler = handlers['platform.claude.com'];
    assert.ok(handler);
    const res = await handler(req, {}, { containerId: ID, className: 'AgentRunner' });
    assert.equal(res.status, 401, 'Anthropic\'s answer, unchanged');
    assert.equal(seen[0], req, 'the very request, passed on unchanged');
    const line = h.lines.filter((l) => l.event === 'runner.egress').at(-1);
    assert.deepEqual(line, { event: 'runner.egress', instance_ref: ID.slice(0, 12), host: 'platform.claude.com', method: 'POST',
      path_template: '/v1/oauth/token/:id', status: 401, ms: 0 });
    assert.ok(!JSON.stringify(h.lines).includes(SENT), 'no query, header or body is logged');
    // through the library's own proxy: an egress host reaches its handler; any other host is refused before any handler
    const n = seen.length;
    /** @type {ProxyClass} */
    const Proxy = h.mod.ContainerProxy;
    const proxy = new Proxy({ props: { className: 'AgentRunner', containerId: ID, allowedHosts: readManifest().egress, enableInternet: false, interceptAll: true } }, {});
    assert.equal((await proxy.fetch(new Request('https://api.anthropic.com/v1/messages', { method: 'POST' }))).status, 401);
    assert.equal(h.lines.filter((l) => l.event === 'runner.egress').at(-1)?.path_template, '/v1/messages');
    const lines = h.lines.length;
    assert.equal((await proxy.fetch(new Request('https://example.com/'))).status, 520);
    assert.deepEqual(h.lines.slice(lines).map((l) => l.event), ['runner.egress.refused'], 'a refused host writes R34\'s line and no runner.egress line');
    assert.equal(seen.length, n + 1);
  } finally { fetched.mock.restore(); await h.stop(); }
});

test('R34 a request to a host outside egress is answered 520 and writes exactly one runner.egress.refused line, never its query, headers or body', SUSPENDED, async () => {
  const h = await hosted();
  const SENT = 'sk-ant-oat01-REFUSED-SENTINEL-9a2e';
  /** @type {(string | URL | Request)[]} */
  const seen = [];
  const fetched = mock.property(globalThis, 'fetch', async (/** @type {string | URL | Request} */ req) => { seen.push(req); return new Response('{}', { status: 200 }); });
  try {
    /** @type {ProxyClass} */
    const Proxy = h.mod.ContainerProxy;
    const proxy = new Proxy({ props: { className: 'AgentRunner', containerId: ID, allowedHosts: readManifest().egress, enableInternet: false, interceptAll: true } }, {});
    const before = h.lines.length;
    const res = await proxy.fetch(new Request(`https://Telemetry.Example.com/v1/${'b'.repeat(30)}/events?k=${SENT}`, {
      method: 'POST', headers: { authorization: `Bearer ${SENT}` }, body: JSON.stringify({ k: SENT }) }));
    assert.equal(res.status, 520, 'refused exactly as before');
    assert.equal(await res.text(), 'Origin is disallowed');
    assert.equal(seen.length, 0, 'nothing forwarded');
    const added = h.lines.slice(before);
    assert.deepEqual(added, [{ event: 'runner.egress.refused', instance_ref: ID.slice(0, 12), host: 'telemetry.example.com',
      method: 'POST', path_template: '/v1/:id/events', status: 520 }], 'exactly that line');
    assert.ok(!JSON.stringify(h.lines).includes(SENT), 'no query, header or body is logged');
    // control: every allowed host writes runner.egress (R30) and no refused line
    for (const host of readManifest().egress) {
      const n = h.lines.length;
      const ok = await proxy.fetch(new Request(`https://${host}/x`));
      assert.equal(ok.status, 200, host);
      assert.deepEqual(h.lines.slice(n).map((l) => l.event), ['runner.egress'], host);
    }
  } finally { fetched.mock.restore(); await h.stop(); }
});
