/* case-disclosures (T37; N757; DEC-180 (3), (4); K2206; T38: N779, K2248; DEC-183 (1), K2220, K2291, K2303): a photo a
   case relies on. R6: a photo never travels whole; a checked photo with a copy is carried as its copy (`included: false`,
   `obscured: {copy, label}`, `label` only when marked); an unchecked photo any chain reaches is refused PHOTO_UNCHECKED;
   a photo whose cover was refused, marked or not, is refused PHOTO_NOT_COVERABLE when a load-bearing chain reaches it
   and listed `included: false` when only supporting chains do; a photo whose marks cannot be read is refused
   PHOTO_MARKS_UNDETERMINED; a withdrawn mark counts as withdrawn. (T40; DEC-185 (1)) every photo carried is labelled:
   `OBSCURED_LABEL` marked, `PUBLISHED_LABEL` with nothing to obscure, with `marked` and (K2483) `label_key`. R7: the row
   states `obscured` `{copy, label, marked}`. R22: the rows and their words, read by key from `words.json`. R29:
   `photosOf`, the ceremony's Photos step. `case-carriage.photoMarks` (its
   R10) is the fixture's stand-in at its ruled interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { world, V, sha } from "./fixture.mjs";
import { CASE_DISCLOSURE_CHECKS, carriesBodyLines, PHOTO_NOT_COVERABLE_WORDS, PHOTO_UNCHECKED_WORDS, PHOTO_WORDS, PHOTO_STATES,
         photoRead } from "../../../src/case-disclosures/index.mjs";
import { OBSCURED_LABEL, PUBLISHED_LABEL, COPY_CLEANED_LABEL } from "../../../src/case-carriage/index.mjs";
import { COVER_REFUSALS } from "../../../src/image-cover/index.mjs";
import { CASE_DOCUMENT_FORMAT, materialBlockLines, materialsOf } from "../../../src/case-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { CaseDisclosures, Prepared, MemberRole, MaterialsRefusal } from "../../../src/case-disclosures/index.mjs" */
/** @import { DisclosureCode } from "../../../src/case-disclosures/checks.mjs" */
/** @import { MarksAsk } from "./fixture.mjs" */

/** What these tests use of a world. @typedef {{cd: CaseDisclosures, prepared: (ids: readonly string[]) => Prepared[],
 *  roles: (ids: readonly string[], supporting?: readonly string[]) => MemberRole[]}} Judging */
/** What these tests use of a world's storage. @typedef {{st: {sql: {exec(q: string, ...args: unknown[]): unknown}}}} Stored */
/** A mark's withdrawal, as case-carriage R14 states it. @typedef {{by: string, at: string, reason: string}} Withdrawal */
/** A mark as these tests hand the marks stand-in. @typedef {{mark: string, areas: readonly unknown[], by: string, at: string, withdrawn: Withdrawal | null}} TestMark */
/** case-carriage R22's `obscured` object, with K2483's key beside it. @typedef {{copy: string, label: string, marked: boolean, kind: string, label_key: string}} Obscured */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", DOC3 = "INFO-2026-0003-c", DOC4 = "INFO-2026-0004-d";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q";
const COPY = "c".repeat(64), COPY2 = "d".repeat(64);
const AT = "2026-09-28T01:00:00Z";
/* image-cover's refusals by name (its R3) that are about the photo's own format and bytes, as `case-carriage` relays them in
   `refused.code`: every code its own table declares but the two that fault the marked areas (K3268: assembled from the
   module's declaration, never hand-listed) */
