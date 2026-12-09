/* monitoring R11–R13: the look (`recordLook`, the store route `monitorlook`), and N164's share (R12's receipt makes
   reevaluation's notice sweep pending). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, serve, sha, DAEMON } from "./fixture.mjs";
import { monitorObservationFor, monitoringOps } from "../../../src/monitoring/index.mjs";
import { reevaluationOf } from "../../../src/reevaluation/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { LookArgs } from "../../../src/monitoring/index.mjs" */
/** @import { World, Row } from "./fixture.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */

const LOC = "https://records.example.org/agenda.txt";
const ADDR = "https://records.example.org/agenda.txt";
const H = (/** @type {string} */ c) => sha(c);
/** The world's last observation row, asserted written. @param {World} w */
const lastLook = (w) => { const r = w.looks().at(-1); assert.ok(r, "a look is recorded"); return r; };
/** The first row a read answers, asserted there. @param {Row[]} rows */
const firstRow = (rows) => { const r = rows[0]; assert.ok(r, "a row"); return r; };
/** A row's detail, asserted words. @param {World} w */
const lastDetail = (w) => { const d = lastLook(w).detail; assert.ok(typeof d === "string", "the look's detail"); return d; };

test("R11 one observation row per look, authority sweep naming the bundle, level document, subject the address; each outcome's state", () => {
  const w = world();
  const id = "INFO-2026-0100-look";
  const b = w.monitored(id, LOC, "look-v1");
  const look = (/** @type {LookArgs} */ o) => w.m.recordLook({ bundleId: id, address: ADDR, baseline: b.cap, actorClass: "machine", actor: DAEMON, ...o });
  const n0 = w.looks().length;
  const u = look({ outcome: "unchanged", seen: b.cap });
  assert.equal(u.written, true);
  const row = lastLook(w);
  assert.deepEqual([row.authority_kind, row.authority, row.level, row.subject_kind, row.subject, row.state, row.result_kind, row.result_ref],
                   ["sweep", id, "document", "address", ADDR, "PRESENT", "capture", b.cap]);
  assert.deepEqual([row.actor_class, row.actor], ["machine", DAEMON]);
  const c = look({ outcome: "changed", seen: H("other") });
  assert.ok(c.written, "the look is written");
  assert.equal(c.state, "PRESENT");
  assert.equal(lastLook(w).result_ref, b.cap, "an uncaptured change refers to the baseline");
  assert.match(lastDetail(w), new RegExp(`served sha256 ${H("other")}`));
  /** A look's state, the look asserted written. @param {LookArgs} o */
  const stateOf = (o) => { const a = look(o); assert.ok(a.written, "the look is written"); return a.state; };
  assert.equal(stateOf({ outcome: "removed", httpStatus: 404 }), "LOOKED_ABSENT");
  assert.equal(stateOf({ outcome: "unreachable", reason: "timeout" }), "LOOKED_INDETERMINATE");
  assert.equal(stateOf({ outcome: "unmonitorable", seen: H("s") }), "LOOKED_INDETERMINATE");
  const g = look({ outcome: "governed", reason: "cooling_off" });
  assert.ok(g.written, "the look is written");
  assert.equal(g.state, "LOOKED_INDETERMINATE");
  const gr = lastLook(w);
  assert.deepEqual([gr.governed, gr.condition], [1, "source-unreachable-governed"]);
  assert.equal(w.looks().length, n0 + 6);
  /* unchanged or changed with no baseline, and any other outcome, write nothing and say why */
  const nb = w.m.recordLook({ bundleId: id, address: ADDR, outcome: "unchanged" });
  assert.ok("why" in nb, "not written, and why");
  assert.deepEqual([nb.written, nb.why], [false, word("monitoring.why.captured_baseline_look")]);
  assert.equal(w.m.recordLook({ bundleId: id, address: ADDR, outcome: "changed" }).written, false);
  const other = w.m.recordLook({ bundleId: id, address: ADDR, outcome: "unbaselined", baseline: b.cap });
  assert.ok("why" in other, "not written, and why");
  assert.deepEqual([other.written, other.why], [false, "no observation is recorded for the outcome 'unbaselined'"]);
  assert.equal(w.looks().length, n0 + 6);
  /* a look naming no bundle or no address writes nothing and says why, in member-read words (K899 (1)) */
  /** @type {LookArgs[]} a look naming no bundle, and one naming no address */
  const misses = [{ bundleId: null, address: ADDR, outcome: "removed" }, { bundleId: id, address: null, outcome: "removed" }];
  for (const missing of misses)
    assert.deepEqual(w.m.recordLook(missing),
                     { ok: false, written: false, why: word("monitoring.why.monitor_look_needs") });
  assert.equal(w.looks().length, n0 + 6);
  /* a rendered tick's detail says frame and that the content is undetermined */
  const frameSame = monitorObservationFor({ outcome: "unchanged", baseline: b.cap, scope: "frame" });
  assert.ok(frameSame, "an observation");
  assert.equal(frameSame.detail, "frame unchanged; content undetermined");
  const frameMoved = monitorObservationFor({ outcome: "changed", baseline: b.cap, seen: H("x"), scope: "frame" });
  assert.ok(frameMoved, "an observation");
  assert.match(frameMoved.detail, /^frame changed; .*; content undetermined$/);
  /* the route: the actor is the control plane's stamp from the query */
  const url = new URL(`http://do/monitorlook?actorClass=member&actor=member:alice`);
  const r = monitoringOps(w.m, url, { bundleId: id, address: ADDR, outcome: "removed", httpStatus: 410, actor: "forged" }).monitorlook();
  assert.equal(r.written, true);
  assert.deepEqual([lastLook(w).actor_class, lastLook(w).actor], ["member", "member:alice"]);
});

