/* Own dates (R37), the out-of-order shape (R38) and the amount-free junction checks (R32): a placement's own date is
   the event it attests or a dated fact of its capture, read from `events` on every read; the checks over those dates
   report and never decide, and a date that does not settle the question is undetermined, never a finding. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, MEMBER, ZONE, noSuchDatedFact } from "./fixture.mjs";
import { sha as digest } from "../provenance/fixtures.mjs";
import { PROGRESSION_CHECKS } from "../../../src/progressions/index.mjs";
/** @import { World, EventHeld, FactExtra } from "./fixture.mjs" */
/** @import { PlacementArgs, Instance, Threaded, Thread, Finding, FindingDisposition, StageView, PlacedDocument, PairShown, UndeterminedCheck, FeedInstance } from "../../../src/progressions/index.mjs" */
/** @import { ProgressionRefusal } from "../../../src/progressions/checks.mjs" */
/** @import { DateTime, Reason } from "../../../src/civil-time/kinds.mjs" */
/** An instance read that found the instance, as each test's assertions establish. @typedef {Instance & { stages: StageView[], findings: Finding[], undetermined_checks: UndeterminedCheck[] }} FoundInstance */

/** @param {World} w @param {PlacementArgs[]} placements @param {string} [entityId] */
const T = (w, placements, entityId = "ENT-1") =>
  w.p.threadInstance({ progressionKey: "proc", entityId, placements, threadedBy: "member:alice", viewer: MEMBER });
/* a capture registered in provenance is keyed by its sha-256 digest, as the real register holds it */
const [SA, SB, SC, SD] = /** @type {[string, string, string, string]} */ (["sa", "sb", "sc", "sd"].map(digest));
/** @param {World} w @param {string} [entityId] @returns {FoundInstance} */
const R = (w, entityId = "ENT-1") => /** @type {FoundInstance} */ (w.p.readInstance({ progressionKey: "proc", entityId, viewer: MEMBER }));
/** @param {FoundInstance} r @param {string} sha @returns {PlacedDocument} */
const docOf = (r, sha) => /** @type {PlacedDocument} */ (r.stages.flatMap((s) => s.documents).find((d) => d.capture_sha === sha));
const E1 = "EVT-2026-aaaaaaaaaaaaaaaa", E2 = "EVT-2026-bbbbbbbbbbbbbbbb";