const AREA_REFUSALS = ["AREA_MALFORMED", "AREA_OUTSIDE"];
const FORMAT_REFUSALS = Object.keys(COVER_REFUSALS).filter((code) => !AREA_REFUSALS.includes(code));
const WORDS = JSON.parse(readFileSync(new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8"));
/** A list, read entry by entry. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** words.json's entry for `key`, its words and whether they are protected, read member by member; the test holds it is there.
 *  @param {string} key @returns {{en: string | undefined, protected: unknown}} */
const wordOf = (key) => {
  const words = WORDS && typeof WORDS === "object" && "words" in WORDS ? WORDS.words : undefined;
  const list = isList(WORDS) ? WORDS : isList(words) ? words : WORDS && typeof WORDS === "object" ? Object.values(WORDS).find(isList) : undefined;
  assert.ok(list, "words.json holds a list of words");
  const w = list.find((x) => !!x && typeof x === "object" && "key" in x && x.key === key);
  assert.ok(w && typeof w === "object", key);
  return { en: "en" in w && typeof w.en === "string" ? w.en : undefined, protected: "protected" in w ? w.protected : undefined };
};
const AREA = [{ rect: [0, 0, 8, 8], kind: "person" }];
/** @param {string} id @param {readonly unknown[]} areas @param {Withdrawal | null} [withdrawn] @returns {TestMark} */
const mark = (id, areas, withdrawn = null) => ({ mark: id, areas, by: "alice", at: AT, withdrawn });
/** The entry at `i` of a list, which the test holds is there. @template T @param {readonly T[]} xs @param {number} [i] @returns {T} */
function at(xs, i = 0) {
  const x = xs[i];
  assert.ok(x !== undefined, `entry ${i}`);
  return x;
}
/** @param {MaterialsRefusal | undefined} r @param {DisclosureCode} code */
function refused(r, code) {
  assert.ok(r !== undefined, "a refusal");
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([r.reason, r.code, r.check, r.translation],
    [code, code, CASE_DISCLOSURE_CHECKS[code].check, CASE_DISCLOSURE_CHECKS[code].translation]);
}
/* What a refusal names, each as the refusal that names it holds it; one that names none fails here, as reading it did. */
/** @param {MaterialsRefusal | undefined} x */
function uncheckedOf(x) { assert.ok(x && "unchecked" in x, JSON.stringify(x)); return x.unchecked; }
/** @param {MaterialsRefusal | undefined} x */
function notCoverableOf(x) { assert.ok(x && "not_coverable" in x, JSON.stringify(x)); return x.not_coverable; }
/** @param {MaterialsRefusal | undefined} x */
function undeterminedOf(x) { assert.ok(x && "undetermined" in x, JSON.stringify(x)); return x.undetermined; }
/** @param {MaterialsRefusal | undefined} x */
function notPresentableOf(x) { assert.ok(x && "not_presentable" in x, JSON.stringify(x)); return x.not_presentable; }
/** The photo a refusal names, filling {photo}; undefined for one that names none. @param {MaterialsRefusal | undefined} x */
const photoOf = (x) => (x && "photo" in x ? x.photo : undefined);
/** A value past its stated kind, handed as it is: a garbage input whose stated kind case-disclosures' own item does
 *  not yet widen to (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
function setup() { const w = world(); for (const m of ["alice", "bo"]) w.member(m); return w; }
/** @param {Judging} w @param {readonly string[]} members @param {readonly string[]} [supporting] @param {string} [viewer] */
const judged = (w, members, supporting = [], viewer = V("alice")) =>
  w.cd.materialsJudged(w.prepared(members), w.roles(members, supporting), viewer);
/* R6 (T40; DEC-185 (1); K2483): a photo's copy, marked or with nothing to obscure, as R6 answers it; R7's row drops the key */
/* (T47; R32) case-carriage R22's object, `kind` "photo" included, handed on whole with K2483's key beside it */
/** @param {string} copy @returns {Obscured} */
const OB = (copy) => ({ copy, label: OBSCURED_LABEL, marked: true, kind: "photo", label_key: "photo.obscured.label" });
/** @param {string} copy @returns {Obscured} */
const PUB = (copy) => ({ copy, label: PUBLISHED_LABEL, marked: false, kind: "photo", label_key: "photo.published.label" });
/** @param {string} copy @param {boolean} marked */
const R22 = (copy, marked) => ({ copy, label: marked ? OBSCURED_LABEL : PUBLISHED_LABEL, marked, kind: "photo" });
/** @param {Obscured} o */
const rowOf = ({ label_key, ...o }) => o;
/** @param {Stored} w @param {string} capture @param {string} who */
const actor = (w, capture, who) => w.st.sql.exec(`INSERT INTO capture_actors (capture_sha, actor, at) VALUES (?, ?, ?)`,
                                                  capture, who, "2026-09-27T10:00:00Z");

test("R22: PHOTO_NOT_COVERABLE's and PHOTO_UNCHECKED's translations are words.json's photo.refused.format and photo.refused.unchecked, read by key, verbatim and protected, {photo} the photo named; PHOTO_WORDS holds each once and R29's words are the same", () => {
  /** @type {["photo.refused.format" | "photo.refused.unchecked", "PHOTO_NOT_COVERABLE" | "PHOTO_UNCHECKED"][]} each key, and the code it translates */
  const keys = [["photo.refused.format", "PHOTO_NOT_COVERABLE"], ["photo.refused.unchecked", "PHOTO_UNCHECKED"]];
  for (const [key, code] of keys) {
    const w = wordOf(key);
    assert.ok(w, key);
    assert.equal(w.protected, true, key);
    assert.equal(PHOTO_WORDS[key], w.en, key);
    assert.equal(CASE_DISCLOSURE_CHECKS[code].translation, w.en, code);
    assert.ok(w.en !== undefined && w.en.includes("{photo}"), key);
  }
  assert.deepEqual(Object.keys(PHOTO_WORDS), ["photo.refused.format", "photo.refused.unchecked"]);
  assert.ok(Object.isFrozen(PHOTO_WORDS));
  assert.equal(PHOTO_NOT_COVERABLE_WORDS, wordOf("photo.refused.format").en);
  assert.equal(PHOTO_UNCHECKED_WORDS, wordOf("photo.refused.unchecked").en);
  assert.equal(CASE_DISCLOSURE_CHECKS.PHOTO_UNCHECKED.check, "C-120.19");
  assert.equal(OBSCURED_LABEL, wordOf("photo.obscured.label").en, "the label is case-carriage's, the same words");
  assert.equal(PUBLISHED_LABEL, wordOf("photo.published.label").en, "every other photo's label, case-carriage's (T40)");
  assert.equal(PHOTO_WORDS["photo.refused.unchecked"], word("photo.refused.unchecked", { photo: "{photo}" }), "read by key");
  assert.notEqual(PHOTO_WORDS["photo.refused.unchecked"], PHOTO_WORDS["photo.refused.format"], "negative control: each key its own words");
});

test("R6: a photo never travels whole — a marked photo with a copy is answered included: false with obscured {copy, label: OBSCURED_LABEL, marked: true, label_key: photo.obscured.label}, a nothing_to_obscure photo with a copy obscured {copy, label: PUBLISHED_LABEL, marked: false, label_key: photo.published.label} (every photo carried is labelled), held whole or not; each is presentable through its copy and never RELIED_ON_NOT_PRESENTABLE; photoMarks is asked as the viewer", () => {
  const w = setup();
  const p = w.doc(DOC, {}, { indexed: false }), n = w.doc(DOC3), d = w.doc(DOC2);
  w.marks.photo(p, { state: "marked", copy: COPY.toUpperCase() });
  w.marks.photo(n, { state: "nothing_to_obscure", copy: COPY2 });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }]);
  const before = w.snapshot();
  const r = judged(w, [Q]);
  assert.deepEqual(r.refusals, []);
  assert.ok(typeof OBSCURED_LABEL === "string" && OBSCURED_LABEL.length > 0);
  assert.deepEqual(r.materials.map((m) => [m.ref, m.sha, m.included, m.obscured]),
    [[DOC, p, false, OB(COPY)], [DOC2, d, true, null], [DOC3, n, false, PUB(COPY2)]]);
  assert.ok(r.materials.every((m) => !m.obscured || typeof m.obscured.label === "string"), "every photo carried is labelled");
  assert.equal(at(r.materials, 2).held.whole, true, "held whole, and still carried only as its copy");
  assert.deepEqual(at(r.materials, 0).held.missing, ["extracted_text"], "what is held of the original is still stated");
  assert.deepEqual(w.marks.asked, [p, d, n].map((captureSha) => ({ captureSha, viewer: V("alice") })));
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* supporting only: the same */
  assert.deepEqual(judged(w, [Q], [Q]).materials.map((m) => [m.included, m.obscured && m.obscured.label]),
    [[false, OBSCURED_LABEL], [true, null], [false, PUBLISHED_LABEL]]);
  /* negative control: the same document no photo and not held whole is C-120.8 */
  const c = setup(); c.doc(DOC, {}, { indexed: false }); c.finding(Q, [{ target: DOC }]);
  refused(judged(c, [Q]).refusals[0], "RELIED_ON_NOT_PRESENTABLE");
});

