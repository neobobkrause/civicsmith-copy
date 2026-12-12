/* observation-log: the vocabulary and the pure judgements (R1, R11, R12, R26, R27, R28), at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as ol from "../../../src/observation-log/index.mjs";
import { world } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { TierEvidence, StepName } from "../../../src/textchain.mjs" */
/** @import { LeadCheckCode } from "../../../src/observation-log/checks.mjs" */

/** @param {unknown} s @returns {boolean} */
const sentence = (s) => typeof s === "string" && s.trim().length > 10;

test("R1 the vocabulary: the four levels, the states with NEVER_LOOKED named, the actor classes, the ten authority kinds (T41: `step`), the seven subject kinds, each with a sentence", () => {
  assert.deepEqual(Object.keys(ol.OBSERVATION_LEVELS).sort(), ["content", "document", "internet", "meaning"]);
  assert.deepEqual(Object.keys(ol.OBSERVATION_STATES).sort(),
    ["LOOKED_ABSENT", "LOOKED_INDETERMINATE", "NEVER_LOOKED", "PRESENT", "partial"]);
  assert.deepEqual(Object.keys(ol.OBSERVATION_ACTOR_CLASSES).sort(), ["machine", "member", "plane"]);
  assert.deepEqual(Object.keys(ol.OBSERVATION_AUTHORITY_KINDS).sort(),
    ["acquire", "derive", "extract", "lead", "link", "objective", "ratify", "run", "step", "sweep"]);
  assert.deepEqual(Object.keys(ol.OBSERVATION_SUBJECT_KINDS).sort(),
    ["address", "capture", "description", "entity", "extent", "reference", "unstated"]);
  for (const v of [ol.OBSERVATION_LEVELS, ol.OBSERVATION_STATES, ol.OBSERVATION_ACTOR_CLASSES,
                   ol.OBSERVATION_AUTHORITY_KINDS, ol.OBSERVATION_SUBJECT_KINDS])
    for (const [k, s] of Object.entries(v)) assert.ok(sentence(s), `${k} has a sentence`);
  assert.ok(!("member" in ol.OBSERVATION_AUTHORITY_KINDS), "a member's own search has no authority (§4.6)");
  assert.deepEqual([...ol.DEFINITIVE_STATES].sort(), ["LOOKED_ABSENT", "PRESENT"]);
});

test("R1 the content-axis states, the undetermined answer apart from them, the missing-row causes and the coverage of a row, each with its sentence", () => {
  assert.deepEqual(Object.keys(ol.CONTENT_AXIS_STATES).sort(), ["indexed_full", "indexed_none", "indexed_partial", "not_extracted"]);
  assert.equal(ol.CONTENT_AXIS_UNDETERMINED, "undetermined");
  assert.ok(!(ol.CONTENT_AXIS_UNDETERMINED in ol.CONTENT_AXIS_STATES));
  for (const s of Object.values(ol.CONTENT_AXIS_STATES)) assert.ok(sentence(s));
  assert.deepEqual(Object.keys(ol.MISSING_ROW_CAUSES).sort(), ["never_looked", "pre_log", "purged", "watermark_band"]);
  assert.deepEqual(Object.keys(ol.MEANING_MISSING_ROW_CAUSES).sort(), Object.keys(ol.MISSING_ROW_CAUSES).sort());
  for (const s of [...Object.values(ol.MISSING_ROW_CAUSES), ...Object.values(ol.MEANING_MISSING_ROW_CAUSES)]) assert.ok(sentence(s));
  assert.deepEqual([...ol.ALL_MISSING_ROW_CAUSES], ["pre_log", "purged", "never_looked"]);
  assert.deepEqual(Object.keys(ol.OBSERVATION_COVERAGE).sort(), ["backed", "none_owed"]);
  assert.equal(ol.OBSERVATION_COVERAGE_UNDETERMINED, "undetermined");
  // the coverage of a row, decided from the row alone
  assert.equal(ol.observationCoverage({ state: "PRESENT", resultRef: "abc" }), "backed");
  assert.equal(ol.observationCoverage({ state: "PRESENT", resultRef: null }), "undetermined");
  assert.equal(ol.observationCoverage({ state: "PRESENT", resultRef: "" }), "undetermined");
  for (const s of ["LOOKED_ABSENT", "LOOKED_INDETERMINATE", "partial"])
    assert.equal(ol.observationCoverage({ state: s, resultRef: null }), "none_owed");
  assert.equal(ol.observationCoverage({ state: "partial", resultRef: "x" }), "backed");
});

