/* actions' T17 entry at its interface: DEC-13's request for comment (N396, K573): R1's refusal and R51's audit over
   action-grammar's rule (its R6, was R44 here). Converted from `test/action-loop.test.mjs` section 8, and its non-response arm of
   section 5, over the same shapes: the write through promotion, the audit through `audit`, the read through
   `actionRead`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, actionMd, CP, NOW_MS } from "./fixture.mjs";
import * as grammar from "../../../src/action-grammar/index.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { Finding } from "../../../src/record-grammar/frontmatter.mjs" */

/** A finding of this module's step refusal (R1), as promote relays it: the check, and the sentence that says why.
 *  @typedef {{check: string, detail: string}} StepFinding */
/** @param {unknown} v @returns {v is StepFinding[]} */
const isFindings = (v) => Array.isArray(v);
/** The findings this module's step refusal carries, as promote relays them; an answer with none fails the test here.
 *  @param {PromoteAnswer} r @returns {StepFinding[]} */
const findingsOf = (r) => {
  const f = "findings" in r ? r.findings : undefined;
  return isFindings(f) ? f : assert.fail(`no findings: ${JSON.stringify(r)}`);
};
/** A list's first item; an empty list fails the test here. @template T @param {T[]} list @returns {T} */
const first = (list) => list[0] ?? assert.fail("the list is empty");

const M = V("alice");
const INQ = "INQ-2026-0001-transfer";
const INFO = "INFO-2026-0001-memo";
const RFC = "ACTN-2026-0001-rfc";
/* The response window: dated after the fixture's instance clock (2026-09-28), so no past-due finding enters. */
const WINDOW = ["clock:", '  - text: "Response due"', '    description: "The window the group gave for a reply."',
  "    date: 2026-10-15", '    basis: "The group\'s own decision"', "    status: pending"];
/** @param {string} target @param {string} kind @returns {string[]} */
const leg = (target, kind) => [`  - target: ${target}`, `    kind: ${kind}`];
/** @param {string} id @param {{legs?: string[][], clock?: string[]}} [options] @returns {string} */
const rfcMd = (id, { legs = [], clock = WINDOW } = {}) =>
  actionMd(id, [...CP, "action_kind: request_for_comment", ...(legs.length ? ["action_basis:", ...legs.flat()] : []), ...clock]);

/* An inquiry and a document the legs can name, held as the record's own history (a replay: their shapes are their
   modules', not this one's). */