test("R6 (PHOTO_UNCHECKED): an unchecked photo (no standing mark) that any member's chain reaches — load-bearing or supporting only, held whole or not — is refused, naming each such photo and the members reaching it, with photo filling {photo}; it never travels and is never C-120.8; it writes nothing", () => {
  const w = setup();
  const a = w.doc(DOC), b = w.doc(DOC2, {}, { indexed: false }), c = w.doc(DOC3);
  w.marks.photo(a, { state: "unchecked" }); w.marks.photo(b, { state: "unchecked" });
  w.marks.photo(c, { state: "marked", copy: COPY });
  w.finding(Q, [{ target: DOC }, { target: DOC3 }]);
  w.finding(Q2, [{ target: DOC }, { target: DOC2 }]);
  const before = w.snapshot();
  for (const supporting of [[], [Q2], [Q, Q2]]) {
    const r = judged(w, [Q, Q2], supporting);
    assert.equal(r.refusals.length, 1, JSON.stringify(supporting));
    refused(r.refusals[0], "PHOTO_UNCHECKED");
    assert.deepEqual(uncheckedOf(r.refusals[0]), [{ ref: DOC, sha: a, members: [Q, Q2] }, { ref: DOC2, sha: b, members: [Q2] }]);
    assert.equal(photoOf(r.refusals[0]), `${DOC}, ${DOC2}`);
    assert.ok(at(r.refusals, 0).detail.includes(a) && at(r.refusals, 0).detail.endsWith(word("consequences.nothing")));
    assert.deepEqual(r.materials.map((m) => [m.ref, m.included, m.obscured]),
      [[DOC, false, null], [DOC3, false, OB(COPY)], [DOC2, false, null]]);
  }
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* an unchecked photo with a copy or a refused cover in the answer is still unchecked: no copy travels */
  const x = setup(); const q = x.doc(DOC); x.finding(Q, [{ target: DOC }]);
  x.marks.answer(q, { ok: true, capture: q, photo: true, state: "unchecked", marks: [], copy: { sha256: COPY }, refused: { code: "PNG_INTERLACED" } });
  const xr = judged(x, [Q]);
  assert.deepEqual([xr.refusals.map((r) => r.reason), at(xr.materials, 0).obscured], [["PHOTO_UNCHECKED"], null]);
  /* negative control: each checked */
  w.marks.photo(a, { state: "nothing_to_obscure", copy: COPY }); w.marks.photo(b, { state: "marked", copy: COPY2 });
  assert.deepEqual(judged(w, [Q, Q2]).refusals, []);
});

test("R6 (PHOTO_NOT_COVERABLE): a photo whose cover image-cover refused, for every code it refuses by name, marked or nothing_to_obscure, is neither carried whole nor left out: a load-bearing member's chain reaching it is refused, naming each photo and member, with photo filling {photo}; one only supporting members reach is listed included: false with no obscured and never refused; it writes nothing", () => {
  for (const code of FORMAT_REFUSALS) for (const state of ["marked", "nothing_to_obscure"]) {
    const w = setup();
    const p = w.doc(DOC), p2 = w.doc(DOC2, {}, { indexed: false });
    w.marks.photo(p, { state, refused: code });
    w.marks.photo(p2, { state, copy: COPY, refused: code });
    w.finding(Q, [{ target: DOC }, { target: DOC2 }]);
    w.finding(Q2, [{ target: DOC }]);
    const before = w.snapshot();
    const r = judged(w, [Q, Q2]);
    assert.equal(r.refusals.length, 1, code);
    refused(r.refusals[0], "PHOTO_NOT_COVERABLE");
    assert.deepEqual(notCoverableOf(r.refusals[0]), [
      { target: Q, materials: [{ ref: DOC, sha: p, refused: code }, { ref: DOC2, sha: p2, refused: code }] },
      { target: Q2, materials: [{ ref: DOC, sha: p, refused: code }] }], code);
    assert.equal(photoOf(r.refusals[0]), `${DOC}, ${DOC2}`);
    assert.ok(at(r.refusals, 0).detail.includes(p) && at(r.refusals, 0).detail.endsWith(word("consequences.nothing")));
    assert.deepEqual(r.materials.map((m) => [m.included, m.obscured]), [[false, null], [false, null]],
      `${code} ${state}: never whole, and a copy an earlier mark left is not carried`);
    assert.deepEqual(w.snapshot(), before, `${code}: nothing written`);
    const s = judged(w, [Q, Q2], [Q, Q2]);
    assert.deepEqual(s.refusals, [], code);
    assert.deepEqual(s.materials.map((m) => [m.ref, m.included, m.obscured, m.rests_under]),
      [[DOC, false, null, "supporting"], [DOC2, false, null, "supporting"]]);
    assert.deepEqual(notCoverableOf(judged(w, [Q, Q2], [Q]).refusals[0]).map((x) => x.target), [Q2]);
  }
});