test("R1 R2 the coverage of a row and C-22.10 turn on one condition: over every state and referent, a row reads undetermined exactly where the append refuses it C-22.10", () => {
  for (const state of Object.keys(ol.OBSERVATION_STATES).filter((s) => s !== "NEVER_LOOKED"))
    for (const resultRef of [null, "", "c"]) {
      const r = ol.checkObservation({ authority_kind: "acquire", state, result_kind: resultRef ? "capture" : null, result_ref: resultRef });
      const refusedNoReferent = !!r && r.check === "C-22.10";
      assert.equal(ol.observationCoverage({ state, resultRef }) === ol.OBSERVATION_COVERAGE_UNDETERMINED, refusedNoReferent,
        `${state} with ${JSON.stringify(resultRef)}`);
      if (!refusedNoReferent) assert.equal(r, null, `${state} with ${JSON.stringify(resultRef)} is otherwise accepted`);
    }
});

test("R11 missingCause: pre_log on the artifact; purged with no row at the level, no registration instant, or entry before the first row; watermark_band inside the one second before; never_looked only at or after", () => {
  const first = "2026-09-27T03:00:15Z";
  assert.equal(ol.missingCause({ hasArtifact: true, registeredAt: null, firstRowAt: null }), "pre_log");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T04:00:00Z", firstRowAt: null }), "purged");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: null, firstRowAt: first }), "purged");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T02:59:00.000Z", firstRowAt: first }), "purged");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T03:00:13.999Z", firstRowAt: first }), "purged");
  // the band: the clock second before the first row's own second
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T03:00:14.000Z", firstRowAt: first }), "watermark_band");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T03:00:14.999Z", firstRowAt: first }), "watermark_band");
  // the tie inside one second, and after
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T03:00:15.000Z", firstRowAt: first }), "never_looked");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-27T03:00:15.900Z", firstRowAt: first }), "never_looked");
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "2026-09-28T00:00:00Z", firstRowAt: first }), "never_looked");
  // an unreadable instant never reaches the positive statement
  assert.equal(ol.missingCause({ hasArtifact: false, registeredAt: "yesterday", firstRowAt: first }), "purged");
  // a watermark stored with a fraction has no band
  assert.equal(ol.missingCause({ registeredAt: "2026-09-27T03:00:14.500Z", firstRowAt: "2026-09-27T03:00:15.000Z" }), "purged");
});

