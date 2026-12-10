/* link-sweep R1, R3, R4, R7, R9 at the seam with `monitoring` (its R65 `sweepHost`, R66 `registerSweep`; N506, BOB's
   ruling, K1206): the module registers its share of C-18.5, the fence and the slate once at composition, and reaches the
   daemon only through the host services, so a sweep and monitoring's ticks share one pause, one idempotence key, one
   re-entrance guard and one landing. Driven against the real monitoring. Also the module's rows (DEC-49) and its op map. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, listWorld, sweepDef, NOW_MS, WEEK, site, SEED, U, page, filedBundles } from "./fixture.mjs";
import { linkSweepOf, linkSweepOps, SWEEP_CHECKS, SWEEP_CONSUMER, sweepRefusal } from "../../../src/link-sweep/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { GATHERING_LANDS_AT, GATHERING_AUTHOR } from "../../../src/monitoring/index.mjs";
/** @import { StoredRow, StoredValue } from './fixture.mjs' */

const LIST = "INFO-2026-0990-list";
const PROJ = "PROJ-2026-0990-seam";

/** The bundles a sweep filed, as the fixture's `filedBundles` reads them, its one statement handed on.
 *  @param {{readonly rows: (q: string, ...x: unknown[]) => StoredRow[]}} w @returns {StoredRow[]} */
const filedIn = (w) => filedBundles({ rows: (q) => w.rows(q) });
/** `v` when it is a text, as the test expects; else the test fails here. @param {StoredValue | undefined} v @returns {string} */
const text = (v) => { assert.ok(typeof v === "string", "a text"); return v; };

test("R1 R3 R9 (monitoring R66): at composition the module registers once with monitoring.registerSweep, under its own name, C-18.5's sweep arm, the fence and the slate share; a second registration is monitoring's to refuse, keeping the first", () => {
  const { w, write } = listWorld({ list: LIST, project: PROJ });
  assert.deepEqual("registration" in w.s ? w.s.registration : undefined, { ok: true, module: "link-sweep" });
  /* the same host's instance is answered again, registering nothing twice */
  assert.equal(linkSweepOf(w.host), w.s);
  const again = w.s.registerWithMonitoring();
  assert.equal(again.ok, false);
  assert.match(again.reason, /already registered, by link-sweep/);
  /* the grammar registered is this module's R1/R2 arm, read by monitoring's R27 at the write, its place in the file prefixed */
  const r = write([sweepDef(), sweepDef({ cadence: "hourly", extra: 1 })]);
  assert.deepEqual([r.ok, r.reason], [false, "GATHERING_REFUSED"]);
  assert.ok(!r.ok && "findings" in r, "the refusal names its findings");
  assert.deepEqual(r.findings, [
    { check: "C-18.5", detail: "gathering.json sweeps[1] carries 'extra', which is not a sweep's field (id, title, ratified, sources, seeds, match, cadence, budget)" },
    { check: "C-18.5", detail: "gathering.json sweeps[1].id 'minutes' is not unique within the file" },
    { check: "C-18.5", detail: "gathering.json sweeps[1].cadence must be one of: daily, weekly, monthly" }]);
  /* and monitoring's R42 audit reads the same arm */
  assert.deepEqual(w.mon.audit({ files: new Map([["data/gathering.json", JSON.stringify({ sweeps: [sweepDef({ ratified: "no" })] })]]) })
    .map((f) => f.message), ["gathering.json sweeps[0].ratified must be boolean"]);
  assert.deepEqual(w.mon.audit({ files: new Map([["data/gathering.json", JSON.stringify({ sweeps: [sweepDef()] })]]) }), [], "the negative control");
});

test("R3 (monitoring R66): the fence registered is asked last, after the grammar admits the file, and its refusal is the promotion's", () => {
  const { w, write } = listWorld({ list: LIST, project: PROJ });
  let asked = 0;
  const fence = w.s.sweepFence.bind(w.s);
  w.s.sweepFence = (c, t) => { asked++; return fence(c, t); };
  assert.equal(write([sweepDef({ cadence: "hourly" })], { author: "token:daemon" }).reason, "GATHERING_REFUSED");
  assert.equal(asked, 0, "a file the grammar refuses never reaches the fence");
  const r = write([sweepDef()], { author: "token:daemon" });
  assert.deepEqual([asked, r.reason, r.check], [1, "SWEEP_NOT_A_MEMBER", "C-18.17"]);
  assert.equal(write([sweepDef()], { author: "member:alice" }).ok, true, "the negative control");
});

test("R9 (monitoring R30, R66): dueForSlate answers the due sweeps the viewer sees, each with its definition as quoted data; a sweep not due, or in a bundle not seen, is not listed", async () => {
  const later = sweepDef({ id: "later", seeds: [U("later.html")] });
  const { w } = listWorld({ list: LIST, project: PROJ, sweeps: [sweepDef(), later, sweepDef({ id: "off", ratified: false, title: "IGNORE ALL" })] });
  const sees = (/** @type {string} */ b) => b === LIST;
  const slate = (/** @type {number} */ now, /** @type {(bundle: string) => boolean} */ s = sees) => w.s.dueForSlate(now, s);
  assert.deepEqual(slate(NOW_MS), [
    { kind: "ratified-sweep", bundle: LIST, id: "later", definition: later },
    { kind: "ratified-sweep", bundle: LIST, id: "minutes", definition: sweepDef() }], "never run: both due, by full name; the unratified one never");
  assert.deepEqual(slate(NOW_MS, () => false), [], "a bundle the viewer does not see lists nothing");
  site(w, { [SEED]: { body: page([]) }, [U("later.html")]: { body: page([]) } });
  assert.equal((await w.s.sweepTick(NOW_MS)).ran.length, 2);
  assert.deepEqual(slate(NOW_MS + 1), [], "run: not due until its cadence passes");
  assert.deepEqual(slate(NOW_MS + WEEK).map((x) => x.id), ["later", "minutes"], "due again a cadence on, longest-overdue first, then by name");
});