test("R12 a changed look names a capture only when the register holds it under this bundle and it is the digest seen; it then records the version once", async () => {
  const w = world();
  const id = "INFO-2026-0110-cap";
  const b = w.monitored(id, LOC, "cap-v1");
  const other = "INFO-2026-0111-other";
  const o = w.monitored(other, "https://records.example.org/other.txt", "belongs-elsewhere");
  const look = (/** @type {unknown} */ captured, /** @type {unknown} */ seen) => w.m.recordLook({ bundleId: id, address: ADDR, locator: LOC, outcome: "changed", baseline: b.cap,
                                                   seen, captured });
  const notSeen = look({ sha256: o.cap }, H("zzz"));
  assert.ok(notSeen.written, "the look is written");
  assert.deepEqual([notSeen.captured, notSeen.uncaptured], [null, word("monitoring.capture_offered_sha")]);
  const elsewhere = look({ sha256: o.cap }, o.cap);
  assert.ok(elsewhere.written, "the look is written");
  assert.deepEqual([elsewhere.captured, elsewhere.uncaptured], [null, word("monitoring.served_bytes_registered")]);
  assert.equal(lastLook(w).result_ref, b.cap);
  assert.equal(firstRow(w.rows(`SELECT count(*) c FROM captured_locators WHERE capture_sha=?`, o.cap)).c, 0, "no version recorded");
  /* a tick that captured: the look names the new capture and the version is recorded at the address, once */
  w.net.routes[LOC] = serve("cap-v2");
  const r = await w.m.monitor({ bundleId: id, viewer: DAEMON, actor: DAEMON });
  const s2 = H("cap-v2");
  const tb = r.body;
  assert.ok("checked" in tb && tb.observation && tb.observation.written, "a tick's answer, its look written");
  assert.equal(tb.observation.captured, s2);
  assert.equal(lastLook(w).result_ref, s2);
  assert.match(lastDetail(w), /^changed; captured by the monitor; compared against baseline sha256 /);
  const v = w.rows(`SELECT address_norm, capture_sha, observations FROM captured_locators WHERE capture_sha=?`, s2);
  assert.deepEqual(v, [{ address_norm: ADDR, capture_sha: s2, observations: 1 }]);
  assert.equal(w.looks().filter((l) => l.result_ref === s2).length, 1, "one look, one row");
});

