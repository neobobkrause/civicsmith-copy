/* host-governor R30 (fix round 4, N-slow-refuse): a refused host answers at once. Each test names the requirement id it
   checks. Two real stub HTTP hosts (127.0.0.1) answer 403 and 429 + `Retry-After: 60`; the governor is the real one over
   SQLite on the REAL clock, and `governedFetch` is entered by the act a caller presses. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { world } from "./fixture.mjs";
import { governedFetch } from "../../../src/host-governor/index.mjs";
/** @import { Server } from "node:http" */
/** @import { HostGovernor, FetchGovernor } from "../../../src/host-governor/index.mjs" */

/** A stub HTTP host, the requests it has answered, and the port it listens on.
 * @typedef {Object} StubHost
 * @property {Server} server
 * @property {number} hits
 * @property {number} port
 */
/** @param {number} status @param {{ [name: string]: string }} [headers] @returns {Promise<StubHost>} */
const serve = (status, headers = {}) => new Promise((resolve) => {
  /** @type {StubHost} */
  const s = { server: http.createServer((_q, p) => { s.hits++; p.writeHead(status, headers); p.end("no"); }), hits: 0, port: 0 };
  s.server.listen(0, "127.0.0.1", () => { const a = s.server.address(); s.port = a !== null && typeof a === "object" ? a.port : 0; resolve(s); });
});
/** @param {StubHost} s @returns {string} */
const url = (s) => `http://127.0.0.1:${s.port}/x`;
/** @param {HostGovernor} g @returns {FetchGovernor} */
const inProcess = (g) => ({ admit: (q) => g.governorAdmit({ host: q.host, maxWaitMs: q.maxWaitMs }), report: (q) => g.governorReport(q) });
/** @param {number} [random] the jitter draw, as `world` takes it */
const realWorld = (random = 0.5) => { const w = world({ t0: Date.now(), random }); w.g.now = () => Date.now(); return w; };

/** @type {StubHost} */
let s403;
/** @type {StubHost} */
let s429;
before(async () => { s403 = await serve(403); s429 = await serve(429, { "retry-after": "60" }); });
after(() => { s403.server.close(); s429.server.close(); });

/** R30, for one refusing host: the first request answers its status with the cool-off, the second is refused at once.
 * @param {string} label @param {() => StubHost} srv @param {number} cooloff @returns {Promise<void>} */
async function refusedAtOnce(label, srv, cooloff) {
  const w = realWorld();
  const target = url(srv());
  const t0 = Date.now();
  const first = await governedFetch(target, { governor: inProcess(w.g) });
  assert.ok(Date.now() - t0 < 3000, "the first request answers in under 3 s");
  assert.ok("res" in first && first.res.status === Number(label.slice(0, 3)));
  assert.ok("retry_in_ms" in first);
  assert.ok(first.retry_in_ms > cooloff - 2000 && first.retry_in_ms <= cooloff, `retry_in_ms ${first.retry_in_ms} is the cool-off R9 records`);
  const hits = srv().hits;
  const t1 = Date.now();
  const second = await governedFetch(target, { governor: inProcess(w.g) });
  assert.ok(Date.now() - t1 < 50, "the second request is refused at once");
  assert.ok("refusedByGovernor" in second);
  assert.equal(second.refusedByGovernor, true);
  assert.equal(second.reason, "cooling_off");
  assert.ok(second.retry_in_ms > cooloff - 3000 && second.retry_in_ms <= cooloff);
  assert.equal(srv().hits, hits, "nothing was fetched");
  const row = w.row(`127.0.0.1:${srv().port}`);
  assert.ok(row);
  assert.equal(row.cooloff_until > Date.now(), true);   // recorded as R9 records it
}

test("R30: a host answering 403 is refused to the caller in under 3 s with retry_in_ms, and the second request is refused at once",
  () => refusedAtOnce("403", () => s403, 30_000));
test("R30: a host answering 429 with Retry-After: 60 is refused to the caller in under 3 s with retry_in_ms, and the second request is refused at once",
  () => refusedAtOnce("429 with Retry-After: 60", () => s429, 60_000));