test("R6 (PHOTO_MARKS_UNDETERMINED): a document whose marks cannot be read — a read that throws, refuses, or answers a shape R10 does not state (a checked photo with neither copy nor refused cover, a copy that is no SHA-256, an unknown state, a state the standing marks do not give, a mark with no areas) — is refused, naming it, wherever the answer decides what travels (held whole, or relied on by a load-bearing member); the read fails closed: it is never included, even held whole; it writes nothing", () => {
  /** @param {{state: string, marks?: readonly unknown[], copy?: {sha256: string}}} o @returns {(ask: MarksAsk) => unknown} */
  const ans = (o) => ({ captureSha }) => ({ ok: true, capture: captureSha, photo: true, copy: null, refused: null, ...o });
  const throws = () => { throw new Error("down"); }, refuses = () => ({ ok: false, reason: "NO_SUCH_PHOTO" });
  /** @type {[string, (ask: MarksAsk) => unknown][]} each read, by why */
  const reads = [
    ["throws", throws],
    ["refuses", refuses],
    ["nothing", () => null],
    ["marked, no copy, no refusal", ans({ state: "marked", marks: [mark("M", AREA)] })],
    ["nothing_to_obscure, no copy, no refusal", ans({ state: "nothing_to_obscure", marks: [mark("M", [])] })],
    ["a copy that is no digest", ans({ state: "marked", marks: [mark("M", AREA)], copy: { sha256: "x" } })],
    ["an unknown state", ans({ state: "blurred", marks: [] })],
    ["no marks list", ans({ state: "unchecked" })],
    ["a mark with no areas", ans({ state: "marked", marks: [{ mark: "M", by: "alice", at: AT }], copy: { sha256: COPY } })],
    ["marked with no mark standing", ans({ state: "marked", marks: [mark("M", AREA, { by: "bo", at: AT, reason: "wrong" })], copy: { sha256: COPY } })],
    ["unchecked with a mark standing", ans({ state: "unchecked", marks: [mark("M", [])] })],
    ["photo not a boolean", ({ captureSha }) => ({ ok: true, capture: captureSha, photo: "yes" })],
  ];
  for (const [why, read] of reads) {
    const w = setup();
    const p = w.doc(DOC);
    w.finding(Q, [{ target: DOC }]);
    w.marks.read = read;
    const before = w.snapshot();
    for (const supporting of [[], [Q]]) {
      const r = judged(w, [Q], supporting);
      assert.equal(r.refusals.length, 1, why);
      refused(r.refusals[0], "PHOTO_MARKS_UNDETERMINED");
      assert.deepEqual(undeterminedOf(r.refusals[0]).map((u) => [u.ref, u.sha, u.members]), [[DOC, p, [Q]]], why);
      assert.equal(typeof at(undeterminedOf(r.refusals[0])).why, "string");
      assert.deepEqual([at(r.materials, 0).included, at(r.materials, 0).obscured], [false, null], `${why}: never carried whole`);
    }
    assert.deepEqual(w.snapshot(), before, `${why}: nothing written`);
  }
  const u = setup(); const up = u.doc(DOC, {}, { indexed: false }); u.finding(Q, [{ target: DOC }]);
  u.marks.read = refuses;
  const sup = judged(u, [Q], [Q]);
  assert.deepEqual([sup.refusals, sup.materials.map((m) => m.included)], [[], [false]]);
  assert.deepEqual(u.cd.photosOf(sup.materials, u.roles([Q], [Q]), V("alice")), { photos: [], unchecked: 0 });
  const lb = judged(u, [Q]);
  assert.deepEqual(lb.refusals.map((r) => r.reason), ["PHOTO_MARKS_UNDETERMINED"]);
  assert.deepEqual(undeterminedOf(lb.refusals[0]).map((x) => x.sha), [up]);
  assert.deepEqual(u.cd.photosOf(lb.materials, u.roles([Q]), V("alice")).photos.map((x) => [x.sha, x.unread]), [[up, true]]);
  const n = setup(); n.doc(DOC); n.finding(Q, [{ target: DOC }]);
  assert.deepEqual(judged(n, [Q]).refusals, []);
  const o = setup(); o.doc(DOC); o.st.sql.exec(`UPDATE register SET authored=1 WHERE bundle_id=?`, DOC); o.finding(Q, [{ target: DOC }]);
  o.marks.read = throws;
  assert.deepEqual([judged(o, [Q]).refusals, o.marks.asked], [[], []]);
});

test("R6: a withdrawn mark counts as withdrawn (case-carriage R14) — a photo whose every mark is withdrawn is unchecked and refused PHOTO_UNCHECKED; one whose only area mark is withdrawn and an empty mark stands is nothing_to_obscure, carried as its copy with PUBLISHED_LABEL; the withdrawn marks are kept as read", () => {
  const W = { by: "bo", at: AT, reason: "it covered the wrong thing" };
  const w = setup();
  const a = w.doc(DOC), b = w.doc(DOC2), c = w.doc(DOC3);
  const ma = [mark("M1", AREA, W)], mb = [mark("M1", AREA, W), mark("M2", [])], mc = [mark("M1", AREA, W), mark("M2", AREA)];
  w.marks.photo(a, { state: "unchecked", marks: ma });
  w.marks.photo(b, { state: "nothing_to_obscure", marks: mb, copy: COPY });
  w.marks.photo(c, { state: "marked", marks: mc, copy: COPY2 });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }]);
  const r = judged(w, [Q]);
  assert.deepEqual(r.refusals.map((x) => [x.reason, uncheckedOf(x).map((m) => m.sha)]), [["PHOTO_UNCHECKED", [a]]]);
  assert.deepEqual(r.materials.map((m) => [m.photo?.state, m.obscured]),
    [["unchecked", null], ["nothing_to_obscure", PUB(COPY)], ["marked", OB(COPY2)]]);
  assert.deepEqual(r.materials.map((m) => m.photo?.marks), [ma, mb, mc]);
  /* negative control: the same marks with none withdrawn are marked */
  const x = setup(); const q = x.doc(DOC); x.marks.photo(q, { state: "marked", marks: [mark("M1", AREA)], copy: COPY }); x.finding(Q, [{ target: DOC }]);
  assert.deepEqual([judged(x, [Q]).refusals, at(judged(x, [Q]).materials, 0).obscured], [[], OB(COPY)]);
});