test("R11 causesNotRuledOut: pre_log a set of one at every sidedness; never_looked a set of one on two-sided evidence and all three on one-sided or undeclared evidence (K331); purged and the band leave two on two-sided evidence and all three otherwise; an unknown cause the widest set; the document level's sidedness stated", () => {
  for (const sided of [true, false, undefined]) assert.deepEqual(ol.causesNotRuledOut("pre_log", sided === undefined ? {} : { evidenceOneSided: sided }), ["pre_log"], String(sided));
  assert.deepEqual(ol.causesNotRuledOut("never_looked", { evidenceOneSided: false }), ["never_looked"]);
  assert.deepEqual(ol.causesNotRuledOut("never_looked", { evidenceOneSided: true }), ["pre_log", "purged", "never_looked"]);
  assert.deepEqual(ol.causesNotRuledOut("never_looked"), ["pre_log", "purged", "never_looked"], "undeclared takes the wide set");
  // at each level's declared kinds: a one-sided kind's never_looked names all three, a two-sided kind's names itself
  /** @param {Record<string, boolean>} m @param {string} k */
  const at = (m, k) => { const v = m[k]; return ol.causesNotRuledOut("never_looked", v === undefined ? {} : { evidenceOneSided: v }); };
  assert.deepEqual(at(ol.DOCUMENT_EVIDENCE_IS_ONE_SIDED, "address"), ["pre_log", "purged", "never_looked"]);
  assert.deepEqual(at(ol.MEANING_EVIDENCE_IS_ONE_SIDED, "reference"), ["pre_log", "purged", "never_looked"]);
  assert.deepEqual(at(ol.MEANING_EVIDENCE_IS_ONE_SIDED, "entity"), ["pre_log", "purged", "never_looked"]);
  assert.deepEqual(at(ol.MEANING_EVIDENCE_IS_ONE_SIDED, "capture"), ["never_looked"]);
  assert.deepEqual(at(ol.CONTENT_EVIDENCE_IS_ONE_SIDED, "capture"), ["never_looked"]);
  assert.deepEqual(at(ol.INTERNET_EVIDENCE_IS_ONE_SIDED, "description"), ["never_looked"]);
  for (const c of ["purged", "watermark_band"]) {
    assert.deepEqual(ol.causesNotRuledOut(c, { evidenceOneSided: false }), ["purged", "never_looked"]);
    assert.deepEqual(ol.causesNotRuledOut(c, { evidenceOneSided: true }), ["pre_log", "purged", "never_looked"]);
    assert.deepEqual(ol.causesNotRuledOut(c), ["pre_log", "purged", "never_looked"]);
  }
  assert.deepEqual(ol.causesNotRuledOut("gremlins", { evidenceOneSided: false }), ["pre_log", "purged", "never_looked"]);
  // where the evidence is one-sided (a reference, an entity) a missing row leaves all three open
  assert.equal(ol.MEANING_EVIDENCE_IS_ONE_SIDED.reference, true);
  assert.equal(ol.MEANING_EVIDENCE_IS_ONE_SIDED.entity, true);
  assert.equal(ol.MEANING_EVIDENCE_IS_ONE_SIDED.capture, false);
  assert.equal(ol.CONTENT_EVIDENCE_IS_ONE_SIDED.capture, false);
  assert.equal(ol.INTERNET_EVIDENCE_IS_ONE_SIDED.description, false);
  // the document level (N113, K306): an address is one-sided, so its missing row names all three causes
  assert.deepEqual(ol.DOCUMENT_EVIDENCE_IS_ONE_SIDED, { address: true });
  for (const c of ["purged", "watermark_band"])
    assert.deepEqual(ol.causesNotRuledOut(c, { evidenceOneSided: ol.DOCUMENT_EVIDENCE_IS_ONE_SIDED.address }),
      ["pre_log", "purged", "never_looked"]);
  // each sidedness is keyed by a subject kind R1 states with its sentence, beside the reference and entity words
  for (const m of [ol.DOCUMENT_EVIDENCE_IS_ONE_SIDED, ol.CONTENT_EVIDENCE_IS_ONE_SIDED, ol.MEANING_EVIDENCE_IS_ONE_SIDED,
                   ol.INTERNET_EVIDENCE_IS_ONE_SIDED])
    for (const [k, v] of Object.entries(m)) {
      assert.ok(sentence(ol.OBSERVATION_SUBJECT_KINDS[/** @type {keyof typeof ol.OBSERVATION_SUBJECT_KINDS} */ (k)]), k);
      assert.equal(typeof v, "boolean", k);
    }
});

