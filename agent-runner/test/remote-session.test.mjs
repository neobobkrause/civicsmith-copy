// R42: the Worker exports `RemoteSession`, a Durable Object class with no container, that answers unavailable until R36
// is built. Loaded from the committed bundle (what bundler's coherence check reads) over the stubbed runtime.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseJsonc } from '../../bio-plane/scripts/jsonc.mjs';
import { installRuntime, loadWorker, fakeCtx, webSocketOf } from './stubs/runtime.mjs';
/** @import { JsonValue, JsonObject } from '../../bio-plane/scripts/jsonc.mjs' */

const SENT = 'SENTINEL-r42-5b7d';
const PATHS = ['/remote/version', '/conversation', '/signin', '/signin/code', '/signin/state', '/signout', '/', '/version'];
const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
const BODY = { ok: false, code: 'REMOTE_UNAVAILABLE' };

/** @param {JsonValue | undefined} v @returns {JsonObject} v, checked to be a JSON object */
function objectOf(v) { assert.ok(v && typeof v === 'object' && !Array.isArray(v)); return v; }
/** @param {JsonValue | undefined} v @returns {JsonValue[]} v, checked to be a JSON array */
function arrayOf(v) { assert.ok(Array.isArray(v)); return v; }

// The class over a ctx whose every storage and container call is recorded.
async function recorded() {
  const restore = installRuntime();
  const mod = await loadWorker();
  const ctx = fakeCtx('127.0.0.1:9');
  /** @type {string[]} */
  const calls = [];
  // each storage call, recorded by name and passed on to the stub's own (its alarm calls take nothing)
  const { storage } = ctx;
  const { get, put, delete: del, setAlarm, getAlarm, deleteAlarm } = storage;
  storage.get = (k) => { calls.push('storage.get'); return get(k); };
  storage.put = (k, v) => { calls.push('storage.put'); return put(k, v); };
  storage.delete = (k) => { calls.push('storage.delete'); return del(k); };
  storage.setAlarm = () => { calls.push('storage.setAlarm'); return setAlarm(); };
  storage.getAlarm = () => { calls.push('storage.getAlarm'); return getAlarm(); };
  storage.deleteAlarm = () => { calls.push('storage.deleteAlarm'); return deleteAlarm(); };
  return { mod, ctx, calls, session: new mod.RemoteSession(ctx, {}), stop: restore };
}

test('R42 the Worker exports RemoteSession beside AgentRunner and the default handler', async () => {
  const restore = installRuntime();
  try {
    const mod = await loadWorker();
    assert.equal(typeof mod.RemoteSession, 'function');
    assert.equal(mod.RemoteSession.name, 'RemoteSession');
    assert.equal(typeof mod.AgentRunner, 'function');
    assert.equal(typeof mod.default.fetch, 'function');
  } finally { restore(); }
});

test('R40 R42 C92 GET /remote/version answers 200 in R5\'s shape while not ready, so the part reads present, not absent', async () => {
  const h = await recorded();
  try {
    const res = await h.session.fetch(new Request('https://remote-session/remote/version'));
    assert.equal(res.status, 200);
    const type = res.headers.get('content-type');
    assert.ok(type !== null);
    assert.match(type, /^application\/json\b/);
    const body = await res.json();
    const pkg = /** @type {{ version: string }} the module's own package.json (R2) */ (JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')));
    assert.deepEqual(body, { ok: true, name: 'agent-runner', version: pkg.version, capabilities: [] });
    assert.deepEqual(h.calls, [], 'no storage call');
  } finally { h.stop(); }
});

test('R42 C92 control: a missing runner (no REMOTE class) has no version to answer; only the stub answers it', async () => {
  const restore = installRuntime();
  try {
    const mod = await loadWorker();
    const absent = await mod.default.fetch(new Request('https://agent-runner/remote/version'), {}, {});
    assert.equal(absent.status, 404, 'the default export is not the runner: it answers UNKNOWN');
  } finally { restore(); }
});

test('R42 every other method and path, and the WebSocket upgrade, is refused 503 REMOTE_UNAVAILABLE with no body read and no storage or container call', async () => {
  const h = await recorded();
  try {
    for (const path of PATHS) {
      for (const method of METHODS) {
        if (method === 'GET' && path === '/remote/version') continue; // R42 C92: answered 200 above
        const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? JSON.stringify({ member: 'm-1', code: SENT, secret: SENT }) : undefined;
        const url = `https://remote-session${path}?k=${SENT}`;
        const req = body === undefined ? new Request(url, { method, headers: { authorization: `Bearer ${SENT}` } })
          : new Request(url, { method, body, headers: { authorization: `Bearer ${SENT}` } });
        const res = await h.session.fetch(req);
        assert.equal(res.status, 503, `${method} ${path}`);
        const type = res.headers.get('content-type');
        assert.ok(type !== null, `${method} ${path}`);
        assert.match(type, /^application\/json\b/, `${method} ${path}`);
        const text = await res.text();
        assert.deepEqual(JSON.parse(text), BODY, `${method} ${path}`);
        assert.ok(!text.includes(SENT), `${method} ${path}: nothing of the request is echoed`);
        assert.equal(req.bodyUsed, false, `${method} ${path}: no body read`);
      }
    }
    const up = await h.session.fetch(new Request('https://remote-session/conversation', { headers: { Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==' } }));
    assert.equal(up.status, 503, 'a plain 503, no 101');
    assert.equal(webSocketOf(up) ?? null, null, 'no connection accepted');
    assert.deepEqual(await up.json(), BODY);
    assert.deepEqual(h.calls, [], 'no storage call');
    assert.deepEqual(h.ctx.seen, { starts: [], requests: [], intercepts: [] }, 'no container');
    assert.equal(h.ctx.container.running, false);
  } finally { h.stop(); }
});

test('R42 the configuration declares RemoteSession in migration v2 beside AgentRunner in v1, the binding unchanged', () => {
  const w = objectOf(parseJsonc(readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8'), 'wrangler.jsonc'));
  const by = (/** @type {string} */ tag) => objectOf(arrayOf(w.migrations).find((g) => objectOf(g).tag === tag));
  assert.deepEqual(by('v1').new_sqlite_classes, ['AgentRunner']);
  assert.deepEqual(by('v2').new_sqlite_classes, ['RemoteSession']);
  assert.deepEqual(objectOf(w.durable_objects).bindings, [{ name: 'AGENT_RUNNER', class_name: 'AgentRunner' }]);
  const containers = arrayOf(w.containers);
  assert.equal(containers.length, 1, 'RemoteSession has no container');
  assert.equal(objectOf(containers[0]).class_name, 'AgentRunner');
});

test('R42 control: AgentRunner still answers 410 (R35) and the default export 404 UNKNOWN (R15)', async () => {
  const restore = installRuntime();
  const quiet = mock.property(console, 'log', () => {});
  try {
    const mod = await loadWorker();
    const runner = new mod.AgentRunner(fakeCtx('127.0.0.1:9'), {});
    const res = await runner.fetch(new Request('https://agent-runner/remote/version'));
    assert.equal(res.status, 410);
    assert.deepEqual(await res.json(), { ok: false, code: 'LOCAL_RUNNER_DISABLED' });
    const def = await mod.default.fetch(new Request('https://agent-runner/version'), {}, {});
    assert.equal(def.status, 404);
    assert.deepEqual(await def.json(), { ok: false, code: 'UNKNOWN' });
  } finally { quiet.mock.restore(); restore(); }
});