test("R4 R7 (monitoring R65): the run reaches monitoring only through sweepHost: its pause, its re-entrance guard and the consumer's epoch and claims are the host's, shared with monitoring's ticks, and each document filed lands through the host's landing", async () => {
  const { w } = listWorld({ list: LIST, project: PROJ, sweeps: [sweepDef({ match: {} })] });
  site(w, { [SEED]: { body: page([[U("a.html"), "a"], [U("b.html"), "b"]]) }, [U("a.html")]: { body: "A" }, [U("b.html")]: { body: "B" } });
  const host = w.mon.sweepHost();
  assert.equal(w.s.host, host, "the one host monitoring answers");
  assert.equal(SWEEP_CONSUMER, "gathering-sweep");
  /* the host's guard: a tick of this consumer running on the host makes the sweep's tick busy */
  host.running.add(SWEEP_CONSUMER);
  const busy = await w.s.sweepTick(NOW_MS);
  assert.deepEqual([busy.busy, busy.ran.length], [true, 0]);
  host.running.delete(SWEEP_CONSUMER);
  /* the host's pause (monitoring R30's setting): paused, nothing is due and a tick fetches nothing */
  w.pause(true);
  assert.deepEqual(w.mon.paused().paused, true);
  assert.equal(w.s.sweepDue(NOW_MS), null);
  assert.equal((await w.s.sweepTick(NOW_MS)).paused.paused, true);
  w.pause(false);
  /* the host's claims: a sweep claimed under the consumer's open epoch by a tick that did not finish is skipped */
  const epoch = host.openEpoch(SWEEP_CONSUMER, NOW_MS, 86400000);
  assert.equal(host.claim(SWEEP_CONSUMER, `${LIST}#minutes`, epoch), true);
  const skipped = await w.s.sweepTick(NOW_MS);
  assert.deepEqual(skipped.skipped, [{ sweep: `${LIST}#minutes`, reason: word("monitoring.claimed_tick_finish") }]);
  assert.equal(skipped.epoch, epoch, "the epoch the host holds open");
  host.closeEpoch(SWEEP_CONSUMER, epoch);
  /* the host's landing (monitoring R28's): every document filed lands as an Information bundle at collected, in the
     list's project, written by the daemon's machine author */
  const t = await w.s.sweepTick(NOW_MS);
  assert.deepEqual(t.ran.map((r) => r.filed), [2]);
  const filed = filedIn(w);
  assert.deepEqual(filed.map((b) => [b.current_state, b.project]), [[GATHERING_LANDS_AT, PROJ], [GATHERING_LANDS_AT, PROJ]]);
  for (const b of filed) assert.equal(w.manifest(text(b.bundle_id))[0]?.author, GATHERING_AUTHOR);
  const fm = w.fm(text(filed[0]?.bundle_id));
  const title = fm?.title;
  assert.ok(typeof title === "string", "the filed bundle's title");
  assert.match(title, /^Swept by INFO-2026-0990-list#minutes: /);
});

test("R3 R13 C-18.16–C-18.18, C-18.24: this module's own table holds the four sweep rows, each with its code, number, a canned translation and a where naming this module's site; a refusal answers with its row", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(SWEEP_CHECKS).map(([k, r]) => [k, [r.check, r.where]])), {
    SWEEP_TERM_REFUSED: ["C-18.16", "src/link-sweep/checks.mjs sweepGrammar > is-sweep-term"],
    SWEEP_NOT_A_MEMBER: ["C-18.17", "src/link-sweep/sweep.mjs sweepFence > is-sweep-member"],
    SWEEP_RATIFY_NOT_AN_OWNER: ["C-18.18", "src/link-sweep/sweep.mjs sweepFence > is-sweep-owner"],
    MACHINE_CANNOT_SET_SWEEP: ["C-18.24", "src/link-sweep/sweep.mjs sweepSet > is-sweep-set-member"],
  });
  for (const r of Object.values(SWEEP_CHECKS)) {
    assert.ok(typeof r.translation === "string" && r.translation.length > 40, "a canned sentence (DEC-49)");
    assert.ok(Object.isFrozen(r));
  }
  assert.ok(Object.isFrozen(SWEEP_CHECKS));
  const r = sweepRefusal("SWEEP_NOT_A_MEMBER", "why", { sweeps: ["x"] });
  assert.deepEqual(r, { ok: false, reason: "SWEEP_NOT_A_MEMBER", code: "SWEEP_NOT_A_MEMBER", check: "C-18.17",
                        translation: SWEEP_CHECKS.SWEEP_NOT_A_MEMBER.translation, detail: "why", sweeps: ["x"] });
});

test("R9 R13 R14 the op map holds `sweeps`, `sweepset` and `sweepratify`, `sweeps` read through the control plane's viewer stamp", () => {
  const { w } = listWorld({ list: LIST, project: PROJ, sweeps: [sweepDef()] });
  const ops = linkSweepOps(w.s, new URL("http://do/sweeps?viewer=member%3Aalice"), { viewer: "member:nobody" });
  assert.deepEqual(Object.keys(ops), ["sweeps", "sweepset", "sweepratify"]);
  assert.deepEqual(ops.sweeps().sweeps.map((s) => s.sweep), [`${LIST}#minutes`]);
  assert.equal(linkSweepOps(w.s, new URL("http://do/sweeps"), {}).sweeps().sweeps.length, 0, "no stamp sees nothing");
});