test("R12 contentAxisFor: the two axes never merged; no row is not_extracted only under never_looked and undetermined naming the cause otherwise", () => {
  const nl = ol.contentAxisFor({ observed: null, missingCause: "never_looked" });
  assert.deepEqual([nl.state, nl.determined, nl.missing_cause], ["not_extracted", true, "never_looked"]);
  for (const cause of /** @type {(keyof typeof ol.MISSING_ROW_CAUSES)[]} */ (["pre_log", "purged", "watermark_band"])) {
    const u = ol.contentAxisFor({ observed: null, missingCause: cause });
    assert.deepEqual([u.state, u.determined, u.missing_cause], ["undetermined", false, cause]);
    assert.ok(u.why.includes(ol.MISSING_ROW_CAUSES[cause]));
  }
  assert.equal(ol.contentAxisFor({ observed: null }).missing_cause, "purged", "an absent cause takes the weakest");
  assert.equal(ol.contentAxisFor({ observed: null, missingCause: "nonsense" }).state, "undetermined");
  for (const s of ["LOOKED_ABSENT", "LOOKED_INDETERMINATE"])
    assert.equal(ol.contentAxisFor({ observed: s, reason: "no text" }).state, "indexed_none");
  // extraction PRESENT, index read apart
  const base = { observed: "PRESENT", unitIndex: true };
  assert.equal(ol.contentAxisFor({ ...base, unitsComplete: true, indexObserved: "PRESENT" }).state, "indexed_full");
  assert.equal(ol.contentAxisFor({ ...base, unitsComplete: false, indexObserved: "partial" }).state, "indexed_partial");
  assert.equal(ol.contentAxisFor({ ...base, unitsComplete: null }).state, "undetermined");
  assert.equal(ol.contentAxisFor({ ...base, unitsComplete: false, indexObserved: "LOOKED_INDETERMINATE", indexReason: "no arm" }).state, "indexed_none");
  assert.equal(ol.contentAxisFor({ observed: "partial", unitIndex: true, unitsComplete: true, indexObserved: "PRESENT" }).state, "indexed_partial",
    "an extraction that got part of the document is never indexed_full, whatever the index holds");
  assert.equal(ol.contentAxisFor({ observed: "PRESENT", unitIndex: false }).state, "undetermined");
});

