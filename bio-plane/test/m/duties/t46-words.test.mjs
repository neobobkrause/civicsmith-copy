/* duties, T46 (T46-11; R32; DEC-194, N913): the rows C-133.41 RESPONSE_KIND_UNKNOWN, C-133.42 RESPONSE_EXTENT_NOT_IN
   and C-133.44 DUTY_SOURCE_NOT_HELD take their translations from `words.json`'s `refusal.<CODE>`, read by key, never a
   copy; C-133.43 PROMISE_DATE_UNREAD keeps its present translation; every other row keeps its own; codes, numbers,
   `where`s and behaviour unmoved. At the interface: the rows as exported, and each refusal as the acts answer it, each
   beside its control, the same act landing without the refusing condition; over the real modules. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { world, E, BOB, MACHINE } from "./fixture.mjs";
import { DUTIES_CHECKS, DUTIES_WORDS } from "../../../src/duties/index.mjs";
import { canonicalJson, sha256HexSync } from "../../../src/record-grammar/index.mjs";
/** @import { FieldsIn, FieldsOut, AdoptAnswer, ProposeAnswer, Proposed, ExtentRefusal, ProposalRead, GivenRecord } from "../../../src/duties/index.mjs" */
/** @import { CheckRow } from "../../../src/duties/checks.mjs" */

const WORDS = /** @type {{ words: { key: string, en: string }[] }} the words file, decoded */ (JSON.parse(await readFile(new URL("../../../../docs/development/ux-substrate/screens/words.json",
  import.meta.url), "utf8"))).words;