test("R6: the refusals in the order R6 states them — RELIED_ON_NOT_PRESENTABLE, PHOTO_MARKS_UNDETERMINED, PHOTO_UNCHECKED, PHOTO_NOT_COVERABLE — each naming only its own materials", () => {
  const w = setup();
  const a = w.doc(DOC, {}, { indexed: false }), b = w.doc(DOC2), c = w.doc(DOC3), d = w.doc(DOC4);
  w.marks.photo(b, { state: "nothing_to_obscure", refused: "PHOTO_TOO_LARGE" });
  w.marks.photo(d, { state: "unchecked" });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }, { target: DOC4 }]);
  w.marks.answer(c, { ok: false, reason: "NO_SUCH_PHOTO" });
  const r = judged(w, [Q]);
  assert.deepEqual(r.refusals.map((x) => x.reason),
    ["RELIED_ON_NOT_PRESENTABLE", "PHOTO_MARKS_UNDETERMINED", "PHOTO_UNCHECKED", "PHOTO_NOT_COVERABLE"]);
  assert.deepEqual(at(notPresentableOf(r.refusals[0])).materials.map((m) => m.sha), [a]);
  assert.deepEqual(undeterminedOf(r.refusals[1]).map((m) => m.sha), [c]);
  assert.deepEqual(uncheckedOf(r.refusals[2]).map((m) => m.sha), [d]);
  assert.deepEqual(at(notCoverableOf(r.refusals[3])).materials.map((m) => m.sha), [b]);
});

test("R6: photoRead reads R10's answer — no photo, a photo's state over its standing marks, its marks as read, copy and refused cover (a refused cover governing over an earlier copy; an unchecked photo with no copy), and unread for anything else; it never throws", () => {
  assert.deepEqual(PHOTO_STATES, ["marked", "nothing_to_obscure", "unchecked"]);
  assert.deepEqual(photoRead(() => ({ ok: true, capture: "s", photo: false })), { photo: false });
  const marks = [mark("M", AREA)], none = [mark("M", [])];
  assert.deepEqual(photoRead(() => ({ ok: true, photo: true, state: "marked", marks, copy: { sha256: COPY2 }, refused: null, obscured: R22(COPY2, true) })),
    { photo: true, state: "marked", marks, copy: COPY2, refused: null, obscured: R22(COPY2, true) });
  assert.deepEqual(photoRead(() => ({ ok: true, photo: true, state: "nothing_to_obscure", marks: none, copy: { sha256: COPY2 }, refused: null, obscured: R22(COPY2, false) })),
    { photo: true, state: "nothing_to_obscure", marks: none, copy: COPY2, refused: null, obscured: R22(COPY2, false) });
  assert.deepEqual(photoRead(() => ({ ok: true, photo: true, state: "marked", marks, copy: { sha256: COPY2 }, refused: { code: "PNG_INTERLACED", detail: "d" } })),
    { photo: true, state: "marked", marks, copy: null, refused: { code: "PNG_INTERLACED", detail: "d" } });
  assert.deepEqual(photoRead(() => ({ ok: true, photo: true, state: "unchecked", marks: [], copy: { sha256: COPY2 }, refused: null })),
    { photo: true, state: "unchecked", marks: [], copy: null, refused: null });
  for (const bad of [() => { throw new Error("x"); }, () => undefined, () => 7, () => ({ ok: false }), () => ({ ok: true }),
                     () => ({ ok: true, photo: true, state: "marked", marks, copy: null, refused: { code: 3 } }),
                     () => ({ ok: true, photo: true, state: "marked", marks: [null], copy: { sha256: COPY } }),
                     () => ({ ok: true, photo: true, state: "nothing_to_obscure", marks, copy: { sha256: COPY } }),
                     /* (T47; R32) a copy whose obscured object R22 does not state */
                     () => ({ ok: true, photo: true, state: "marked", marks, copy: { sha256: COPY }, refused: null })]) {
    const r = photoRead(bad);
    assert.deepEqual([r.photo, r.unread, typeof r.why], [null, true, "string"]);
  }
});

test("R7: a photo R6 answers with obscured is written with its original's fingerprint, extracted text's fingerprint, origin and archived copy, included: false, and obscured {copy, label, marked, kind} (T40; T47, R32: kind photo), PUBLISHED_LABEL for an unmarked copy, no label_key; its attestations as any document's; every other row states obscured: null; case-grammar's reader reads the rows back", () => {
  const w = setup();
  const p = w.doc(DOC, { co_archive: { service: "archive.example", locator: "https://archive.example/web/p" } }, { receipt: true });
  const d = w.doc(DOC2), n = w.doc(DOC3);
  w.marks.photo(p, { state: "marked", copy: COPY });
  w.marks.photo(n, { state: "nothing_to_obscure", copy: COPY2 });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }]);
  const reached = judged(w, [Q]);
  const out = w.cd.disclosureBlocks({ reached, project: "PROJ-x", author: "alice", at: AT });
  const held = at(reached.materials, 0).held;
  assert.deepEqual(out.materials.rows, [
    { ref: DOC, kind: "document", sha: p, text_sha: held.text_sha, origin: `https://example.org/${DOC}`,
      archived_copy: w.cd.captureFacts(p).co_archive, included: false, rests_under: "load_bearing",
      title: `Document ${DOC}`, obscured: rowOf(OB(COPY)) },
    { ref: DOC2, kind: "document", sha: d, text_sha: at(reached.materials, 1).held.text_sha, origin: null,
      archived_copy: null, included: true, rests_under: "load_bearing", title: `Document ${DOC2}`, obscured: null },
    { ref: DOC3, kind: "document", sha: n, text_sha: at(reached.materials, 2).held.text_sha, origin: null,
      archived_copy: null, included: false, rests_under: "load_bearing", title: `Document ${DOC3}`, obscured: rowOf(PUB(COPY2)) }]);
  /** @param {string} ref */
  const kinds = (ref) => out.materials.attestations.filter((a) => a.ref === ref).map((a) => a.by_kind);
  /** @param {string} ref */
  const own = (ref) => kinds(ref).filter((k) => k !== "co_attestation");
  assert.deepEqual([own(DOC), own(DOC2)], [["project", "group"], ["project", "group"]], "as any document's");
  /* case-grammar R12, R31: `obscured` written flat and read back as {copy, label, marked, kind} (T40; T47) */
  const fm = w.fm(["---", `format: ${CASE_DOCUMENT_FORMAT}`,
    ...materialBlockLines({ materials: out.materials.rows, attestations: out.materials.attestations }), "---", ""].join("\n"));
  assert.deepEqual(materialsOf(fm)?.materials, out.materials.rows);
});