test("R26 every C-22 row is this module's: AI_RUN_CHECKS held here whole (K586), numbers and codes as allocated, each `where` naming this module's site, each translation a sentence a member can read, each refusal the append answers carrying its row; C-54.2–C-54.12 are this module's rows, C-54.11 (LEAD_LOOK_NO_DETAIL) and C-54.12 (LEAD_SHARE_NO_REASON) DEC-88's, each answered at its site", () => {
  const want = { AI_LOG_STATE_UNKNOWN: "C-22.1", AI_LOG_GOVERNED_ABSENCE: "C-22.2", AI_LOG_SHELL_PRESENT: "C-22.3",
                 AI_RUN_CONDITION_UNKNOWN: "C-22.4", AI_LOG_NOT_A_BUNDLE: "C-22.6", OBS_AUTHORITY_UNNAMED: "C-22.9",
                 OBS_PRESENT_NO_REFERENT: "C-22.10", AI_LOG_NEVER_LOOKED_STORED: "C-22.17" };
  assert.deepEqual(Object.fromEntries(Object.entries(ol.AI_RUN_CHECKS).map(([k, r]) => [k, r.check])), want);
  assert.equal(ol.OBSERVATION_CHECKS, ol.AI_RUN_CHECKS, "one object under both names");
  assert.deepEqual([...ol.OBSERVATION_CHECK_KEYS].sort(), Object.keys(want).sort());
  for (const [k, r] of Object.entries(ol.AI_RUN_CHECKS)) {
    assert.deepEqual(Object.keys(r).sort(), ["check", "translation", "where"], k);
    assert.ok(r.translation.trim().length >= 40, `${k}'s translation is a sentence, not a label`);
    assert.match(r.where, /^src\/observation-log\/vocabulary\.mjs (checkObservation|checkCondition)\b/, `${k} names its site in this module`);
  }
  // every C-22 refusal the append answers carries the row's own number and translation, read from here
  const cases = {
    AI_LOG_NOT_A_BUNDLE: { bundle: "INFO-2026-0001" }, OBS_AUTHORITY_UNNAMED: { authority_kind: "member" },
    AI_LOG_STATE_UNKNOWN: { state: "MAYBE" }, AI_LOG_NEVER_LOOKED_STORED: { state: "NEVER_LOOKED" },
    AI_LOG_GOVERNED_ABSENCE: { governed: true }, AI_LOG_SHELL_PRESENT: { state: "PRESENT", condition: "client-rendered-shell", result_ref: "c" },
    OBS_PRESENT_NO_REFERENT: { state: "PRESENT" }, AI_RUN_CONDITION_UNKNOWN: { state: "LOOKED_INDETERMINATE", condition: "no-such" },
  };
  assert.deepEqual(Object.keys(cases).sort(), Object.keys(want).sort());
  for (const [k, over] of Object.entries(cases)) {
    const r = ol.checkObservation({ authority_kind: "acquire", state: "LOOKED_ABSENT", ...over });
    assert.ok(r, k);
    assert.deepEqual([r.ok, r.code, r.check, r.translation],
      [false, k, want[/** @type {keyof typeof want} */ (k)], ol.AI_RUN_CHECKS[/** @type {keyof typeof ol.AI_RUN_CHECKS} */ (k)].translation], k);
    assert.ok(typeof r.detail === "string" && r.detail.length > 0, k);
  }
  // C-22.1's detail names the offending value and the vocabulary it is not in
  const bad = ol.checkObservation({ authority_kind: "acquire", state: "MAYBE" });
  assert.ok(bad);
  assert.match(bad.detail, /'MAYBE' is not one of NEVER_LOOKED, LOOKED_ABSENT, LOOKED_INDETERMINATE, PRESENT, partial \(D-129\)/);
  const absent = ol.checkObservation({ authority_kind: "acquire" });
  assert.ok(absent);
  assert.match(absent.detail, /'\(absent\)' is not one of/);
  assert.equal(ol.checkCondition("no-such")?.check, "C-22.4");
  const lead = { LEAD_NOT_A_MEMBER: "C-54.2", LEAD_NO_WORDS: "C-54.3", LEAD_TOO_LONG: "C-54.4", LEAD_NOT_FOUND: "C-54.5",
                 LEAD_LOOK_STATE: "C-54.6", LEAD_LOOK_REFERENT: "C-54.7", LEAD_LOOK_NOT_A_MEMBER: "C-54.8",
                 LEAD_SHARE_NOT_A_PARTICIPANT: "C-54.9", LEAD_SHARE_NOT_AUTHOR: "C-54.10",
                 LEAD_LOOK_NO_DETAIL: "C-54.11", LEAD_SHARE_NO_REASON: "C-54.12" };
  assert.deepEqual(Object.fromEntries(Object.entries(ol.LEAD_CHECKS).map(([k, r]) => [k, r.check])), lead);
  for (const [k, r] of Object.entries(ol.LEAD_CHECKS)) {
    assert.ok(sentence(r.translation), k);
    assert.match(r.where, /^src\/observation-log\/index\.mjs /, `${k} names its site in this module`);
  }
  assert.ok(!("LEAD_NOT_EVIDENCE" in ol.LEAD_CHECKS), "C-54.1 is the leg grammars' row, not this module's");
  assert.deepEqual(Object.keys(ol.LEAD_CHECKS).slice(-2), ["LEAD_LOOK_NO_DETAIL", "LEAD_SHARE_NO_REASON"], "after C-54.10");
  assert.equal(ol.LEAD_CHECKS.LEAD_LOOK_NO_DETAIL.where, "src/observation-log/index.mjs leadLook > is-lead-look");
  assert.equal(ol.LEAD_CHECKS.LEAD_SHARE_NO_REASON.where, "src/observation-log/index.mjs leadShare > is-lead-share");
  // each new row is what its site answers, number and translation read from here
  const w = world();
  w.project("PROJ-A"); w.participant("PROJ-A", "alice");
  const L = w.obs.lead({ words: "w", author: "alice" }).lead_id;
  const look = w.obs.leadLook({ lead: L, state: "LOOKED_ABSENT", looker: "alice", viewer: "member:alice" });
  const share = w.obs.leadShare({ lead: L, project: "PROJ-A", sharer: "alice", viewer: "member:alice" });
  /** @type {[unknown, LeadCheckCode][]} */
  const pairs = [[look, "LEAD_LOOK_NO_DETAIL"], [share, "LEAD_SHARE_NO_REASON"]];
  for (const [r, k] of pairs) {
    const rr = /** @type {Record<string, unknown>} */ (r);
    assert.deepEqual([rr.ok, rr.code, rr.check, rr.translation], [false, k, ol.LEAD_CHECKS[k].check, ol.LEAD_CHECKS[k].translation], k);
  }
});

