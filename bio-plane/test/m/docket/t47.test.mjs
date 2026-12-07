/* docket at T47 (T47-28; N952, N992; DEC-199): `withdrawalOf` names `entry`, the public entry's id `public-read` R20's
   link reads (R12); C-129.29 DOCKET_OUTCOME_UNREADABLE takes its translation from `words.json`'s
   `refusal.DOCKET_OUTCOME_UNREADABLE`, read by key, and every arm R1 refuses with it answers that sentence (R29). At the
   module's interface: the rows as exported, and each refusal as the acts answer it, beside its control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seeded, file, prepare, post, filed, refused, V, CASE, OUTCOME } from "./fixture.mjs";
import { DOCKET_CHECKS, DOCKET_WORDS } from "../../../src/docket/index.mjs";
/** @import { DocketPublic, FileAnswer, MarksAnswer, Posted, PrepareAnswer, PressureAnswer } from "../../../src/docket/index.mjs" */
/** @import { Seeded } from "./fixture.mjs" */

/** @param {unknown} v @returns {v is readonly unknown[]} */
function isList(v) { return Array.isArray(v); }
/** A value's fields when it is an object; anything else has none. @param {unknown} v @returns {{readonly [field: string]: unknown}} */
const fieldsOf = (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? { ...v } : {});
/** words.json's rows, each as its fields. @param {unknown} doc @returns {{readonly [field: string]: unknown}[]} */
function wordRows(doc) {
  const words = fieldsOf(doc).words;
  if (!isList(words)) assert.fail("words.json holds a list of words");
  const list = words;
  return list.map(fieldsOf);
}

const A = V("alice");
const WORDS = wordRows(JSON.parse(await readFile(new URL("../../../../docs/development/ux-substrate/screens/words.json",
  import.meta.url), "utf8")));
/** words.json's English for a key. @param {string} key @returns {unknown} */
const en = (key) => {
  const w = WORDS.find((x) => x.key === key);
  assert.ok(w, `words.json holds ${key}`);
  return w.en;
};
const KEY = "refusal.DOCKET_OUTCOME_UNREADABLE";
const PKEY = "refusal.DOCKET_PRESSURE_REFUSED";
/* T45's words for the row, answered no longer. */
const T45 = "An outcome entry says what the outcome was (a cure, or a harm addressed) and the date it happened, no later "
  + "than today; an entry of any other kind says neither. Nothing was written.";

/** A refusal of C-129.29 that writes nothing, then its control accepted.
 *  @param {Seeded} w @param {() => FileAnswer | PrepareAnswer} bad @param {() => FileAnswer | PrepareAnswer} good @returns {void} */
function refusedThenAccepted(w, bad, good) {
  const before = w.snapshot();
  const r = refused(bad());
  assert.deepEqual([r.ok, r.reason, r.code, r.check], [false, "DOCKET_OUTCOME_UNREADABLE", "DOCKET_OUTCOME_UNREADABLE", "C-129.29"],
                   JSON.stringify(r).slice(0, 300));
  assert.equal(r.translation, en(KEY), "the refusal answers words.json's sentence");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  const ok = good();
  assert.equal(ok.ok, true, `control: ${JSON.stringify(ok).slice(0, 300)}`);
}

test("R29 C-129.29 DOCKET_OUTCOME_UNREADABLE reads words.json's refusal.DOCKET_OUTCOME_UNREADABLE by key from DOCKET_WORDS, never a copy; code, number and where unmoved; T45's words answered no longer", () => {
  assert.ok(Object.isFrozen(DOCKET_WORDS));
  assert.deepEqual(Object.keys(DOCKET_WORDS).sort(), [KEY, PKEY].sort(), "the two rows R29 takes (K3110: C-129.13 too)");
  for (const [k, v] of Object.entries(DOCKET_WORDS)) assert.equal(v, en(k), `${k} verbatim`);
  const row = DOCKET_CHECKS.DOCKET_OUTCOME_UNREADABLE;
  assert.deepEqual(row, { check: "C-129.29", where: "src/docket/index.mjs #formRefusal > is-docket-form", translation: en(KEY) });
  assert.notEqual(row.translation, T45);
  /* every other row keeps its own: none translates by these sentences */
  for (const [code, r] of Object.entries(DOCKET_CHECKS))
    if (!["DOCKET_OUTCOME_UNREADABLE", "DOCKET_PRESSURE_REFUSED"].includes(code))
      assert.ok(![en(KEY), en(PKEY)].includes(r.translation), code);
});

