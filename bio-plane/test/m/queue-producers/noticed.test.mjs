/* R52 (C69; re-walk CA60): one newer-capture item per (holder, target, newer version), not one per notice. The notices are
   reevaluation's real answer (its published fixture): holder Q has two legs on one target, both waiting on one newer capture;
   a second holder has a leg on that target, and a third holder a leg on another target whose newer version is changed. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world } from "./world.mjs";
import { noticesRead, noticesTwoVersions, noticesHiddenVersion } from "../reevaluation/fixtures.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { NoticesScene } from "../reevaluation/fixtures.mjs" */
/** @import { JsonValue } from "../../../src/queue-producers/index.mjs" */

/** A value read as a string, failing the test when it is not one. @param {unknown} v @param {string} what @returns {string} */
const str = (v, what) => { if (typeof v !== "string") assert.fail(what); return v; };
/** A member read as a list, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonValue[]} */
const list = (v, what) => { if (!Array.isArray(v)) assert.fail(what); return v; };

const real = noticesRead({ several: true });
const NEWER = "newer-capture-affects-reference";

/* the newer-capture items alice reads, the notices of a real answer each holder cites from PRJ-1 */
/** @param {NoticesScene} answer */
const itemsOf = (answer) => {
  const w = world({ reevaluation: { notices: () => ({ ok: true, limit: answer.limit, truncated: answer.truncated, notices: answer.notices }) } });
  w.member("alice"); w.bundle("PRJ-1", "project"); w.join("PRJ-1", "alice");
  for (const h of new Set(answer.notices.map((n) => n.holder))) { const holder = str(h, "a notice's holder"); w.bundle(holder, "inquiry"); w.cite("PRJ-1", holder); }
  return w.read("alice").items.filter((i) => i.kind === NEWER);
};
const items = () => itemsOf(real);
/** the notice ids a holder raised, least first @param {string} holder @returns {string[]} */
const legsOf = (holder) => real.notices.filter((n) => n.holder === holder).map((n) => str(n.notice, "a notice's id")).sort();
/** the least notice id a holder raised @param {string} holder */
const leastOf = (holder) => str(legsOf(holder)[0], `${holder} raised a notice`);
const holderQ = real.holder, holderQ2 = "INQ-2026-0002-q", holderQ3 = "INQ-2026-0003-q";

test("R52: the two legs of one holder on one target, both waiting on one newer capture, are one item, its id the least notice id and its basis naming both", () => {
  const got = items();
  assert.equal(got.length, 3, "three items for four notices: holder Q's two legs are one");
  const legs = legsOf(holderQ);
  assert.equal(legs.length, 2);
  const one = got.find((i) => list(i.basis.notices, `${i.id}: its notices`).includes(str(legs[0], "holder Q's least notice")));
  assert.ok(one, "holder Q's item");
  assert.equal(one.id, `FINDING::${NEWER}::${legs[0]}`);
  assert.deepEqual(one.basis.notices, legs);
});

test("R52: control: another holder's leg on that target, and a leg of a third holder on another target, are each another matter", () => {
  const got = items().map((i) => i.id).sort();
  const expected = [`FINDING::${NEWER}::${legsOf(holderQ)[0]}`, `FINDING::${NEWER}::${legsOf(holderQ2)[0]}`, `FINDING::${NEWER}::${legsOf(holderQ3)[0]}`].sort();
  assert.deepEqual(got, expected);
});

test("R52 (C69): a newer capture no one has graded reads as undetermined, and the two legs waiting on it are one item", () => {
  const one = items().find((i) => list(i.basis.notices, `${i.id}: its notices`).includes(leastOf(holderQ)));
  assert.ok(one, "holder Q's item");
  assert.equal(one.detail_key, `queue.${NEWER}.detail`);
  assert.ok(one.detail.includes(`read as ${word("queue.fill.grade.undetermined")}.`), one.detail);
});

test("R52 (G65): a newer version graded NOT_FOUND reads its grade through its row, not as a hole", () => {
  const other = items().find((i) => list(i.basis.notices, `${i.id}: its notices`).includes(leastOf(holderQ3)));
  assert.ok(other, "the third holder's item");
  assert.ok(other.detail.includes(word("queue.fill.grade.notfound")), other.detail);
  assert.ok(!other.detail.includes("read as ."), other.detail);
});

test("R52: a newer version of the same target is a new item: one holder's leg with two newer captures is two items, each naming its own notice and its own newer capture", () => {
  const two = noticesTwoVersions();
  const got = itemsOf(two);
  assert.equal(got.length, 2, "two notices, two newer versions: two items");
  assert.deepEqual(got.map((i) => i.id).sort(), two.notices.map((n) => `FINDING::${NEWER}::${n.notice}`).sort());
  assert.deepEqual(got.map((i) => i.subject.newer_capture).sort(), [...two.newer_captures].sort());
  for (const i of got) assert.deepEqual(i.basis.notices, [i.subject.id], "each stands for its own notice only");
});

test("R52: a notice whose newer version the viewer cannot see is its own matter: one item, its detail reading the unseen sentence and no grade", () => {
  const hidden = noticesHiddenVersion();
  const got = itemsOf(hidden);
  assert.equal(got.length, 1, "one notice, one item");
  const [n] = hidden.notices;
  const [item] = got;
  assert.ok(n && item, "the notice and its item");
  assert.equal(item.id, `FINDING::${NEWER}::${n.notice}`);
  assert.deepEqual(item.basis.notices, [n.notice]);
  assert.equal(item.subject.newer_capture, null, "the viewer is told no version");
  assert.equal(item.detail_key, `queue.${NEWER}.detail.unseen`);
});