test("R30: a wait longer than maxWaitMs is refused as R5 refuses, never slept, and spends no token", async () => {
  const w = realWorld(0.5);
  const host = "slow.example";
  w.g.governorConfig({ host, appetite_per_min: 1 });                    // gap 60 s × 1.05
  w.g.governorAdmit({ host });                                          // the first grant, now
  const before = w.row(host);
  assert.ok(before);
  /** @type {number[]} */
  const slept = [];
  let fetched = 0;
  const t0 = Date.now();
  const out = await governedFetch(`http://${host}/x`, { governor: inProcess(w.g), sleep: (ms) => { slept.push(ms); return Promise.resolve(); },
                                                         fetch: async () => { fetched++; return { status: 200, headers: { get: () => null } }; } });
  assert.ok(Date.now() - t0 < 3000);
  assert.ok("refusedByGovernor" in out);
  assert.equal(out.refusedByGovernor, true);
  assert.equal(out.reason, "appetite");
  assert.ok(out.retry_in_ms > 50_000, `retry_in_ms ${out.retry_in_ms} names the wait`);
  assert.deepEqual(slept, []);
  assert.equal(fetched, 0);
  const after = w.row(host);
  assert.ok(after);
  assert.equal(after.granted, before.granted, "no grant booked");
  assert.equal(after.last_grant_at, before.last_grant_at);
  assert.equal(after.refused_total, before.refused_total + 1);
});

test("R30: governorAdmit with maxWaitMs refuses a longer wait as R5 does and admits a shorter one as R6 does", () => {
  const w = world({ random: 0.5 });
  w.g.governorConfig({ host: "a.example", appetite_per_min: 12 });
  w.g.governorAdmit({ host: "a.example" });
  w.step(1_000);                                                        // gap 5250 − 1000 = 4250 ms
  const refused = w.g.governorAdmit({ host: "a.example", maxWaitMs: 3_000 });
  assert.equal(refused.admitted, false);
  assert.equal(refused.reason, "appetite");
  assert.equal(refused.retry_in_ms, 4_250);
  const was = w.row("a.example");
  assert.ok(was);
  const granted = was.granted;
  assert.deepEqual(w.g.governorAdmit({ host: "a.example", maxWaitMs: 5_000 }), { admitted: true, wait_ms: 4_250, appetite_per_min: 12 });
  const now = w.row("a.example");
  assert.ok(now);
  assert.equal(now.granted, granted + 1);
});

test("R30 control: an admitted fetch waits wait_ms as R16 says, within maxWaitMs; an unrefused status changes nothing", async () => {
  const w = realWorld(0.5);                                            // a 5250 ms gap, within the 8 s default
  const host = "paced.example";
  w.g.governorAdmit({ host });
  /** @type {number[]} */
  const slept = [];
  const ok = { status: 200, headers: { get: () => null } };
  const out = await governedFetch(`http://${host}/x`, { governor: inProcess(w.g), sleep: (ms) => { slept.push(ms); return Promise.resolve(); },
                                                         fetch: async () => ok });
  assert.ok("res" in out);
  assert.equal(out.res, ok);
  assert.equal("retry_in_ms" in out ? out.retry_in_ms : undefined, undefined, "an unrefused status carries no retry_in_ms");
  assert.equal(slept.length, 1);
  const s0 = slept[0];
  assert.ok(s0 !== undefined && s0 > 5_000 && s0 <= 8_000, `slept ${s0}`);
  const row = w.row(host);
  assert.ok(row);
  assert.equal(row.cooloff_until, 0);
  assert.equal(row.refusals, 0);
});

test("R30: at the default appetite a second request to one host waits R6's whole gap (within 8 s) and succeeds; none is refused", async () => {
  for (const random of [0, 0.5, 0.999]) {
    const w = realWorld(random);
    /** @type {number[]} */
    const slept = [];
    const ok = { status: 200, headers: { get: () => null } };
    const go = () => governedFetch("http://quick.example/x", { governor: inProcess(w.g), fetch: async () => ok,
                                                               sleep: (ms) => { slept.push(ms); return Promise.resolve(); } });
    const a = await go(), b = await go();
    assert.ok("res" in a);
    assert.equal(a.res, ok);
    assert.ok("res" in b, `random ${random}: the second is fetched, not refused`);
    assert.equal(b.res, ok, `random ${random}: the second is fetched, not refused`);
    assert.equal(slept.length, 1);
    const s0 = slept[0];
    assert.ok(s0 !== undefined && s0 <= 8_000 && s0 <= 7_500);
  }
});