/** What an answer says at `ok`, where it says it. @param {object} r @returns {unknown} */
const okOf = (r) => ("ok" in r ? r.ok : undefined);
/** The row a refusal's code has, where it has one. @param {string} code @returns {CheckRow | undefined} */
const checkRow = (code) => Object.entries(DUTIES_CHECKS).find(([k]) => k === code)?.[1];
/** The words DUTIES_WORDS holds under `key`, where it holds them. @param {string} key @returns {string | undefined} */
const wordOf = (key) => Object.entries(DUTIES_WORDS).find(([k]) => k === key)?.[1];
/** An answer, not none, or the test fails. @template T @param {T | null} r @returns {T} */
const answered = (r) => { if (r === null) assert.fail("an answer, not none"); return r; };
/** The proposal stored, or the test fails. @param {ProposeAnswer | ExtentRefusal | ProposalRead} r @returns {Proposed} */
const proposed = (r) => { if (!("label" in r)) assert.fail(`proposed: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** `fields` with `words` laid on top, as a spread lays them. @param {FieldsOut} fields @param {FieldsIn} words @returns {FieldsOut} */
const plus = (fields, words) => { for (const [k, v] of Object.entries(words)) fields[k] = v; return fields; };
/** The one count a query answers, or the test fails. @param {{ readonly [column: string]: string | number | bigint | null }[]} rows @returns {number} */
const nOf = (rows) => { const [r] = rows; if (typeof r?.n !== "number") assert.fail("a count"); return r.n; };
/** @param {string} key */
const en = (key) => {
  const w = WORDS.find((x) => x.key === key);
  assert.ok(w, `words.json holds ${key}`);
  return w.en;
};

/* The three rows R32 re-words, with their numbers and `where`s, which it does not move. */
/** @param {string} fn @param {string} region */
const AT = (fn, region) => `src/duties/index.mjs ${fn} > ${region}`;
/** @type {{ [code: string]: [string, string] }} */
const TAKEN = {
  RESPONSE_KIND_UNKNOWN: ["C-133.41", AT("proposeFromResponse", "is-duty-response-kind")],
  RESPONSE_EXTENT_NOT_IN: ["C-133.42", AT("proposeFromResponse", "is-duty-response-extent")],
  DUTY_SOURCE_NOT_HELD: ["C-133.44", AT("adopt", "is-duty-source-held")],
};
/* C-133.43 keeps its present translation in T46 (R32): R30 refuses the promise and writes nothing. */
/* Every other row of the family (39, C-133.1–.40 less the retired .13 and .28, and .43), as T45 left them: their
   canonical JSON's sha256, so no check, where or translation of theirs moves. */
const KEPT = { count: 39, sha256: "1f926059403fddc6de7ac38952fd7a6687955b73a85ff24cf75047c652a8a7d6" };

test("R32 C-133.41, .42 and .44 read words.json's refusal.<CODE> by key from DUTIES_WORDS, never a copy; codes, numbers and wheres unmoved; T45's words answered no longer", () => {
  assert.ok(Object.isFrozen(DUTIES_WORDS));
  assert.deepEqual(Object.keys(DUTIES_WORDS).sort(), Object.keys(TAKEN).map((c) => `refusal.${c}`).sort(),
    "the table holds exactly the three rows' keys");
  for (const [key, text] of Object.entries(DUTIES_WORDS)) assert.equal(text, en(key), `${key} verbatim`);
  for (const [code, [check, where]] of Object.entries(TAKEN)) {
    const row = checkRow(code);
    if (!row) assert.fail(`${code} has a row`);
    assert.deepEqual([row.check, row.where], [check, where], code);
    assert.deepEqual(Object.keys(row).sort(), ["check", "translation", "where"], code);
    assert.equal(row.translation, wordOf(`refusal.${code}`), `${code} reads refusal.${code}`);
    assert.equal(row.translation, en(`refusal.${code}`), code);
  }
});

test("R32 C-133.43 PROMISE_DATE_UNREAD keeps its present translation, not words.json's (which says the promise is kept with no due date, while R30 refuses it); every other row keeps its own", () => {
  const row = DUTIES_CHECKS.PROMISE_DATE_UNREAD;
  assert.deepEqual([row.check, row.where], ["C-133.43", AT("proposeFromResponse", "is-duty-promise-date")]);
  assert.ok(!("refusal.PROMISE_DATE_UNREAD" in DUTIES_WORDS), "not taken in T46");
  assert.notEqual(row.translation, en("refusal.PROMISE_DATE_UNREAD"), "words.json's sentence and R30 do not yet agree");
  assert.match(row.translation, /Nothing was written\.$/);
  const kept = Object.fromEntries(Object.entries(DUTIES_CHECKS).filter(([c]) => !(c in TAKEN)));
  assert.deepEqual([Object.keys(kept).length, sha256HexSync(canonicalJson(kept))], [KEPT.count, KEPT.sha256],
    "no other row's check, where or translation moved");
  for (const [code, r] of Object.entries(kept)) assert.ok(!Object.values(DUTIES_WORDS).includes(r.translation), code);
});

/* A reply, an unrelated report and a commitment held as a standard, over the real modules (R30's world). */
function responseWorld() {
  const w = world();
  /** @param {string} name @param {string} text */
  const words = (name, text) => {
    const p = w.passage(name, { text });
    /** @type {GivenRecord} */
    const cite = { captureSha: p.capSha, extent: { kind: "pdf-page", page: 0 } };
    return { ...p, cite };
  };
  const reply = words("reply", "We will publish the audit response by June 30, 2026.");
  const vague = words("vague-reply", "We will publish it by spring.");
  const report = words("report", "Recommendation R1: the Town Clerk shall respond within the period the law sets.");
  const commitment = w.sw.declare({ cite: "Clerk's letter of 3 March 2026", kind: "commitment", issuer: "Town Clerk", text: [reply.contentId] });
  assert.equal(commitment.ok, true, JSON.stringify(commitment).slice(0, 300));
  /** @param {FieldsIn} [over] */
  const propose = (over = {}) => answered(w.duties.proposeFromResponse(plus(plus({}, { kind: "promise", arisingIn: reply.capSha, quote: reply.cite, obligor: E.clerk,
    performance: "publish the audit response", standard: commitment.id, by: MACHINE }), over)));
  return { w, reply, vague, report, propose };
}
/** @param {{ sqlRows(q: string, ...a: (string | number | null)[]): { readonly [column: string]: string | number | bigint | null }[] }} w */
const written = (w) => ["duties", "duty_proposals", "duty_versions"].map((t) => nOf(w.sqlRows(`SELECT COUNT(*) AS n FROM ${t}`))).join();
/** @param {object} r @param {string} code */
const answers = (r, code) => {
  assert.equal(okOf(r), false, `${code}: ${JSON.stringify(r).slice(0, 300)}`);
  const row = checkRow(code);
  assert.deepEqual(["reason" in r ? r.reason : undefined, "code" in r ? r.code : undefined, "check" in r ? r.check : undefined, "translation" in r ? r.translation : undefined],
    [code, code, row?.check, row?.translation], code);
};

test("R32 each re-worded refusal is answered by the acts with words.json's sentence, behaviour unmoved: refused, nothing written, beside its control", () => {
  const { w, reply, vague, report, propose } = responseWorld();
  const before = written(w);
  /* C-133.41: the kind */
  const kind = propose({ kind: "rumour" });
  answers(kind, "RESPONSE_KIND_UNKNOWN");
  assert.equal("translation" in kind ? kind.translation : undefined, en("refusal.RESPONSE_KIND_UNKNOWN"));
  assert.deepEqual("kinds" in kind ? kind.kinds : undefined, ["promise", "required_response"]);
  /* C-133.42: a quote of another capture */
  const ext = propose({ quote: report.cite });
  answers(ext, "RESPONSE_EXTENT_NOT_IN");
  assert.equal("translation" in ext ? ext.translation : undefined, en("refusal.RESPONSE_EXTENT_NOT_IN"));
  assert.deepEqual(["quote" in ext ? ext.quote : undefined, "arising_in" in ext ? ext.arising_in : undefined], [report.capSha.slice(0, 80), reply.capSha]);
  /* C-133.43: unchanged */
  const date = propose({ arisingIn: vague.capSha, quote: vague.cite });
  answers(date, "PROMISE_DATE_UNREAD");
  assert.equal("translation" in date ? date.translation : undefined, DUTIES_CHECKS.PROMISE_DATE_UNREAD.translation);
  assert.equal(written(w), before, "nothing written");
  /* the control: the same act without the refusing condition lands */
  const ok = propose();
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 300));
  /* C-133.44: adoption of a promise on a commitment still proposed as a standard, and its control once adopted */
  const sp = w.standards.standardPropose({ cite: "Clerk's spoken promise", kind: "commitment", issuer: "Town Clerk", text: [reply.contentId],
    why: "the clerk's reply states it", proposer: MACHINE, viewer: MACHINE });
  assert.equal(sp.ok, true, JSON.stringify(sp).slice(0, 300));
  const p = propose({ standard: undefined, standardProposal: sp.proposal.id });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  const mid = written(w);
  const held = w.duties.adopt({ proposalId: proposed(p).proposal_id, clause: "the reply", by: BOB });
  answers(held, "DUTY_SOURCE_NOT_HELD");
  assert.equal("translation" in held ? held.translation : undefined, en("refusal.DUTY_SOURCE_NOT_HELD"));
  assert.equal("standard_proposal" in held ? held.standard_proposal : undefined, sp.proposal.id);
  answers(w.declare({ source: { kind: "standard", standard_proposal: sp.proposal.id }, time: { basis: "commitment" } }), "DUTY_SOURCE_NOT_HELD");
  assert.equal(written(w), mid, "nothing written");
  assert.equal(w.standards.standardAdopt({ proposal: sp.proposal.id, reason: "the written reply confirms it", period: { from: "2026-03-03", to: null },
    author: BOB, viewer: BOB }).ok, true);
  assert.equal(okOf(w.duties.adopt({ proposalId: proposed(p).proposal_id, clause: "the reply", by: BOB })), true, "the control: adopted once the commitment is");
  /* no answer carries T45's words */
});
