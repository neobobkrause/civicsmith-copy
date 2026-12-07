/* case-disclosures: the tensions a case discloses (R1), sight at the act (R17) and undetermined stated (R18), at this
   module's interface: `tensionsRead`, `tensionsJudged`, `tensionsUndetermined` and the section's renderers. Ported from
   case-authoring's `tensions` arms (N529), called on the services rather than through `op=publish`. Every candidate is
   laid down through the real `contradiction` module's own doors (a pairing forms a pair, a run proposes it, a member
   acts on it); a failed or a scripted read is a stand-in at its R29. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, ADMIN, sha } from "./fixture.mjs";
import { CASE_DISCLOSURE_CHECKS, TENSION_TEMPLATES, HIGHLIGHT_SENTENCE, NOT_SHOWN_WORDS, TENSIONS_DEPTH_STATED,
         tensionSide, tensionTemplate, tensionSentence, tensionsUnreadStated, tensionFrontmatterLines,
         tensionBodyLines } from "../../../src/case-disclosures/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { candidateReads } from "../contradiction/fixtures.mjs";
/** @import { WorldOptions } from "./fixture.mjs" */
/** @import { DisclosureCode } from "../../../src/case-disclosures/checks.mjs" */
/** @import { Disclosed, ContradictionServices, RecordOnRead } from "../../../src/case-disclosures/index.mjs" */
/** @import { TensionEntry, TensionDisclosed, TensionSide } from "../../../src/case-disclosures/document.mjs" */
/** @import { Pair, State } from "../../../src/contradiction/index.mjs" */
/** @import { TensionTemplate } from "../../../src/case-disclosures/document.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** What the renderers' tests read of a judgment: its entries and the owner's list by candidate.
 *  @typedef {{entries: readonly TensionEntry[], byCandidate: Map<string, Disclosed>}} Judged */
/** One template case: a candidate's standing, and for a highlighted one its seen side.
 *  @typedef {{state: State, kind?: string, explanation?: string, unseen_other_side?: true, side?: TensionSide}} TemplateCase */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", F = "INQ-2026-0001-q", G = "INQ-2026-0002-g";
const RUN = "RUN-2026-0001";
const CA = sha("passage a"), CB = sha("passage b"), CH = sha("the hidden passage");
const AT = "2026-09-28T01:00:00Z";