function ground() {
  const w = world();
  const inq = ["---", `id: ${INQ}`, "object_type: inquiry", `title: ${INQ}`, "current_state: concluded",
    'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "A finding.", ""].join("\n");
  assert.equal(w.promote(INQ, inq, { extra: { replay: true } }).ok, true);
  w.doc(INFO);
  return w;
}
/** The audit's findings over `text` as a bundle image (R51).
 *  @param {{a: {audit: (image: {files: Map<string, string>}) => Finding[]}}} w @param {string} text @returns {Finding[]} */
const audit = (w, text) => w.a.audit({ files: new Map([["bundle.md", text]]) });
/** @param {Finding[]} f @returns {Finding[]} */
const errors = (f) => f.filter((x) => x.severity === "error");

test("R1 R51 a request for comment naming no inquiry is refused at the write and reported by the audit, by name", () => {
  const w = ground();
  const vague = rfcMd(RFC);
  const f = errors(audit(w, vague));
  assert.equal(f.length, 1, JSON.stringify(f));
  assert.equal(first(f).check, "C-2.10");
  assert.match(first(f).message, /must name the specific questions/);
  assert.match(first(f).message, /nothing to answer/, "it says why: without specifics there is nothing to answer");
  const r = w.promote(RFC, vague);
  assert.deepEqual([r.ok, r.reason], [false, "ACTION_BASIS_REFUSED"]);
  assert.deepEqual(findingsOf(r).map((x) => [x.check, /must name the specific questions/.test(x.detail)]), [["C-2.10", true]]);
  assert.equal(w.record.head(RFC), null, "nothing was written");
});

test("R1 R51 only an advances leg onto an inquiry is a disclosed inquiry: a rests_on leg, or an advances leg onto a document, is not", () => {
  const w = ground();
  for (const legs of [[leg(INQ, "rests_on")], [leg(INFO, "advances")], [leg(INFO, "rests_on"), leg(INQ, "rests_on")]]) {
    const text = rfcMd(RFC, { legs });
    assert.ok(errors(audit(w, text)).some((x) => /must name the specific questions/.test(x.message)), JSON.stringify(legs));
    assert.equal(w.promote(RFC, text).reason, "ACTION_BASIS_REFUSED", JSON.stringify(legs));
  }
  /* a finding the request is built on may sit beside the disclosed inquiry. */
  const both = rfcMd(RFC, { legs: [leg(INFO, "rests_on"), leg(INQ, "advances")] });
  assert.deepEqual(errors(audit(w, both)), []);
  assert.equal(w.promote(RFC, both).ok, true);
});

test("R1 R29 a request for comment naming the inquiry it put, with its window, is accepted: the disclosed question is a row", () => {
  const w = ground();
  const named = rfcMd(RFC, { legs: [[...leg(INQ, "advances"), '    note: "put to the office as a specific claim"']] });
  assert.deepEqual(audit(w, named), [], "the audit finds nothing");
  const p = w.promote(RFC, named);
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  const a = w.a.actionRead({ id: RFC, viewer: M });
  assert.ok(a.ok === true, JSON.stringify(a).slice(0, 300));
  assert.deepEqual(a.legs.map((l) => [l.target, l.kind, l.target_type]), [[INQ, "advances", "inquiry"]],
    "'we contacted them' and 'we put this claim to them' are different rows");
  assert.equal(a.kind, "request_for_comment");
  assert.equal(a.clock_next, "2026-10-15");
  /* a revision that drops the disclosed inquiry is refused as a creation would be. */
  const dropped = w.text(RFC).replace(/action_basis:\n  - target: INQ-2026-0001-transfer\n    kind: advances\n    note: "[^"]*"\n/, "");
  assert.notEqual(dropped, w.text(RFC));
  assert.equal(w.promote(RFC, dropped).reason, "ACTION_BASIS_REFUSED");
  const kept = w.a.actionRead({ id: RFC, viewer: M });
  assert.ok(kept.ok === true, JSON.stringify(kept).slice(0, 300));
  assert.equal(kept.legs.length, 1, "the held version stands");
});

test("R1 R51 a request for comment stating no response window is refused at the write and reported by the audit", () => {
  const w = ground();
  const noWindow = rfcMd(RFC, { legs: [leg(INQ, "advances")], clock: [] });
  const f = errors(audit(w, noWindow));
  assert.equal(f.length, 1, JSON.stringify(f));
  assert.equal(first(f).check, "C-2.10");
  assert.match(first(f).message, /states the response window it gave/);
  const r = w.promote(RFC, noWindow);
  assert.deepEqual([r.reason, findingsOf(r).length], ["ACTION_BASIS_REFUSED", 1]);
  assert.match(first(findingsOf(r)).detail, /response window/);
  /* both missing: each part is named. */
  const neither = w.promote(RFC, rfcMd(RFC, { clock: [] }));
  assert.equal(neither.reason, "ACTION_BASIS_REFUSED");
  assert.deepEqual(findingsOf(neither).map((x) => /must name the specific questions/.test(x.detail) ? "inquiry" : /response window/.test(x.detail) ? "window" : "?"),
    ["inquiry", "window"]);
});

test("R1 R51 the window's length is the group's: no range is refused at the write or reported by the audit", () => {
  const w = ground();
  /** @param {string} date @param {number} i */
  const at = (date, i) => {
    const id = `ACTN-2026-00${10 + i}-rfc`;
    const text = rfcMd(id, { legs: [leg(INQ, "advances")], clock: ["clock:", '  - text: "Response due"',
      '    description: "A window chosen by the group."', `    date: ${date}`, '    basis: "The group\'s own decision"',
      "    status: pending"] });
    return { audit: errors(audit(w, text)), write: w.promote(id, text).ok };
  };
  /* a day after the instance clock, the precedent's own bounds, and far outside them: all land, none reported. */
  for (const [i, date] of ["2026-09-29", "2026-10-05", "2026-10-28", "2026-12-01", "2027-09-28"].entries())
    assert.deepEqual(at(date, i), { audit: [], write: true }, date);
  assert.equal(Date.parse("2026-09-28T12:00:00Z"), NOW_MS, "the fixture's clock the dates above are read against");
});

test("R10 R1 another kind is not asked: a records request naming no inquiry and no window lands", () => {
  const w = ground();
  const rr = actionMd("ACTN-2026-0002-rr", [...CP, "action_kind: records_request"]);
  assert.deepEqual(errors(audit(w, rr)), []);
  assert.equal(w.promote("ACTN-2026-0002-rr", rr).ok, true);
  assert.ok(w.a.kinds().includes("request_for_comment"), "the product offers the kind on every instance");
  assert.ok(grammar.actionKinds(null).includes("request_for_comment"));
});

test("R15 R34 a non-response to a request for comment is recorded with its date, as a named member's account", () => {
  const w = ground();
  assert.equal(w.promote(RFC, rfcMd(RFC, { legs: [leg(INQ, "advances")] })).ok, true);
  const sent = w.a.actionCorrespond({ target: RFC, direction: "sent", at: "2026-09-28", account: "the request went to the office",
                                      viewer: M, author: M });
  assert.equal(sent.ok, true);
  const s = w.doc("INFO-2026-0002-letter");
  const bytes = w.a.actionCorrespond({ target: RFC, direction: "no_response", at: "2026-10-15", artifactSha: s, viewer: M, author: M });
  assert.ok("reason" in bytes, JSON.stringify(bytes));
  assert.equal(bytes.reason, "NO_RESPONSE_HAS_NO_BYTES", "nothing arrived, so there is nothing to hash");
  const none = w.a.actionCorrespond({ target: RFC, direction: "no_response", at: "2026-10-15", party: "Town Clerk",
    account: "The window closed with no response to the request.", viewer: M, author: M });
  assert.ok(none.ok === true && "held_as" in none, JSON.stringify(none));
  assert.deepEqual([none.ok, none.direction, none.at, none.held_as, none.author], [true, "no_response", "2026-10-15", "testimony", M]);
  const read = w.a.actionRead({ id: RFC, viewer: M });
  assert.ok(read.ok === true, JSON.stringify(read).slice(0, 300));
  const ledger = read.correspondence;
  assert.deepEqual(ledger.map((e) => [e.ord, e.direction, e.at, e.author]),
    [[0, "sent", "2026-09-28", M], [1, "no_response", "2026-10-15", M]]);
});