test("R29: photosOf answers the ceremony's Photos step over R6's materials — one entry per document whose capture is a photo, in materials order, with who took it, the members relying on it and their roles, its state, marks (with their withdrawals), copy, refused cover and words (photo.refused.unchecked for an unchecked photo, photo.refused.format for a refused cover marked or not, OBSCURED_LABEL for a marked copy, PUBLISHED_LABEL for a copy with nothing to obscure, else null) — and unchecked counts the photos with no standing mark, each blocking signing; it reuses R6's read and writes nothing", () => {
  const w = setup();
  const pm = w.doc(DOC), pr = w.doc(DOC2), pu = w.doc(DOC3), plain = w.doc("INFO-2026-0004-d"), pn = w.doc("INFO-2026-0005-e");
  const withdrawn = [mark("M1", AREA, { by: "bo", at: AT, reason: "wrong" }), mark("M2", AREA)];
  w.marks.photo(pm, { state: "marked", copy: COPY, marks: withdrawn });
  w.marks.photo(pr, { state: "marked", refused: "UNSUPPORTED_JPEG_PROCESS" });
  w.marks.photo(pu, { state: "unchecked" });
  w.marks.photo(pn, { state: "nothing_to_obscure", copy: COPY2 });
  actor(w, pm, "bo"); actor(w, pu, "alice");
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: "INFO-2026-0004-d" }]);
  w.finding(Q2, [{ target: DOC }, { target: DOC3 }, { target: "INFO-2026-0005-e" }]);
  const roles = w.roles([Q, Q2], [Q2]);
  const reached = w.cd.materialsJudged(w.prepared([Q, Q2]), roles, V("alice"));
  const asked = w.marks.asked.length;
  const before = w.snapshot();
  const out = w.cd.photosOf(reached.materials, roles, V("alice"));
  assert.equal(w.marks.asked.length, asked, "R6's read, not read again");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  const held = w.marks.photoMarks({ captureSha: pm, viewer: undefined });
  const marked = held && typeof held === "object" && "marks" in held ? held.marks : undefined;
  assert.deepEqual(out.photos.map((p) => [p.ref, p.sha]), [[DOC, pm], [DOC2, pr], [DOC3, pu], ["INFO-2026-0005-e", pn]],
    "a document that is no photo is not listed");
  assert.deepEqual(at(out.photos, 0), { ref: DOC, sha: pm, taken_by: "bo", dated: "2026-09-27",
    relied_on_by: [{ target: Q, role: "load_bearing" }, { target: Q2, role: "supporting" }],
    state: "marked", marks: marked, copy: COPY, refused: null, words: OBSCURED_LABEL, unread: false });
  assert.deepEqual(marked, withdrawn, "the withdrawn mark shown with its withdrawal");
  assert.deepEqual(out.photos.map((p) => p.dated), ["2026-09-27", null, "2026-09-27", null], "R33: the day each was taken, none where no one is held to have taken it");
  assert.deepEqual([at(out.photos, 1).state, at(out.photos, 1).copy, at(out.photos, 1).refused?.code, at(out.photos, 1).words, at(out.photos, 1).taken_by],
    ["marked", null, "UNSUPPORTED_JPEG_PROCESS", PHOTO_NOT_COVERABLE_WORDS, null]);
  assert.deepEqual([at(out.photos, 2).state, at(out.photos, 2).words, at(out.photos, 2).taken_by, at(out.photos, 2).relied_on_by],
    ["unchecked", PHOTO_UNCHECKED_WORDS, "alice", [{ target: Q2, role: "supporting" }]]);
  assert.deepEqual([at(out.photos, 3).state, at(out.photos, 3).copy, at(out.photos, 3).words], ["nothing_to_obscure", COPY2, PUBLISHED_LABEL]);
  const gate = wordOf("photo.step.gate").en;
  assert.ok(typeof gate === "string" && out.photos.every((p) => p.words !== gate) && !JSON.stringify(out).includes(gate),
    "the gate sentence is the screens', never this module's answer");
  assert.equal(out.unchecked, 1);
  /* an unchecked photo blocks signing, even reached only by a supporting member, and never travels */
  assert.deepEqual(reached.refusals.map((r) => r.reason), ["PHOTO_UNCHECKED", "PHOTO_NOT_COVERABLE"]);
  assert.deepEqual(uncheckedOf(reached.refusals[0]).map((x) => x.sha), [pu]);
  assert.equal(reached.materials.find((m) => m.sha === pu)?.included, false, "never travels");
  /* a refused cover on an unmarked photo carries photo.refused.format too */
  const f = setup(); const fp = f.doc(DOC); f.marks.photo(fp, { state: "nothing_to_obscure", refused: "PNG_INTERLACED" }); f.finding(Q, [{ target: DOC }]);
  assert.deepEqual(f.cd.photosOf(judged(f, [Q]).materials, f.roles([Q]), V("alice")).photos.map((x) => [x.state, x.words]),
    [["nothing_to_obscure", PHOTO_NOT_COVERABLE_WORDS]]);
  /* materials without R6's read: read here, as the viewer */
  const bare = reached.materials.map(({ photo, ...m }) => m), from = w.marks.asked.length;
  assert.deepEqual(w.cd.photosOf(bare, roles, V("bo")).photos.map((p) => p.state), ["marked", "marked", "unchecked", "nothing_to_obscure"]);
  assert.deepEqual(w.marks.asked.slice(from).map((a) => a.viewer), Array.from({ length: 5 }, () => V("bo")));
});