test("R27 one judgement, one place: every writer's outcome rule, the content-axis rule and the missing-row rule are exported pure functions that answer without storage", () => {
  for (const f of /** @type {(keyof typeof ol)[]} */ (["checkObservation", "checkCondition", "observationReferentFault", "contentObservationsFor", "readerRunObservation",
                   "resolutionObservation", "derivationObservation", "derivationStatement", "contentAxisFor", "missingCause",
                   "causesNotRuledOut", "enteredAfterFirstRow", "observationCoverage"]))
    assert.equal(typeof ol[f], "function", f);
  // the writer rules decide rows without a store
  assert.equal(ol.readerRunObservation({ found: true, entities: [{}], content_type: "agenda" }, "s").row?.state, "PRESENT");
  assert.equal(ol.readerRunObservation({ found: false, entities: [] }, "s").row?.state, "LOOKED_ABSENT");
  assert.equal(ol.readerRunObservation({ found: false, entities: [] }, "s", { readerRegistered: false }).row?.state, "LOOKED_INDETERMINATE");
  assert.equal(ol.readerRunObservation(null, "s").row, null);
  assert.equal(ol.resolutionObservation({ ref: "k:1", matches: [] }).row?.state, "LOOKED_ABSENT");
  const hit = ol.resolutionObservation({ ref: "k:1", matches: [{ entity_id: "ENT-1", grade: "A" }, { entity_id: "ENT-2", grade: "C" }] }).row;
  assert.ok(hit);
  assert.deepEqual([hit.state, hit.resultKind, hit.resultRef], ["PRESENT", "entity", "ENT-1"]);
  assert.equal(ol.derivationObservation({ entityId: "ENT-1", count: 0, documents: 1 }).row?.state, "LOOKED_ABSENT");
  assert.equal(ol.derivationObservation({ entityId: "ENT-1", count: 3, documents: 3 }).row?.state, "PRESENT");
  assert.equal(ol.derivationObservation({ entityId: "ENT-1", count: 3, documents: 40, truncated: true }).row?.state, "partial");
  assert.equal(ol.derivationStatement(null, "never_looked").derived, "never_derived");
  assert.equal(ol.derivationStatement(null, "pre_log").derived, "pre_log");
  assert.equal(ol.derivationStatement(null, "watermark_band").derived, "undetermined");
  assert.equal(ol.derivationStatement({ state: "partial", at: "t", detail: "the derivation over 32 document(s) concerning" }).cut, true);
});

test("R28 no place is named in the module's outward text: every exported sentence, refusal translation and published answer word", () => {
  const PLACE = /\b(oakland|alameda|berkeley|california|san francisco|county of|city of|state of)\b/i;
  /** @type {string[]} */
  const strings = [];
  /** @param {unknown} v @param {number} [depth] */
  const walk = (v, depth = 0) => {
    if (depth > 4 || v == null) return;
    if (typeof v === "string") { strings.push(v); return; }
    if (v instanceof Set) { for (const x of v) walk(x, depth + 1); return; }
    if (typeof v === "object") for (const x of Object.values(v)) walk(x, depth + 1);
  };
  for (const [k, v] of Object.entries(ol)) if (typeof v !== "function") walk(v);
  assert.ok(strings.length > 100);
  for (const s of strings) assert.doesNotMatch(s, PLACE);
});