/** @param {World} w @param {(p: Pair) => boolean} match @param {string} [label] @returns {string} */
function propose(w, match, label = "record") {
  const formed = w.contradiction.pairs({ key: "K1", viewer: ADMIN });
  const p = formed.ok === true ? formed.pairs.find(match) : undefined;
  if (!p) throw new Error("no K1 pair formed");
  const r = w.contradiction.propose({ run: RUN, proposedBy: "class:ai/t", viewer: ADMIN, caller: "member:alice",
                                      proposals: [{ key: "K1", a: p.a, b: p.b, label, reason: "the machine's reason" }] });
  if (!r.ok) throw new Error(`propose refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r.candidates[0]?.candidate ?? assert.fail(`propose wrote no candidate: ${JSON.stringify(r).slice(0, 300)}`);
}
/* F rests on two passages, one supporting and one cutting against it: a K1 duty on what F rests on, one level deep. */
/** @param {WorldOptions} [opts] */
function seen(opts) {
  const w = world(opts);
  for (const m of ["alice", "bo"]) w.member(m);
  w.content(CA, w.doc(DOC), DOC); w.content(CB, w.doc(DOC2), DOC2);
  w.finding(F, [{ target: DOC, content_id: CA }, { target: DOC2, role: "cuts_against", content_id: CB }]);
  const P = w.project("Team", "alice", [F]);
  w.runs.set(RUN, { status: "running", principal: "member:alice" });
  return { w, P, id: propose(w, (p) => p.inquiry === F) };
}
/* F rests on passage a; G sets passage a against a passage filed in bo's project H, which alice may not see. */
function hidden() {
  const w = world();
  for (const m of ["alice", "bo"]) w.member(m);
  w.content(CA, w.doc(DOC), DOC);
  w.finding(F, [{ target: DOC, content_id: CA }]);
  w.finding(G, [{ target: DOC, content_id: CA }]);
  const H = w.project("Hidden", "bo", [G]);
  w.content(CH, sha("the hidden capture"), H, "the hidden minutes, page 4");
  w.st.sql.exec(`INSERT INTO inquiry_basis (bundle_id, ord, target_id, target_type, role, note, content_id)
                 VALUES (?, 1, ?, 'information', 'cuts_against', NULL, ?)`, G, DOC, CH);
  const P = w.project("Team", "alice", [F, G]);
  w.runs.set(RUN, { status: "running", principal: "member:alice" });
  return { w, P, H, id: propose(w, (p) => p.a.content_id === CH || p.b.content_id === CH) };
}
/** @param {string} id @param {string} [words] */
const disclose = (id, words) => [{ candidate: id, ...(words === undefined ? {} : { words }) }];
/** A refusal of `code`, with its row's check and translation.
 *  @param {Readonly<{ok: boolean, reason: string, code: string, check: string, translation: string}> | null | undefined} r
 *  @param {DisclosureCode} code */
function refused(r, code) {
  assert.ok(r, `no refusal: ${code}`);
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([r.reason, r.code, r.check, r.translation],
    [code, code, CASE_DISCLOSURE_CHECKS[code].check, CASE_DISCLOSURE_CHECKS[code].translation]);
}
/* What `publishCase` hands the renderers: each entry with the owner's words and the `author` stamp at the act. */
/** @param {Judged} j @param {string} [by] @returns {TensionDisclosed[]} */
const acknowledged = (j, by = "alice") => j.entries.map((e) => ({ ...e, words: j.byCandidate.get(e.candidate)?.words ?? null,
                                                                 acknowledged_by: by, acknowledged_at: AT }));
/* The frontmatter the renderers wrote, read back by record-grammar's parser; a document without one fails the test. */
/** @param {readonly string[]} lines @returns {FrontMap} */
const fmOf = (lines) => parseFrontmatter(["---", ...lines, "---", ""].join("\n")).data ?? assert.fail("no frontmatter");
/** @param {FrontValue | undefined} v @returns {FrontValue[]} the list `v` is; anything else fails the test */
const listOf = (v) => (Array.isArray(v) ? v : assert.fail(`not a list: ${JSON.stringify(v)}`));
/** @param {FrontValue | undefined} v @returns {FrontMap} the entry `v` is, or no members where it is not one */
const entryOf = (v) => (v != null && typeof v === "object" && !Array.isArray(v) ? v : {});

test("R1 (C-120.1): tensionsJudged names each undisclosed tension the read answers, with both sides when the owner sees both; it writes nothing; listed, nothing refuses and its entries carry the sides and state — disclose, never block (DEC-76 item 4)", () => {
  const { w, id } = seen();
  const prep = w.prepared([F]);
  const before = w.snapshot();
  const j = w.cd.tensionsJudged(prep, V("alice"), null);
  assert.equal(j.refusals.length, 1);
  const r0 = j.refusals[0];
  assert.ok(r0?.reason === "TENSION_NOT_DISCLOSED");
  refused(r0, "TENSION_NOT_DISCLOSED");
  assert.deepEqual(r0.undisclosed.map((u) => [u.candidate, u.finding, "state" in u ? u.state : undefined]), [[id, F, "open"]]);
  const u0 = r0.undisclosed[0];
  assert.ok(u0 && "a" in u0 && u0.a && u0.b, "seen whole: named with both sides");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* an empty list discloses nothing; a list naming it refuses nothing */
  const empty = w.cd.tensionsJudged(prep, V("alice"), []).refusals[0];
  assert.ok(empty?.reason === "TENSION_NOT_DISCLOSED");
  refused(empty, "TENSION_NOT_DISCLOSED");
  const ok = w.cd.tensionsJudged(prep, V("alice"), disclose(id, "we read the later page"));
  assert.deepEqual(ok.refusals, []);
  assert.deepEqual(ok.entries.map((e) => [e.candidate, e.finding, e.state, e.unseen_other_side, e.depth]), [[id, F, "open", false, 1]]);
  const e0 = ok.entries[0];
  assert.ok(e0 && e0.unseen_other_side === false, "seen whole");
  assert.deepEqual([e0.a.text, e0.a.source, e0.b.text, e0.b.source],
    [`the page of ${DOC}`, DOC, `the page of ${DOC2}`, DOC2]);
  assert.equal(ok.byCandidate.get(id)?.words, "we read the later page");
  /* the read itself: the same entries, and `unread` empty */
  const read = w.cd.tensionsRead(prep, V("alice"));
  assert.ok(read.ok === true, JSON.stringify(read).slice(0, 400));
  assert.deepEqual([read.ok, read.entries, read.unread], [true, ok.entries, []]);
  /* negative control: a finding with no tension on it needs no list */
  const n = world(); n.member("alice"); n.doc(DOC); n.finding(F, [{ target: DOC }]);
  assert.deepEqual(n.cd.tensionsJudged(n.prepared([F]), V("alice"), null).refusals, []);
});

test("R1 (C-120.2): a listed candidate the read does not answer — one resolved since, or one nothing holds — is DISCLOSURE_NOT_STANDING, after C-120.1 when both hold", () => {
  const { w, id } = seen();
  const prep = w.prepared([F]);
  const other = sha("no such candidate");
  const j = w.cd.tensionsJudged(prep, V("alice"), [...disclose(id), { candidate: other }]);
  assert.deepEqual(j.refusals.map((r) => r.reason), ["DISCLOSURE_NOT_STANDING"]);
  const r0 = j.refusals[0];
  assert.ok(r0?.reason === "DISCLOSURE_NOT_STANDING");
  refused(r0, "DISCLOSURE_NOT_STANDING");
  assert.deepEqual(r0.not_standing, [{ candidate: other, ord: 1 }]);
  /* both: C-120.1 first, then C-120.2 */
  assert.deepEqual(w.cd.tensionsJudged(prep, V("alice"), [{ candidate: other }]).refusals.map((r) => r.reason),
    ["TENSION_NOT_DISCLOSED", "DISCLOSURE_NOT_STANDING"]);
  /* resolved corrected: no longer standing */
  assert.equal(w.contradiction.clarify({ candidate: id, choice: "one_wrong", wrongSide: "b", reason: "a misread page",
                                         viewer: V("alice"), author: V("alice") }).ok, true);
  const resolved = w.cd.tensionsJudged(prep, V("alice"), disclose(id)).refusals[0];
  assert.ok(resolved?.reason === "DISCLOSURE_NOT_STANDING");
  refused(resolved, "DISCLOSURE_NOT_STANDING");
  const none = new Map(/** @type {[string, Disclosed][]} none */ ([]));
  assert.deepEqual(w.cd.tensionsJudged(prep, V("alice"), null), { refusals: [], entries: [], unread: [], byCandidate: none });
});

test("R1: tensionsDisclosed is a list of {candidate, words?}: a malformed one is BAD_COMPLETENESS naming the field, alone; absent is none; a candidate listed twice is disclosed once, its first words kept", () => {
  const { w, id } = seen();
  const prep = w.prepared([F]);
  const long = "x".repeat(2001);
  /** @type {[unknown, string][]} */
  const malformed = [["x", "tensionsDisclosed"], [{}, "tensionsDisclosed"], [[null], "tensionsDisclosed[0]"],
                     [[{}], "tensionsDisclosed[0]"], [[{ candidate: "  " }], "tensionsDisclosed[0]"],
                     [[{ candidate: id }, ["x"]], "tensionsDisclosed[1]"],
                     [[{ candidate: id, words: 7 }], "tensionsDisclosed[0].words"],
                     [[{ candidate: id, words: 'a "q"' }], "tensionsDisclosed[0].words"],
                     [[{ candidate: id, words: "a\\b" }], "tensionsDisclosed[0].words"],
                     [[{ candidate: id, words: "a\nb" }], "tensionsDisclosed[0].words"],
                     [[{ candidate: id, words: long }], "tensionsDisclosed[0].words"]];
  for (const [list, field] of malformed) {
    const j = w.cd.tensionsJudged(prep, V("alice"), list);
    assert.equal(j.refusals.length, 1, field);
    const r0 = j.refusals[0];
    assert.deepEqual([r0?.ok, r0?.reason, r0 && "field" in r0 ? r0.field : undefined], [false, "BAD_COMPLETENESS", field]);
    assert.deepEqual(j.entries, []);
  }
  /* at the bound, an apostrophe, and blank words are legal; blank is none */
  for (const words of ["x".repeat(2000), "the owner's words", "   "])
    assert.deepEqual(w.cd.tensionsJudged(prep, V("alice"), disclose(id, words)).refusals, [], words.slice(0, 20));
  assert.equal(w.cd.tensionsJudged(prep, V("alice"), disclose(id, "   ")).byCandidate.get(id)?.words, null);
  const twice = w.cd.tensionsJudged(prep, V("alice"), [{ candidate: ` ${id} `, words: "first" }, { candidate: id, words: "second" }]);
  assert.deepEqual([twice.refusals, [...twice.byCandidate.values()]], [[], [{ candidate: id, ord: 0, words: "first" }]]);
});

test("R1 (C-120.3): a read that fails, throws, answers nothing or is truncated is TENSIONS_UNDETERMINED, naming each finding and why, alone and before any other refusal; each member is read at its pin, as the viewer; tensionsUndetermined is the same refusal for a caller's own failed read", () => {
  const failed = word("case-disclosures.why.read_failed");
  /** @type {[RecordOnRead | null | "throws", string][]} */
  const answers = [[{ ok: true, candidates: [], undetermined: true, why: failed }, failed],
                   [candidateReads().noSubject, failed],
                   [{ ok: true, candidates: [], truncated: true, bound: 200 }, word("case-disclosures.why.candidates", { bound: "200" })],
                   [{ ok: true }, failed],
                   [null, localize("case-disclosures.why.no_answer", "no answer")], ["throws", "boom"]];
  for (const [answer, why] of answers) {
    /** @type {unknown[]} */
    const calls = [];
    /** @type {ContradictionServices} */
    const stub = { unresolvedRecordOn(a) { calls.push(a); if (answer === "throws") throw new Error("boom"); return answer; } };
    const w = world({ deps: { contradiction: stub } });
    w.member("alice"); w.doc(DOC); w.finding(F, [{ target: DOC }]);
    const prep = w.prepared([F]);
    const read = w.cd.tensionsRead(prep, V("alice"));
    assert.ok(read.ok === false);
    refused(read, "TENSIONS_UNDETERMINED");
    assert.deepEqual(read.undetermined.map((u) => [u.finding, u.sha]), [[F, w.head(F)]]);
    assert.equal(read.undetermined[0]?.why, why);
    assert.deepEqual(calls[0], { finding: F, sha: w.head(F), viewer: V("alice") }, "at the pin, as the viewer");
    const j = w.cd.tensionsJudged(prep, V("alice"), [{ candidate: "c" }]);
    assert.deepEqual(j.refusals.map((r) => r.reason), ["TENSIONS_UNDETERMINED"], "alone");
  }
  const w = world({ deps: { contradiction: { unresolvedRecordOn: () => ({ ok: true, candidates: [], truncated: false }) } } });
  const u = w.cd.tensionsUndetermined([{ finding: null, why: "my own read threw" }]);
  refused(u, "TENSIONS_UNDETERMINED");
  assert.deepEqual(u.undetermined, [{ finding: null, why: "my own read threw" }]);
  assert.ok(u.detail.includes(localize("case-disclosures.index.finding_why", "{finding} ({why})", {
    finding: localize("case-disclosures.index.this_cases_findings", "this case's findings"), why: "my own read threw" })));
  w.member("alice"); w.doc(DOC); w.finding(F, [{ target: DOC }]);
  assert.deepEqual(w.cd.tensionsJudged(w.prepared([F]), V("alice"), null).refusals, [], "negative control: a whole read");
});

test("R1, R18: a leg the read could name no referent for is answered per member in `unread` and stated in the section, never read as no conflict", () => {
  const w = world({ deps: { contradiction: { unresolvedRecordOn: () => ({ ok: true, candidates: [], truncated: false,
                                                                          undetermined_legs: 2 }) } } });
  w.member("alice"); w.doc(DOC); w.finding(F, [{ target: DOC }]);
  const j = w.cd.tensionsJudged(w.prepared([F]), V("alice"), null);
  assert.deepEqual([j.refusals, j.unread], [[], [{ finding: F, legs: 2 }]]);
  const fm = fmOf(tensionFrontmatterLines([], j.unread));
  assert.deepEqual(listOf(fm.case_tensions_unread).map(entryOf).map((u) => [u.target, u.legs]), [[F, 2]]);
  const body = tensionBodyLines([], j.unread).join("\n");
  assert.ok(body.includes(tensionsUnreadStated(j.unread)));
  assert.ok(body.includes(word("case-disclosures.leg_name_passage", { legs: "2", finding: F })));
  assert.equal(tensionBodyLines([], []).join("\n").includes(tensionsUnreadStated(j.unread)), false, "negative control");
});

test("R1: the section lists each entry — the finding, both sides verbatim with source, date, doctype and capture, its state, kind and explanation, the owner's words, acknowledged_by and the instant, the one-level sentence — and each member's sentence comes from its template", () => {
  const { w, id } = seen();
  assert.equal(w.contradiction.clarify({ candidate: id, choice: "differs", coordinates: ["scope"],
    explanation: "the two pages speak of different years", viewer: V("alice"), author: V("alice") }).ok, true);
  const j = w.cd.tensionsJudged(w.prepared([F]), V("alice"), disclose(id, "we read the later page as the award"));
  assert.deepEqual(j.refusals, []);
  const t = acknowledged(j);
  const fm = fmOf(tensionFrontmatterLines(t, j.unread));
  assert.deepEqual([fm.tensions_disclosed, fm.tensions_highlighted, fm.tensions_depth_stated], [1, 0, TENSIONS_DEPTH_STATED]);
  const e = entryOf(listOf(fm.case_tensions)[0]);
  assert.deepEqual([e.candidate, e.finding, e.state, e.kind, e.unseen_other_side, e.depth, e.acknowledged_by, e.acknowledged_at,
                    e.words, e.explanation],
    [id, F, "explained_not_shown", null, false, 1, "alice", AT, "we read the later page as the award",
     "the two pages speak of different years"]);
  assert.deepEqual([e.a_kind, e.a_text, e.a_source, e.b_kind, e.b_text, e.b_source],
    ["leg", `the page of ${DOC}`, DOC, "leg", `the page of ${DOC2}`, DOC2]);
  assert.equal(e.a_capture, w.row(`SELECT capture_sha FROM content WHERE content_id=?`, CA)?.capture_sha);
  assert.ok(["a_date", "a_doctype", "b_date", "b_doctype", "b_capture"].every((k) => k in e));
  const t0 = t[0];
  assert.ok(t0 && t0.unseen_other_side === false, "seen whole");
  assert.deepEqual(listOf(fm.case_tension_sentences).map(entryOf).map((x) => [x.target, x.candidate, x.template, x.sentence]),
    [[F, id, "explained", tensionSentence(t0)]]);
  /** @param {TensionSide} x */
  const said = (x) => `'${x.text}' (${x.source})`;
  assert.equal(tensionSentence(t0), word("case-disclosures.conflict_disclosed", { tension_templates: TENSION_TEMPLATES.explained,
    what: localize("case-disclosures.document.explanation_against", "{explanation} — {a} against {b}", { explanation: "the two pages speak of different years", a: said(t0.a), b: said(t0.b) }),
    candidate: id, acknowledged_by: "alice", acknowledged_at: AT }));
  const body = tensionBodyLines(t, j.unread).join("\n");
  const notStated = localize("case-disclosures.document.not_stated", "not stated");
  /** @param {string} label @param {TensionSide} x */
  const sideLine = (label, x) => localize("case-disclosures.document.label_v1_source_v2_dated", "  - {label}: {v1} — source {v2}, dated {v3}, {v4}{v5}",
    { label, v1: x.text, v2: x.source, v3: x.date ?? notStated, v4: x.doctype ?? localize("case-disclosures.document.doctype_not_stated", "doctype not stated"),
      v5: x.capture ? localize("case-disclosures.document.capture_stated", ", capture {capture}", { capture: x.capture }) : "" });
  for (const s of [localize("case-disclosures.document.tensions_disclosed_heading", "## Tensions Disclosed"),
                   localize("case-disclosures.document.tension_entry", "- **{finding}**, conflict {candidate}: {state}{highlighted}.",
                     { finding: F, candidate: id, state: word("case-grammar.explained_not_shown"), highlighted: "" }),
                   sideLine(localize("case-disclosures.document.one_side", "one side"), t0.a), sideLine(word("case-disclosures.side"), t0.b),
                   `  ${word("case-disclosures.explanation_recorded", { explanation: "the two pages speak of different years" })}`,
                   `  - ${word("case-disclosures.owner_words", { words: "we read the later page as the award" })}`,
                   `  ${word("case-disclosures.acknowledged", { acknowledged_by: "alice", acknowledged_at: AT })}`,
                   TENSIONS_DEPTH_STATED])
    assert.ok(body.includes(s), s);
  /* none: the section still says so, with the one-level sentence */
  assert.ok(tensionBodyLines([], []).join("\n").includes(word("case-disclosures.record_held_unresolved", { value: TENSIONS_DEPTH_STATED })));
  assert.deepEqual(tensionFrontmatterLines([], []).slice(0, 2), ["tensions_disclosed: 0", "tensions_highlighted: 0"]);
});

test("R1: the four templates, by the candidate's standing — open or taken up is in tension, explained-not-shown is explained, resolved irreconcilable is held irreconcilable, and a highlighted one the last, not its state's own", () => {
  assert.deepEqual(TENSION_TEMPLATES, { in_tension: `${word("case-disclosures.tension_resolved")} `, explained: `${word("case-disclosures.explained_shown")} `,
    irreconcilable: `${word("case-disclosures.held_irreconcilable_group")} `, unseen: `${word("case-disclosures.rests_side_conflict")} ` });
  /** @param {string} text */
  const side = (text) => tensionSide({ kind: "leg", text, source: { bundle: DOC } });
  const base = { candidate: "c1", finding: F, a: side("one"), b: side("two"), acknowledged_by: "alice", acknowledged_at: AT };
  /** @type {[TemplateCase, TensionTemplate][]} */
  const cases = [[{ state: "open" }, "in_tension"], [{ state: "taken_up" }, "in_tension"],
                 [{ state: "explained_not_shown", explanation: "e" }, "explained"],
                 [{ state: "resolved", kind: "irreconcilable" }, "irreconcilable"],
                 [{ state: "explained_not_shown", unseen_other_side: true, side: side("seen") }, "unseen"],
                 [{ state: "resolved", kind: "irreconcilable", unseen_other_side: true, side: side("seen") }, "unseen"]];
  /* the entry the sentence is handed: a seen one with the members it does not read stated as an open one's; a highlighted
     one with its seen side (its kind, which a highlighted entry states none of, is the template's to ignore) */
  /** @param {TemplateCase} over @returns {TensionDisclosed} */
  const entryFor = (over) => (over.side
    ? { ...base, state: over.state, kind: null, unseen_other_side: true, side: over.side, depth: 1 }
    : { ...base, state: over.state, kind: over.kind ?? null, unseen_other_side: false, explanation: over.explanation ?? null, depth: 1 });
  for (const [over, k] of cases) {
    /* the template is chosen from the standing alone: its sight, its state and its kind, as the case states them */
    assert.equal(tensionTemplate({ unseen_other_side: over.unseen_other_side, state: over.state, kind: over.kind }), k, JSON.stringify(over));
    assert.ok(tensionSentence(entryFor(over)).startsWith(TENSION_TEMPLATES[k]), k);
  }
  /* a whole seen entry: the members the sentence does not read for an open one (kind, sight, explanation, depth) stated */
  assert.equal(tensionSentence({ ...base, state: "open", kind: null, unseen_other_side: false, explanation: null, depth: 1 }), word("case-disclosures.conflict_disclosed", { tension_templates: TENSION_TEMPLATES.in_tension,
    what: localize("case-disclosures.document.a_against_b", "{a} against {b}", { a: `'one' (${DOC})`, b: `'two' (${DOC})` }),
    candidate: "c1", acknowledged_by: "alice", acknowledged_at: AT }));
  /* tensionSide states each field the record states, null where none */
  assert.deepEqual(tensionSide(null), { kind: null, text: null, source: null, date: null, doctype: null, capture: null });
  assert.deepEqual(tensionSide({ kind: "claim", claim: "c", inquiry: "INQ-x", date: "d", doctype: "t", capture_sha: "s" }),
    { kind: "claim", text: "c", source: "INQ-x", date: "d", doctype: "t", capture: "s" });
});

test("R1, R17 (DEC-85): a tension with a side the owner may not see is named in C-120.1 by its candidate and finding only, with the words; listed, its entry carries the seen side only and the highlight, and no answer, row or sentence holds anything of the other side", () => {
  const { w, H, id } = hidden();
  assert.equal(w.contradiction.clarify({ candidate: id, choice: "differs", coordinates: ["scope"],
    explanation: "the hidden minutes say otherwise", viewer: V("bo"), author: V("bo") }).ok, true);
  const prep = w.prepared([F]);
  const j = w.cd.tensionsJudged(prep, V("alice"), null);
  const r0 = j.refusals[0];
  assert.ok(r0?.reason === "TENSION_NOT_DISCLOSED");
  refused(r0, "TENSION_NOT_DISCLOSED");
  assert.deepEqual(r0.undisclosed, [{ candidate: id, finding: F, unseen_other_side: true, says: NOT_SHOWN_WORDS }]);
  assert.match(r0.detail, new RegExp(`${id} on ${F}, ${NOT_SHOWN_WORDS}`));
  assert.equal(NOT_SHOWN_WORDS, word("case-disclosures.conflict_record_shown"));
  const ok = w.cd.tensionsJudged(prep, V("alice"), disclose(id, "we rest on the page we hold"));
  assert.deepEqual(ok.refusals, []);
  const [e] = ok.entries;
  assert.ok(e && e.unseen_other_side === true, "its seen side only");
  assert.deepEqual(Object.keys(e).sort(), ["candidate", "depth", "finding", "kind", "side", "state", "unseen_other_side"]);
  assert.deepEqual([e.unseen_other_side, e.side.text, e.side.source], [true, `the page of ${DOC}`, DOC]);
  const t = acknowledged(ok);
  const fmLines = tensionFrontmatterLines(t, ok.unread), bodyLines = tensionBodyLines(t, ok.unread);
  const fm = fmOf(fmLines);
  const row = entryOf(listOf(fm.case_tensions)[0]);
  assert.deepEqual([row.highlight, fm.tensions_highlighted, entryOf(listOf(fm.case_tension_sentences)[0]).template],
    [HIGHLIGHT_SENTENCE, 1, "unseen"]);
  for (const k of Object.keys(row)) assert.ok(!/^(a|b)_|^explanation$/.test(k), `no field ${k}`);
  assert.ok(bodyLines.join("\n").includes(`  - ${HIGHLIGHT_SENTENCE}`));
  assert.ok(bodyLines.join("\n").includes(`${localize("case-disclosures.document.highlighted", " — HIGHLIGHTED")}.`));
  assert.equal(HIGHLIGHT_SENTENCE, word("case-disclosures.finding_rests_side"));
  const t0 = t[0];
  assert.ok(t0, "an entry");
  for (const said of [JSON.stringify(j.refusals), JSON.stringify(ok.entries), fmLines.join("\n"), bodyLines.join("\n"),
                      tensionSentence(t0)])
    for (const leak of [CH, sha("the hidden capture"), "hidden minutes", "page 4", H, "Hidden", "member:bo", "say otherwise"])
      assert.equal(said.includes(leak), false, `names ${leak}`);
  /* negative control: bo, who sees both, is answered both sides */
  const bo = w.cd.tensionsRead(prep, V("bo"));
  assert.ok(bo.ok === true, JSON.stringify(bo).slice(0, 300));
  assert.equal(bo.entries.some((x) => x.unseen_other_side === false && JSON.stringify(x).includes("hidden minutes")), true);
});

test("R17 (DEC-85): sight at the act governs — a reveal to the hidden party (contradiction R52) never widens what the publisher's read holds", () => {
  const { w, P, H, id } = hidden();
  assert.equal(w.contradiction.optIn({ candidate: id, project: P, viewer: V("alice"), author: "alice" }).ok, true);
  const rev = w.contradiction.optIn({ candidate: id, project: H, viewer: V("bo"), author: "bo" });
  assert.ok("revealed" in rev, JSON.stringify(rev).slice(0, 300));
  assert.equal(rev.revealed, true, JSON.stringify(rev).slice(0, 300));
  const j = w.cd.tensionsJudged(w.prepared([F]), V("alice"), disclose(id));
  assert.deepEqual([j.refusals, j.entries[0]?.unseen_other_side], [[], true]);
  const text = [JSON.stringify(j.entries), ...tensionFrontmatterLines(acknowledged(j), []), ...tensionBodyLines(acknowledged(j), [])].join("\n");
  for (const leak of [CH, "hidden minutes", H, "Hidden"]) assert.equal(text.includes(leak), false, `names ${leak}`);
});