test("R29 each of R1's four outcome refusals (missing, an unknown kind, dated after its filing, stated on another kind) answers DEC-199's sentence, each writing nothing, each beside its control", () => {
  const w = seeded();
  const good = () => file(w, OUTCOME);
  /* an outcome missing */
  for (const outcome of [undefined, null, "", {}])
    refusedThenAccepted(w, () => file(w, { ...OUTCOME, outcome }), good);
  /* of an unknown kind */
  refusedThenAccepted(w, () => file(w, { ...OUTCOME, outcome: { kind: "success", on: "2026-09-30" } }), good);
  /* dated after its filing (the fixture's clock is 2026-10-01) */
  refusedThenAccepted(w, () => file(w, { ...OUTCOME, outcome: { kind: "cure", on: "2026-10-02" } }),
                      () => file(w, { ...OUTCOME, outcome: { kind: "cure", on: "2026-10-01" } }));
  /* stated on another kind of entry */
  refusedThenAccepted(w, () => file(w, { outcome: OUTCOME.outcome }), () => file(w));
  /* R4 re-runs R1's form checks on the entry it would sign: a record outcome without its statement answers the same */
  const f = filed(file(w, OUTCOME));
  w.st.sql.exec(`UPDATE docket_record SET outcome_json=NULL, summary=NULL WHERE entry_id=?`, f.entry);
  refusedThenAccepted(w, () => prepare(w, { kind: "outcome", entry: f.entry }),
                      () => prepare(w, { kind: "outcome", entry: filed(file(w, OUTCOME)).entry }));
});

test("R12 (T47, N952) withdrawalOf names `entry`, the id of the public withdrawal entry docketPublic answers, which public-read R20's link reads; for one edition and for all", async () => {
  const w = seeded();
  w.publish(w.P, CASE, 2, [{ id: w.F1, role: "load_bearing" }]);
  await post(w, { kind: "edition", edition: 2 });
  const one = await post(w, { kind: "withdrawal", edition: 1, reason: "Edition 1 overstated the totals." });
  const all = await post(w, { kind: "withdrawal", edition: "all", reason: "We no longer stand behind the case." });
  /** @type {DocketPublic | null} */
  const answer = await w.docket.docketPublic({ case: CASE, captures: "omit" });
  assert.ok(answer, "the case answers in public");
  const pub = answer;
  /** @type {[number, Posted][]} */
  const posts = [[1, one], [2, all]];
  for (const [edition, posted] of posts) {
    const wd = w.docket.withdrawalOf({ case: CASE, edition });
    assert.ok(wd, `edition ${edition}'s withdrawal is named`);
    assert.deepEqual(Object.keys(wd).sort(), ["date", "digest", "entry", "reason", "seq"], "exactly R12's fields");
    const shown = pub.entries.find((e) => e.seq === wd.seq);
    assert.ok(shown !== undefined, "the public docket shows the withdrawal");
    assert.equal(wd.entry, posted.entry, "the entry the post answered");
    assert.equal(wd.entry, shown.entry, "the entry the public docket answers");
    assert.deepEqual([wd.seq, wd.digest, wd.date, wd.reason], [shown.seq, shown.digest, fieldsOf(shown.fields).date, fieldsOf(shown.fields).reason]);
    assert.equal(fieldsOf(shown.fields).kind, "withdrawal");
  }
  /* control: an edition no withdrawal names answers null, and so has no entry to link */
  w.publish(w.P, CASE, 3, [{ id: w.F1, role: "load_bearing" }]);
  assert.equal(w.docket.withdrawalOf({ case: CASE, edition: 3 }), null);
  assert.equal(w.docket.docketOf({ case: CASE, viewer: A }).ok, true);
});

test("R29 (K3110) C-129.13 DOCKET_PRESSURE_REFUSED reads words.json's refusal.DOCKET_PRESSURE_REFUSED by key; code, number and where unmoved; each act refusing with it answers that sentence, writing nothing, beside its control", () => {
  assert.deepEqual(DOCKET_CHECKS.DOCKET_PRESSURE_REFUSED,
                   { check: "C-129.13", where: "src/docket/index.mjs docketPressure > is-docket-pressure", translation: en(PKEY) });
  const w = seeded();
  /** @param {PressureAnswer | MarksAnswer} a */
  const answers = (a) => {
    const r = refused(a);
    assert.deepEqual([r.ok, r.reason, r.code, r.check], [false, "DOCKET_PRESSURE_REFUSED", "DOCKET_PRESSURE_REFUSED", "C-129.13"],
                     JSON.stringify(r).slice(0, 300));
    assert.equal(r.translation, en(PKEY), "the refusal answers words.json's sentence");
  };
  const entry = filed(file(w)).entry;
  /** @param {unknown} pressure */
  const mark = (pressure) => w.docket.docketPressure({ entry, pressure, author: V("bob"), viewer: V("bob") });
  for (const pressure of [null, { kind: "threat" }, { kind: "legal", note: "n".repeat(501) }]) {
    const before = w.snapshot();
    answers(mark(pressure));
    assert.deepEqual(w.snapshot(), before, "nothing written");
  }
  /* the plane's read refuses an unknown kind the same way (R27) */
  answers(w.docket.docketPressureMarks({ kind: "threat" }));
  assert.equal(w.docket.docketPressureMarks({ kind: "legal" }).ok, true, "control: a known kind reads");
  /* control: a well-formed mark is made */
  assert.equal(mark({ kind: "legal", note: "n".repeat(500) }).ok, true);
});
