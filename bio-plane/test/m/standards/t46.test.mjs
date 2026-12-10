/* standards: T46's refusal words by key (R55; T46-10, N913; DEC-194). The rows C-112.63 and C-112.64 take their
   translations from `words.json`'s `refusal.<CODE>`, read by key (`./words.mjs`; a key the list lacks fails the test);
   codes, numbers, `where`s and behaviour are unmoved, and every other row keeps its own translation. N1132: read through `setup-words`, never from a copy of `words.json`. Driven at the
   module's interface over the test profile (`test-port-ellery`: `MCBC <n>` is a budget commitment). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, REASON } from "./fixture.mjs";
import { WORD, HAS } from "./words.mjs";
import { STANDARDS_CHECKS, REFUSAL_WORDS } from "../../../src/standards/index.mjs";
/** @import { World } from "./fixture.mjs" */

const PAGE0 = { kind: "pdf-page", page: 0 };
/** A refusal's content ids, where it names them. @param {object} r @returns {unknown} */
const contentIdsOf = (r) => ("content_ids" in r ? r.content_ids : undefined);
/** A refusal's passages of the group's own sending, where it names them. @param {object} r @returns {unknown} */
const ownSendingOf = (r) => ("own_sending" in r ? r.own_sending : undefined);
/** A refusal's passages heard, where it names them. @param {object} r @returns {unknown} */
const asHeardOf = (r) => ("as_heard" in r ? r.as_heard : undefined);
/** A refusal's translation, where it carries one. @param {object} r @returns {unknown} */
const translationOf = (r) => ("translation" in r ? r.translation : undefined);
const LAYER = [{ step: "layer", tier: 1, container: "pdf", cap: null, measured_by: null, calibration: null }];
/** @type {("COMMITMENT_AS_HEARD" | "COMMITMENT_OWN_LETTER")[]} */
const RE_WORDED = ["COMMITMENT_AS_HEARD", "COMMITMENT_OWN_LETTER"];
/** The commitment these tests declare, before a test's own fields. @type {{readonly [field: string]: unknown}} */
const COMMITMENT = { cite: "MCBC 2024-7", kind: "commitment", issuer: "Marlow County Commission" };
/** @template D @param {World<D>} w @param {{readonly [field: string]: unknown}} [extra] @returns {D} */
const commitment = (w, extra = {}) => w.declare({ ...COMMITMENT, ...extra });

/* A member's firsthand observation (provenance R28, `testify`), and a passage of it minted as content. */
/** @param {World<unknown> & {readonly prov: {readonly testify: (args: {words: string, observedAt: string, author: string}) => {readonly ok: unknown, readonly capture_sha: string, readonly bundle_id: string}},
 *   readonly content: {readonly mint: (args: {bundleId: string, captureSha: string, extent: {kind: string, page: number}, mintedBy: string}) => {readonly ok: unknown, readonly content_id: string}}}} w */
function heard(w) {
  const t = w.prov.testify({ words: "The chair said the commission will publish the audit by June.", observedAt: "2026-09-01", author: V("bob") });
  assert.equal(t.ok, true, JSON.stringify(t).slice(0, 300));
  w.ex.readings[t.capture_sha] = { chain: LAYER, pageCount: 1 };
  const m = w.content.mint({ bundleId: t.bundle_id, captureSha: t.capture_sha, extent: PAGE0, mintedBy: V("bob") });
  assert.equal(m.ok, true, JSON.stringify(m).slice(0, 300));
  return { contentId: m.content_id, capSha: t.capture_sha };
}