test("R37: a placement may name an event its document attests or a dated fact of its capture; anything else is refused, writing nothing", async () => {
  const w = seeded();
  w.define();
  w.event(E1, { start: "2026-02-03", end: null, precision: "day", zone: ZONE }, ["sa"]);
  w.fact("sb", "2026-02-04", "DF-B");
  const before = w.snapshot();
  // refusals come after every earlier placement check (R6), in order; a later placement's fault refuses the whole thread
  const na = /** @type {ProgressionRefusal} */ (await T(w, [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sb", event: E1 }]));
  assert.deepEqual([na.code, na.check, na.translation, na.event, na.capture_sha],
    ["NOT_ATTESTED_BY_DOCUMENT", "C-100.24", PROGRESSION_CHECKS.NOT_ATTESTED_BY_DOCUMENT.translation, E1, "sb"]);
  assert.equal(/** @type {ProgressionRefusal} */ (await T(w, [{ stage: "need", captureSha: "sa", event: "EVT-2026-cccccccccccccccc" }])).code, "NOT_ATTESTED_BY_DOCUMENT");
  // a dated fact of another capture: events' one answer (its R7; K1568 (3)), field for field
  assert.deepEqual(await T(w, [{ stage: "need", captureSha: "sa", datedFact: "DF-B" }]),
                   noSuchDatedFact("DF-B", { stage_key: "need", capture_sha: "sa" }));
  assert.equal(/** @type {ProgressionRefusal} */ (await T(w, [{ stage: "bid", captureSha: "sa", event: "nope" }])).code, "BAD_STAGE");          // R6's order first
  assert.equal(/** @type {ProgressionRefusal} */ (await T(w, [{ stage: "need", captureSha: "zz", datedFact: "nope" }])).code, "NOT_CONCERNED");
  assert.deepEqual(w.snapshot(), before);
  // negative controls: the attested event and the capture's own dated fact are written with the placement
  const ok = /** @type {Threaded} */ (await T(w, [{ stage: "need", captureSha: "sa", event: E1 }, { stage: "award", captureSha: "sb", datedFact: "DF-B" }]));
  assert.equal(ok.ok, true);
  assert.deepEqual(w.rows(`SELECT stage_key, event_id, dated_fact_id FROM progression_instances ORDER BY stage_key`),
    [{ stage_key: "award", event_id: null, dated_fact_id: "DF-B" }, { stage_key: "need", event_id: E1, dated_fact_id: null }]);
  assert.deepEqual(/** @type {Thread} */ (/** @type {Thread[]} */ (ok.threads)[0]).placements.map((p) => [p.stage_key, p.event_id, p.dated_fact_id]),
    [["award", null, "DF-B"], ["need", E1, null]]);
});

test("R37 R10: each placement's own date and its source on read: the event's when, the named or only dated fact, or none with why; never the capture's instants", async () => {
  const w = seeded();
  w.define();
  w.event(E1, { start: "2026-02-03T10:30", end: null, precision: "minute", zone: "Europe/Paris" }, [SA]);
  w.fact(SB, "2026-02-04", "DF-B");
  w.fact(SC, "2026-02-05", "DF-C1");
  w.fact(SC, "2026-02-06", "DF-C2");
  for (const s of [SA, SB, SC, SD]) { w.dates.reading[s] = "2026-08-01T00:00:00Z"; w.registerAt(s, "2026-08-02T00:00:00Z"); }
  await T(w, [{ stage: "need", captureSha: SA, event: E1 }, { stage: "award", captureSha: SB },
              { stage: "contract", captureSha: SC }, { stage: "contract", captureSha: SD }]);
  const r = R(w);
  const view = (/** @type {string} */ sha) => { const d = docOf(r, sha); return [d.own_date, d.own_date_source, d.own_date_ref]; };
  assert.deepEqual(view(SA), [{ value: "2026-02-03T10:30", precision: "minute", zone: "Europe/Paris" }, "event", E1]);
  assert.deepEqual(view(SB), [{ value: "2026-02-04", precision: "day", zone: ZONE }, "dated_fact", "DF-B"]);   // the one held
  assert.deepEqual(view(SC).slice(0, 2), [null, "none"]);
  assert.match(/** @type {string} */ (docOf(r, SC).own_date_why), /2 dated facts/);
  assert.deepEqual(view(SD).slice(0, 2), [null, "none"]);
  assert.match(/** @type {string} */ (docOf(r, SD).own_date_why), /no dated fact/);
  assert.doesNotMatch(JSON.stringify(r.stages), /2026-08-0[12]/);   // no registration or reading instant is a date
  // named: the member's choice of one of several
  await T(w, [{ stage: "contract", captureSha: SC, datedFact: "DF-C2" }]);
  assert.deepEqual(/** @type {DateTime} */ (docOf(R(w), SC).own_date).value, "2026-02-06");
  // read on every read, never stored: the event's when moves, the read follows; an event placed nowhere has none
  /** @type {EventHeld} held since the test's start */ (w.ev.events.get(E1)).when = { start: "2026-02-01", end: null, precision: "day", zone: ZONE };
  await T(w, [{ stage: "need", captureSha: SA, event: E1 }]);
  assert.equal(/** @type {DateTime} */ (docOf(R(w), SA).own_date).value, "2026-02-01");
  /** @type {EventHeld} held since the test's start */ (w.ev.events.get(E1)).when = null;
  assert.match(/** @type {string} */ (docOf(R(w), SA).own_date_why), /placed nowhere/);
  const cols = w.rows(`PRAGMA table_info(progression_instances)`).map((c) => c.name);
  for (const c of ["own_date", "when", "date", "value"]) assert.ok(!cols.includes(c), c);
});

test("R38: a stage dated before the stage it is after is out_of_order, naming both placements; settled by civil-time.compare at the dates' precision, else order_undetermined with why", async () => {
  const w = seeded();
  w.define();
  /** @param {FactExtra | string | null} need @param {FactExtra | string | null} award @param {{ entity?: string }} [extra] */
  const dated = async (need, award, extra = {}) => {
    w.ev.facts.clear();
    if (need) w.fact("sa", /** @type {string} */ (/** @type {FactExtra} */ (need).value || need), "DF-A", /** @type {FactExtra} */ (need).value ? /** @type {FactExtra} */ (need) : {});
    if (award) w.fact("sb", /** @type {string} */ (/** @type {FactExtra} */ (award).value || award), "DF-B", /** @type {FactExtra} */ (award).value ? /** @type {FactExtra} */ (award) : {});
    await T(w, [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sb" }], extra.entity);
    return R(w);
  };
  // "payment before award": the award (after need) dated before the need
  const r = await dated("2026-03-10", "2026-03-01");
  const f = r.findings.filter((x) => x.kind === "out_of_order");
  assert.equal(f.length, 1);
  const f0 = /** @type {Finding} the one, as just asserted */ (f[0]);
  assert.deepEqual([f0.stage_key, f0.after_stage, f0.dischargeable, f0.definition_version, f0.grade],
                   ["award", "need", false, 1, r.grade]);
  assert.deepEqual(/** @type {PairShown[]} */ (f0.placements).map((p) => [p.stage_key, p.capture_sha, /** @type {DateTime} */ (p.own_date).value]),
                   [["need", "sa", "2026-03-10"], ["award", "sb", "2026-03-01"]]);
  assert.equal(r.finding_count, r.findings.length);
  // in order: no finding, nothing undetermined
  const ok = await dated("2026-03-01", "2026-03-10");
  assert.deepEqual([ok.findings.filter((x) => x.kind === "out_of_order").length, ok.undetermined_checks.length], [0, 0]);
  // not settled: equal values at their precision, a coarser precision (a band), a date missing
  // a keyed reason passes on as civil-time answers it; a reason this module words itself is a plain word
  for (const [need, award, key] of /** @type {Array<[FactExtra | string | null, string, string | null]>} */ ([["2026-03-01", "2026-03-01", "civil-time.precision_precision_held"],
                                    [{ value: "2026-03", precision: "edtf" }, "2026-03-05", "civil-time.values.overlap"],
                                    [null, "2026-03-05", null]])) {
    const u = await dated(need, award);
    assert.equal(u.findings.filter((x) => x.kind === "out_of_order").length, 0, JSON.stringify(need));
    const o = u.undetermined_checks.filter((x) => x.kind === "order_undetermined");
    assert.equal(o.length, 1);
    const o0 = /** @type {UndeterminedCheck} the one, as just asserted */ (o[0]);
    if (key) assert.equal(/** @type {Reason} */ (o0.why).key, key, JSON.stringify(need));
    else assert.equal(typeof o0.why, "string", JSON.stringify(need));
    assert.deepEqual(o0.placements.map((p) => p.capture_sha), ["sa", "sb"]);
  }
  // R12: a decision about (progression, stage) governs it like every finding, and it stays published
  await dated("2026-03-10", "2026-03-01");
  w.p.disposeProposal({ key: "proc::award", to: "dismissed", reason: "dates as printed", definitionVersion: 1, decidedBy: "member:alice" });
  const d = /** @type {Finding} */ (R(w).findings.find((x) => x.kind === "out_of_order"));
  assert.equal(/** @type {FindingDisposition} */ (d.disposition).applies, true);
  assert.equal(R(w).open_finding_count, R(w).findings.filter((x) => !(x.disposition && x.disposition.applies)).length);
});

test("R32 R31: the amount-free junction checks: a stage dated past its term after its predecessor is placed_after_term; undetermined dates are never a finding; one response where one is admitted is R31's", async () => {
  const w = seeded();
  w.define();                                    // award: within 30 days after need (its term)
  w.fact("sa", "2026-01-10", "DF-A");
  /** @param {string} value @param {FactExtra} [extra] */
  const award = async (value, extra = {}) => {
    w.ev.facts.set("sb", []);
    w.fact("sb", value, "DF-B", extra);
    await T(w, [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sb" }]);
    return R(w);
  };
  // the term ends 2026-02-09: on its last day is within, the next day is after
  assert.deepEqual((await award("2026-02-09")).findings.filter((x) => x.kind === "placed_after_term"), []);
  const late = (await award("2026-02-10")).findings.filter((x) => x.kind === "placed_after_term");
  assert.equal(late.length, 1);
  const late0 = /** @type {Finding} the one, as just asserted */ (late[0]);
  assert.deepEqual([late0.stage_key, late0.after_stage, late0.term_ends, late0.within_interval, late0.dischargeable],
                   ["award", "need", "2026-02-09", "30 days", false]);
  assert.deepEqual(/** @type {PairShown[]} */ (late0.placements).map((p) => [p.capture_sha, /** @type {DateTime} */ (p.own_date).value]), [["sa", "2026-01-10"], ["sb", "2026-02-10"]]);
  // a band across the term's end, or a date missing: undetermined with why, never a finding
  const band = await award("2026-02", { precision: "edtf" });
  assert.deepEqual(band.findings.filter((x) => x.kind === "placed_after_term"), []);
  assert.match(/** @type {string} */ (/** @type {UndeterminedCheck} */ (band.undetermined_checks.find((x) => x.kind === "term_undetermined")).why), /overlaps the term's last day/);
  w.ev.facts.delete("sb");
  await T(w, [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sb" }]);
  const none = R(w);
  assert.deepEqual(none.findings.filter((x) => x.kind === "placed_after_term"), []);
  assert.match(/** @type {string} */ (/** @type {UndeterminedCheck} */ (none.undetermined_checks.find((x) => x.kind === "term_undetermined")).why), /no own date/);
  // a predecessor with no own date: the term is undetermined too
  w.ev.facts.delete("sa");
  w.fact("sb", "2026-09-01", "DF-B");
  assert.match(/** @type {string} */ (/** @type {UndeterminedCheck} */ (R(w).undetermined_checks.find((x) => x.kind === "term_undetermined")).why), /has no own date/);
  // one response where a stage admits one: R31's finding (no amount is read here; amounts are money-checks')
  w.fact("sa", "2026-01-10", "DF-A");
  const two = /** @type {Threaded} */ (await T(w, [{ stage: "need", captureSha: "sa" }, { stage: "award", captureSha: "sb" }, { stage: "award", captureSha: "sc" }]));
  assert.deepEqual(/** @type {Finding[]} */ (two.findings).filter((x) => x.kind === "cardinality_exceeded").map((x) => x.stage_key), ["award"]);
  // neither check is aggregated into proposals (queue words every proposal as a required stage absent); both are
  // open findings of their instance
  await award("2026-03-01");
  const feed = w.p.proposalsFeed(Date.parse("2026-03-02T00:00:00Z"));
  assert.ok(!feed.proposals.some((p) => p.stage_key === "award"));
  assert.ok(/** @type {FeedInstance} */ (feed.instances[0]).findings.some((x) => x.kind === "placed_after_term"));
  // derived on read, never stored (R24)
  for (const t of w.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'progression%'`).map((x) => x.name))
    for (const c of w.rows(`PRAGMA table_info(${t})`).map((x) => x.name)) assert.ok(!/order|term|junction/.test(/** @type {string} a column name */ (c)), `${t}.${c}`);
});