test("R12 (N164's share): the version R12 records is a provenance receipt, so reevaluation's notice sweep counts it", async () => {
  const w = world();
  w.st.db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, content_id TEXT)`);
  const re = reevaluationOf(w.host, { record: w.record, membership: w.membership, promotion: w.promotion, provenance: w.prov,
    inquiry: /** @type {Inquiry} a stand-in of only the registration reevaluation makes */ (/** @type {unknown} */ ({ onRaised: () => ({ ok: true }) })) });
  const seq = () => w.rows(`SELECT receipt_seq FROM reevaluation_sweep WHERE id=1`)[0]?.receipt_seq ?? 0;
  const id = "INFO-2026-0112-n164";
  w.monitored(id, LOC, "n164-v1");
  w.net.routes[LOC] = serve("n164-v1");
  await w.m.monitor({ bundleId: id, viewer: DAEMON, actor: DAEMON });
  assert.equal(seq(), 0, "an unchanged tick records no version");
  w.net.routes[LOC] = serve("n164-v2");
  const r = await w.m.monitor({ bundleId: id, viewer: DAEMON, actor: DAEMON });
  const tb = r.body;
  assert.ok("checked" in tb && tb.capture, "a tick's answer, with its capture");
  assert.equal(tb.capture.registered, true);
  assert.equal(seq(), 1, "the captured version reached reevaluation's receipt count");
  assert.equal(typeof re.noticeSweepDue, "function");
});

test("R13 what a tick read the address as is kept per normalised address; undetermined never erases; an unknown contract word is undetermined with the word", () => {
  const w = world();
  const id = "INFO-2026-0120-type";
  const b = w.monitored(id, LOC, "type-v1");
  const look = (/** @type {unknown} */ content, /** @type {string | null} */ basis = null) => w.m.recordLook({ bundleId: id, address: ADDR, locator: LOC, outcome: "unchanged",
                                                          baseline: b.cap, seen: b.cap, content, contentBasis: basis });
  const at = () => w.rows(`SELECT address_norm, address, content_type, contract, basis FROM monitor_address_type`);
  look(null, "could not tell");
  assert.deepEqual(at(), [{ address_norm: ADDR, address: LOC, content_type: null, contract: null, basis: "could not tell" }]);
  look({ type: "meeting_calendar", confidence: "certain", contract: "membership" });
  assert.deepEqual(at().map((r) => [r.content_type, r.contract, r.basis]), [["meeting_calendar", "membership", null]]);
  look(null, "unreachable today");
  assert.deepEqual(at().map((r) => [r.content_type, r.contract]), [["meeting_calendar", "membership"]], "undetermined does not erase");
  look({ type: "memo", confidence: "likely", contract: "substance" });
  assert.equal(firstRow(at()).contract, "substance", "a determined reading replaces");
  /* a word the catalogue gives no frequency is undetermined, with the word in its basis (on an address holding nothing) */
  w.m.recordLook({ bundleId: id, address: "https://x.example.org/y", locator: "https://x.example.org/y", outcome: "unchanged",
                   baseline: b.cap, seen: b.cap, content: { type: "t", contract: "sometimes" } });
  const row = firstRow(w.rows(`SELECT contract, basis FROM monitor_address_type WHERE address_norm=?`, "https://x.example.org/y"));
  assert.deepEqual([row.contract, row.basis], [null, "the tick read the contract 'sometimes', which this plane gives no frequency"]);
  /* a look that read nothing (content absent) leaves the reading alone */
  const n = at().length;
  w.m.recordLook({ bundleId: id, address: "https://z.example.org/", outcome: "governed" });
  assert.equal(at().length, n);
});