test("R55 C-112.63 COMMITMENT_AS_HEARD and C-112.64 COMMITMENT_OWN_LETTER translate as words.json's refusal.<CODE>, verbatim, read by key (REFUSAL_WORDS holds exactly those keys, each the list's word); codes, numbers and wheres unmoved", () => {
  assert.deepEqual(Object.keys(REFUSAL_WORDS).sort(), RE_WORDED.map((c) => `refusal.${c}`).sort(), "only the codes the list holds");
  for (const [key, en] of Object.entries(REFUSAL_WORDS)) assert.equal(en, WORD(key), `${key} is the list's word`);
  for (const code of RE_WORDED) {
    assert.equal(STANDARDS_CHECKS[code].translation, WORD(`refusal.${code}`), code);
    assert.equal(STANDARDS_CHECKS[code].translation, REFUSAL_WORDS[`refusal.${code}`], `${code} reads the word by its key`);
  }
  assert.deepEqual(RE_WORDED.map((c) => [STANDARDS_CHECKS[c].check, STANDARDS_CHECKS[c].where]), [
    ["C-112.63", "src/standards/index.mjs #commitmentRefusal > is-commitment-confirmed"],
    ["C-112.64", "src/standards/index.mjs #commitmentRefusal > is-commitment-not-own-letter"]]);
  assert.ok(Object.isFrozen(REFUSAL_WORDS));
});

test("R55 the control: every other row of the module keeps its own translation (the rest of the refusals' words are the generic fold's, N1116), none of them the two words", () => {
  const others = Object.entries(STANDARDS_CHECKS).filter(([c]) => !RE_WORDED.some((r) => r === c));
  assert.ok(others.length > 50, "the family's other rows");
  for (const [code, row] of others) {
    assert.ok(row.translation !== undefined, code);
    assert.ok(!Object.values(REFUSAL_WORDS).includes(row.translation), code);
    assert.match(row.translation, /\S/, code);
  }
  assert.throws(() => WORD("refusal.NO_SUCH_STANDARD_ROW_NOBODY_REGISTERED"), /UNKNOWN_WORD/);
});

test("R55 R52 R53 the refusals answered at the interface carry the list's words: a commitment resting on a member's account is refused COMMITMENT_AS_HEARD, one resting on the group's own letter COMMITMENT_OWN_LETTER, each with its check and the word, nothing written; the body's letter lands (behaviour unmoved)", () => {
  const w = seeded();
  const a = heard(w);
  const ours = w.passage("our-confirming-letter"), theirs = w.passage("commission-reply");
  w.s.registerOwnSendingCheck("actions", (/** @type {{captureSha: string}} */ { captureSha }) => captureSha === ours.capSha);
  const before = w.snapshot();
  const asHeard = commitment(w, { text: [a.contentId] });
  if (asHeard.ok) assert.fail(JSON.stringify(asHeard).slice(0, 300));
  assert.deepEqual([asHeard.ok, asHeard.reason, asHeard.code, asHeard.check, asHeard.translation, contentIdsOf(asHeard)],
                   [false, "COMMITMENT_AS_HEARD", "COMMITMENT_AS_HEARD", "C-112.63", WORD("refusal.COMMITMENT_AS_HEARD"), [a.contentId]]);
  const own = commitment(w, { text: [a.contentId, ours.contentId] });
  if (own.ok) assert.fail(JSON.stringify(own).slice(0, 300));
  assert.deepEqual([own.ok, own.reason, own.code, own.check, own.translation, ownSendingOf(own), asHeardOf(own)],
                   [false, "COMMITMENT_OWN_LETTER", "COMMITMENT_OWN_LETTER", "C-112.64", WORD("refusal.COMMITMENT_OWN_LETTER"),
                    [ours.contentId], [a.contentId]]);
  /* R10 answers the same words on an adoption */
  const proposed = w.s.standardPropose({ cite: "MCBC 2024-7", kind: "commitment", issuer: "Marlow County Commission", text: [a.contentId],
                                         why: "Said at the meeting.", proposer: V("carol") });
  if (!proposed.ok) assert.fail(JSON.stringify(proposed).slice(0, 300));
  const p = proposed.proposal;
  const snap = w.snapshot();
  assert.equal(translationOf(w.s.standardAdopt({ proposal: p.id, author: V("bob"), reason: REASON })), WORD("refusal.COMMITMENT_AS_HEARD"));
  assert.deepEqual(w.snapshot(), snap, "nothing written");
  assert.deepEqual(before.standards, snap.standards, "no standard written by a refusal");
  /* the controls: the body's reply lands, as before */
  assert.equal(commitment(w, { text: [a.contentId, ours.contentId, theirs.contentId] }).ok, true);
  assert.equal(w.s.standardAdopt({ proposal: p.id, author: V("bob"), reason: REASON, text: [theirs.contentId] }).ok, true);
});