test("R36 four served sentences name your group's Civicsmith (DEC-149): the actor class `plane`, the authority kind `objective`, the content detail for pages no engine could read, and `render-deferred`'s opening; every key and stored value unchanged; no served sentence says the plane, this or the instance, copy or server for it; rows already written keep their detail", () => {
  const CIVICSMITH = word("queue.capture-completed-unattended.who");
  // the actor class `plane` and the authority kind `objective`: the keys stay the stored values (R29), the sentences move
  assert.equal(ol.OBSERVATION_ACTOR_CLASSES.plane, word("observation-log.plane"));
  assert.equal(ol.OBSERVATION_AUTHORITY_KINDS.objective, word("observation-log.objective"));
  assert.deepEqual(Object.keys(ol.OBSERVATION_ACTOR_CLASSES), ["plane", "machine", "member"]);
  assert.ok("objective" in ol.OBSERVATION_AUTHORITY_KINDS);
  // R6's content-level detail for a reading with pages left unread, at every arm that composes it
  const PAGES = word("observation-log.parts.push.document_pages_engine");
  /** @returns {{ tiers: TierEvidence[], unclassified: StepName[] }} */
  const tiers = () => ({ tiers: [{ tier: 1, covers: "all", steps: ["layer"] }], unclassified: [] });
  const base = { read_from_text: true, text_source: [{ step: "layer", tier: 1 }], page_count: 2, tier3_candidate: true };
  for (const r of [base, { ...base, read_from_text: false }, { ...base, text_chars: 0 }]) {
    const rows = ol.contentObservationsFor(r, "c", tiers).rows;
    assert.ok(rows.length > 0);
    for (const row of rows) assert.ok(row.detail.split("; ").includes(PAGES), row.detail);
  }
  const noPagesRow = ol.contentObservationsFor({ ...base, tier3_candidate: false }, "c", tiers).rows[0];
  assert.ok(noPagesRow);
  assert.ok(!noPagesRow.detail.includes(CIVICSMITH), "said only where pages were left unread");
  // and in the row the writer appends
  const w = world();
  w.obs.observeExtraction("INFO-2026-0001", "c1", base);
  const last1 = w.log().at(-1);
  assert.ok(last1);
  assert.ok(String(last1.detail).includes(PAGES));
  // `render-deferred`: its opening re-worded, the rest of its sentence unchanged
  assert.equal(ol.CONDITION_KINDS["render-deferred"], ol.RENDER_DEFERRED_CONDITION, "the product's own localize call");
  assert.equal(ol.checkCondition("render-deferred"), null, "the key is unchanged and still accepted");
  // no served sentence of this module says the plane, this or the instance, copy or server for the group's Civicsmith:
  // every exported vocabulary and published answer word, and the four composed sentences above
  const OLD = /\b(the plane|this plane|this instance|the instance|copy|server)\b/i;
  /** @type {string[]} */
  const strings = [];
  /** @param {unknown} v @param {number} [depth] */
  const walk = (v, depth = 0) => {
    if (depth > 4 || v == null) return;
    if (typeof v === "string") { strings.push(v); return; }
    if (v instanceof Set) { for (const x of v) walk(x, depth + 1); return; }
    if (typeof v === "object") for (const x of Object.values(v)) walk(x, depth + 1);
  };
  for (const [k, v] of Object.entries(ol)) if (typeof v !== "function" && k !== "OBSERVATION_LOG_SCHEMA") walk(v);
  assert.ok(strings.length > 100);
  for (const s of strings) assert.doesNotMatch(s, OLD, s);
  const last2 = w.log().at(-1);
  assert.ok(last2);
  for (const s of [PAGES, String(last2.detail)]) assert.doesNotMatch(s, OLD, s);
  // a row written before T35 keeps its stored detail as written (R4, append-only): reads return it, never re-composed
  const OLD_DETAIL = "first extraction; text over the whole document; tier 1; this document has pages no engine bound to this instance could read";
  assert.equal(w.obs.observe({ authority_kind: "extract", authority: "INFO-2026-0001", level: "content", subject_kind: "capture",
    subject: "c0", state: "partial", result_kind: "reading", result_ref: "c0", detail: OLD_DETAIL }), null);
  assert.equal(w.obs.contentRows("c0").extraction?.detail, OLD_DETAIL);
  assert.equal(w.obs.latest("content").find((r) => r.subject === "c0")?.detail, OLD_DETAIL);
});