test("R29: a photo whose marks cannot be read is listed state: null, unread: true, as R6 refuses it; garbage in answers what it can and never throws", () => {
  const w = setup();
  const p = w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  w.marks.read = () => { throw new Error("down"); };
  const reached = judged(w, [Q]);
  refused(reached.refusals[0], "PHOTO_MARKS_UNDETERMINED");
  const out = w.cd.photosOf(reached.materials, w.roles([Q]), V("alice"));
  assert.deepEqual(out, { photos: [{ ref: DOC, sha: p, taken_by: null, dated: null, relied_on_by: [{ target: Q, role: "load_bearing" }],
    state: null, marks: null, copy: null, refused: null, words: null, unread: true }], unchecked: 0 });
  /** @type {unknown[][]} each garbage input, its arguments in order */
  const garbage = [[], [null, null, null], ["x", 3, {}], [[null, 1, { kind: "document" }, { kind: "document", sha: 5 }], [null]]];
  for (const args of garbage)
    assert.deepEqual(w.cd.photosOf(unstated(args[0]), unstated(args[1]), unstated(args[2])), { photos: [], unchecked: 0 }, JSON.stringify(args));
  /* the read R29 does not reach answers as a missing one did: it throws, caught where it is asked */
  const down = () => { throw new Error("down"); };
  const cap = world({ deps: { capture: { captureAccountsOf: down, lateAttestationsOf: down } } });
  cap.member("alice"); const q = cap.doc(DOC); cap.marks.photo(q); cap.finding(Q, [{ target: DOC }]);
  assert.deepEqual(cap.cd.photosOf(judged(cap, [Q]).materials, cap.roles([Q]), V("alice")).photos.map((x) => [x.taken_by, x.state]),
    [[null, "unchecked"]], "a failed actor read states less");
  void sha;
});

/* a capture's actor at an instant (`capture_actors`), as `actor` but at any instant, and a malformed one */
/** @param {Stored} w @param {string} capture @param {string} who @param {string} at */
const actorAt = (w, capture, who, at) => w.st.sql.exec(`INSERT INTO capture_actors (capture_sha, actor, at) VALUES (?, ?, ?)`, capture, who, at);

test("R33: photosOf answers `dated`, the local day, in the team's zone, of the instant the attesting capture was made — 2026-10-12T23:30:00Z in a Pacific zone is 2026-10-12, and 2026-10-13T03:30:00Z there is still 2026-10-12, never the UTC day; the same instant in another zone is that zone's day; null when there is no zone, no readable instant or no attesting member, and nothing else of the entry changes", () => {
  const w = setup();
  const p1 = w.doc(DOC), p2 = w.doc(DOC2), p3 = w.doc(DOC3), p4 = w.doc(DOC4), p5 = w.doc("INFO-2026-0005-e");
  for (const c of [p1, p2, p3, p4, p5]) w.marks.photo(c, { state: "nothing_to_obscure", copy: COPY });
  actorAt(w, p1, "alice", "2026-10-12T23:30:00Z");
  actorAt(w, p2, "alice", "2026-10-13T03:30:00Z");
  actorAt(w, p3, "bo", "2026-10-12T02:00:00Z");
  actorAt(w, p4, "bo", "not an instant");
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }, { target: DOC4 }, { target: "INFO-2026-0005-e" }]);
  const reached = judged(w, [Q]);
  const day = () => w.cd.photosOf(reached.materials, w.roles([Q]), V("alice")).photos.map((x) => x.dated);
  const before = w.snapshot();
  assert.equal(w.team.zone, "America/Los_Angeles");
  assert.deepEqual(day(), ["2026-10-12", "2026-10-12", "2026-10-11", null, null], "the team's day: the UTC day of the second and third is the next one");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* control: the zone governs — the same instants in a zone ahead of UTC are the next day */
  w.team.zone = "Pacific/Auckland";
  assert.deepEqual(day(), ["2026-10-13", "2026-10-13", "2026-10-12", null, null]);
  /* control: no zone, an unknown zone and a zone read that fails answer null, never a UTC day */
  for (const zone of [null, "", "Not/A_Zone", 7]) {
    w.team.zone = unstated(zone);
    assert.deepEqual(day(), [null, null, null, null, null], String(zone));
  }
  const down = world({ deps: { retrieval: { zone: () => { throw new Error("down"); } } } });
  down.member("alice"); const dp = down.doc(DOC); down.marks.photo(dp, { state: "nothing_to_obscure", copy: COPY });
  actorAt(down, dp, "alice", "2026-10-12T23:30:00Z"); down.finding(Q, [{ target: DOC }]);
  assert.deepEqual(down.cd.photosOf(judged(down, [Q]).materials, down.roles([Q]), V("alice")).photos.map((x) => [x.taken_by, x.dated]), [["alice", null]]);
  /* the rest of each entry is R29's, as before */
  w.team.zone = "America/Los_Angeles";
  const out = w.cd.photosOf(reached.materials, w.roles([Q]), V("alice"));
  assert.deepEqual(out.photos.map((x) => [x.taken_by, x.state, x.copy, x.words, x.unread]),
    [["alice", "nothing_to_obscure", COPY, PUBLISHED_LABEL, false], ["alice", "nothing_to_obscure", COPY, PUBLISHED_LABEL, false],
     ["bo", "nothing_to_obscure", COPY, PUBLISHED_LABEL, false], ["bo", "nothing_to_obscure", COPY, PUBLISHED_LABEL, false],
     [null, "nothing_to_obscure", COPY, PUBLISHED_LABEL, false]]);
});

test("R6, R29 over the real case-carriage (its R10–R14): an unchecked photo is refused PHOTO_UNCHECKED; once marked it travels as its labelled copy; a withdrawn mark counts as withdrawn, so withdrawing the only mark makes it unchecked again; marked as having nothing to obscure it travels as its copy labelled PUBLISHED_LABEL; a refused cover, marked or not, is PHOTO_NOT_COVERABLE; a document that is no image travels whole", async () => {
  const w = world({ realCarriage: true });
  for (const m of ["alice", "bo"]) w.member(m);
  /* DOC2 fetched by this copy (provenance R62), so case-carriage R16 answers it public, carried as captured */
  const p = w.doc(DOC, {}, { name: "c0.png" }), d = w.doc(DOC2, {}, { receipt: true });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }]);
  const view = () => {
    const r = judged(w, [Q]);
    const photos = w.cd.photosOf(r.materials, w.roles([Q]), V("alice"));
    return { r, photos };
  };
  /* unchecked: no mark */
  let { r, photos } = view();
  assert.deepEqual(r.refusals.map((x) => x.reason), ["PHOTO_UNCHECKED"]);
  assert.deepEqual(uncheckedOf(r.refusals[0]), [{ ref: DOC, sha: p, members: [Q] }]);
  assert.deepEqual(r.materials.map((m) => [m.ref, m.included, m.obscured]), [[DOC, false, null], [DOC2, true, null]]);
  assert.deepEqual([photos.unchecked, photos.photos.map((x) => [x.sha, x.state, x.words])], [1, [[p, "unchecked", PHOTO_UNCHECKED_WORDS]]]);
  /* marked: carried as its labelled copy */
  const carriage = w.carriage;
  assert.ok(carriage, "the real case-carriage");
  const m1 = await carriage.obscureMark({ captureSha: p, areas: [{ rect: [0, 0, 4, 4], kind: "person" }], by: V("alice") });
  assert.equal(m1.ok, true, JSON.stringify(m1));
  const copy1 = m1.copy;
  assert.ok(copy1, "the mark's copy");
  ({ r, photos } = view());
  assert.deepEqual(r.refusals, []);
  assert.deepEqual(at(r.materials, 0).obscured, OB(copy1.sha256));
  assert.deepEqual(photos.photos.map((x) => [x.state, x.copy, x.words, x.marks?.length]), [["marked", copy1.sha256, OBSCURED_LABEL, 1]]);
  /* the only mark withdrawn: unchecked again, the withdrawal shown */
  const wd = await carriage.obscureMarkWithdraw({ captureSha: p, mark: String(m1.mark), reason: "it covered the wrong thing", by: V("bo") });
  assert.equal(wd.ok, true, JSON.stringify(wd));
  ({ r, photos } = view());
  assert.deepEqual(r.refusals.map((x) => x.reason), ["PHOTO_UNCHECKED"]);
  assert.deepEqual([at(r.materials, 0).obscured, at(photos.photos, 0).state, at(at(photos.photos, 0).marks ?? [], 0).withdrawn?.by], [null, "unchecked", V("bo")]);
  /* nothing to obscure: its copy, PUBLISHED_LABEL */
  const m2 = await carriage.obscureMark({ captureSha: p, areas: [], by: V("alice") });
  assert.equal(m2.ok, true, JSON.stringify(m2));
  const copy2 = m2.copy;
  assert.ok(copy2, "the mark's copy");
  ({ r, photos } = view());
  assert.deepEqual(r.refusals, []);
  assert.deepEqual(at(r.materials, 0).obscured, PUB(copy2.sha256));
  assert.deepEqual(photos.photos.map((x) => [x.state, x.words]), [["nothing_to_obscure", PUBLISHED_LABEL]]);
  /* a cover refused on a photo marked as having nothing to obscure */
  const p2 = w.doc(DOC3, {}, { name: "c1.png", text: "a second photo" });
  w.finding(Q2, [{ target: DOC3 }]);
  w.cover.refuse = "NOT_A_COVERABLE_FORMAT";
  const m3 = await carriage.obscureMark({ captureSha: p2, areas: [], by: V("alice") });
  const a3 = "state" in m3 ? m3 : null;
  assert.deepEqual([m3.ok, a3?.state, a3?.refused && a3.refused.code], [true, "nothing_to_obscure", "NOT_A_COVERABLE_FORMAT"]);
  const r2 = judged(w, [Q2]);
  assert.deepEqual(r2.refusals.map((x) => x.reason), ["PHOTO_NOT_COVERABLE"]);
  assert.deepEqual(notCoverableOf(r2.refusals[0]), [{ target: Q2, materials: [{ ref: DOC3, sha: p2, refused: "NOT_A_COVERABLE_FORMAT" }] }]);
  assert.deepEqual(w.cd.photosOf(r2.materials, w.roles([Q2]), V("alice")).photos.map((x) => x.words), [PHOTO_NOT_COVERABLE_WORDS]);
  void d;
});

test("R7 (K2541; DEC-185 (1)): the case document's body prints a material carried as its copy — a marked photo, a photo with nothing to obscure, a member document's cleaned copy — as travelling with the case, with its copy's fingerprint and its label word for word, never as NOT INCLUDED; a row without obscured prints as before", () => {
  const w = setup();
  const p = w.doc(DOC), n = w.doc(DOC2), m = w.doc(DOC3), d = w.doc(DOC4, {}, { indexed: false });
  w.marks.photo(p, { state: "marked", copy: COPY });
  w.marks.photo(n, { state: "nothing_to_obscure", copy: COPY2 });
  w.marks.document(m, { state: "copy", copy: "e".repeat(64), refused: null });
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: DOC3 }]);
  w.finding(Q2, [{ target: DOC4 }]);
  const reached = judged(w, [Q, Q2], [Q2]);
  assert.deepEqual(reached.refusals, []);
  const out = w.cd.disclosureBlocks({ reached, project: "PROJ-x", author: "alice", at: AT });
  const lines = carriesBodyLines(w.cd.methodOf(), out.materials, out.group);
  /** The body line of `ref`, which the test holds is printed. @param {string} ref */
  const line = (ref) => { const l = lines.find((x) => x.startsWith(`- ${ref},`)); assert.ok(l !== undefined, ref); return l; };
  /** @type {[string, string, string][]} each material, its copy and its label */
  const carried = [[DOC, COPY, OBSCURED_LABEL], [DOC2, COPY2, PUBLISHED_LABEL], [DOC3, "e".repeat(64), COPY_CLEANED_LABEL]];
  for (const [ref, copy, label] of carried) {
    assert.ok(line(ref).includes(word("case-disclosures.travels_case_copy", { copy, label: "" })), ref);
    assert.ok(line(ref).includes(word("case-disclosures.shown_label", { label })), ref);
    assert.equal(line(ref).includes(word("case-disclosures.included_fingerprint_origin")), false, ref);
  }
  /* negative control: supporting-only material not held whole, with no copy, is still NOT INCLUDED; a whole one travels whole */
  assert.ok(line(DOC4).includes(word("case-disclosures.included_fingerprint_origin")));
  const plain = carriesBodyLines(null, { rows: out.materials.rows.map((r) => ({ ...r, obscured: null })), attestations: [] }, null);
  assert.ok(plain.filter((l) => l.startsWith("- ")).every((l) => !l.includes("as its copy")), "no obscured, no copy words");
});
