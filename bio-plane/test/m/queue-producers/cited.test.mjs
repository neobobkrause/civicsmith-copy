/* Watched cases at their publishers (R34, R35; N534, DEC-101 (3), DEC-116 item 8) at feedItems' interface.
   `reevaluation.citedCaseDependents` (its R33) and `case-import.watchItems` (its R20) are fakes answering in the shapes
   their requirements and code publish, filled per test; membership is real, so whether the watch's setter is still an
   active member (membership R68) and who the administrators are (its R86) are its own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso, dayWord } from "./world.mjs";
import { DOCKET_UNREADABLE } from "../../../src/docket/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { FeedAnswer, QueueItem, ItemAge, JsonValue, JsonRecord } from "../../../src/queue-producers/index.mjs" */
/** @import { LimitedPageArgs, ViewerArgs } from "./world.mjs" */

const DAY = 86400000;
/** @param {FeedAnswer} r @param {RegExp} re @returns {QueueItem[]} */
const ofKind = (r, re) => r.items.filter((i) => re.test(i.kind));
/** @param {FeedAnswer} r @param {RegExp} re @returns {string[]} */
const ids = (r, re) => ofKind(r, re).map((i) => i.id).sort();
const FORBIDDEN = /\b(obligation|condition|subject|bundle)s?\b/i;
/** The value, failing the test when there is none. @template T @param {T | undefined} x @param {string} what @returns {T} */
const found = (x, what) => { if (x === undefined) assert.fail(`not found: ${what}`); return x; };
/** A member as a string, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {string} */
const str = (v, what) => { if (typeof v !== "string") assert.fail(`${what} is not a string`); return v; };
/** A member as a record, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonRecord} */
const rec = (v, what) => {
  if (typeof v !== "object" || v === null || Array.isArray(v) || v instanceof Uint8Array || v instanceof ArrayBuffer) assert.fail(`${what} is not a record`);
  return v;
};
/* An age's reason, its milliseconds and its detail, each undefined where the age states none. */
/** @param {ItemAge} age @returns {string | undefined} */
const reasonOf = (age) => ("reason" in age ? age.reason : undefined);
/** @param {ItemAge} age @returns {number | undefined} */
const msOf = (age) => ("ms" in age ? age.ms : undefined);
/** @param {ItemAge} age @returns {string | undefined} */
const detailOf = (age) => ("detail" in age ? age.detail : undefined);

/* R34's world: alice joins PRJ-1, which cites INQ-1; INQ-2 is cited by PRJ-2. */
/** @param {(a: LimitedPageArgs) => unknown} entries */
function citedWorld(entries) {
  /** @type {LimitedPageArgs[]} */
  const asked = [];
  const w = world({ reevaluation: { citedCaseDependents: (a) => { asked.push(a); return entries(a); } } });
  w.member("alice");
  w.bundle("PRJ-1", "project"); w.bundle("PRJ-2", "project");
  w.bundle("INQ-1", "inquiry", { title: "Was the contract bid?" }); w.bundle("INQ-2", "inquiry");
  w.join("PRJ-1", "alice"); w.join("PRJ-2", "alice"); w.cite("PRJ-1", "INQ-1"); w.cite("PRJ-2", "INQ-2");
  return { w, asked };
}
const IMP = "a".repeat(64);
/** A move citedCaseDependents answers, `extra` set over it.
 *  @param {string} dependent @param {string} kind @param {number} seq @param {JsonRecord} [extra] @returns {JsonRecord} */
const move = (dependent, kind, seq, extra = {}) => ({ dependent, move: `IMM-${seq}`, import: IMP, group: "eastbay-watch",
  case: "CASE-7", kind, edition: kind === "edition" ? 3 : 2, seq, date: "2026-08-20", since: iso(NOW - 2 * DAY),
  ...(kind === "edition" ? { what_changed: "a finding was corrected" } : { reason: "a source was retracted" }),
  key_listed: true, taken_back: null, legs: [{ target: `imported:${IMP}:F-1@2`, ord: 0, cited_edition: 2 }],
  detail: "the publisher moved", ...extra });

test("R34 (reevaluation R33; DEC-101 (3)): FINDINGs cited-newer-edition and cited-edition-withdrawn, one per (dependent, move) citedCaseDependents answers, keyed FINDING::<kind>::<dependent>::<import>#<seq>, homed under the dependent's ancestors, naming group, case, cited edition, edition named and the quoted words", () => {
  const all = [
    move("INQ-1", "edition", 4),
    move("INQ-1", "withdrawal", 6, { key_listed: false, taken_back: { seq: 9, date: "2026-08-25" } }),
    move("INQ-2", "withdrawal", 5, { edition: "all", group: null, case: null, since: "not an instant" }),
    { ...move("INQ-2", "edition", 8), kind: "take-back" }];
  const { w, asked } = citedWorld((a) => a.after ? { ok: true, entries: all.slice(2), truncated: false, cursor: null }
    : { ok: true, entries: all.slice(0, 2), truncated: true, cursor: "INQ-1#IMM-6" });
  const r = w.read("alice");
  assert.deepEqual(asked.slice(0, 2), [{ after: null, limit: 200, viewer: "member:alice" }, { after: "INQ-1#IMM-6", limit: 200, viewer: "member:alice" }],
    "reevaluation's read, under the viewer (it withholds a hidden dependent and counts none), its cursor followed");
  assert.deepEqual(ids(r, /^cited-(newer-edition|edition-withdrawn)$/), [
    `FINDING::cited-edition-withdrawn::INQ-1::${IMP}#6`, `FINDING::cited-edition-withdrawn::INQ-2::${IMP}#5`,
    `FINDING::cited-newer-edition::INQ-1::${IMP}#4`], "by the move's kind; an entry that is no move is no item");
  const m = byId(r);
  const ne = found(m[`FINDING::cited-newer-edition::INQ-1::${IMP}#4`], "the newer edition"),
    wd = found(m[`FINDING::cited-edition-withdrawn::INQ-1::${IMP}#6`], "the withdrawn edition");
  const all2 = found(m[`FINDING::cited-edition-withdrawn::INQ-2::${IMP}#5`], "the case withdrawn whole");
  assert.deepEqual([ne.class, wd.class, all2.class], ["FINDING", "FINDING", "FINDING"]);
  assert.deepEqual(ne.subject, { kind: "bundle", id: "INQ-1", import: IMP, group: "eastbay-watch", case: "CASE-7", move: "IMM-4",
    seq: 4, cited_editions: [2], edition: 3 });
  assert.deepEqual(ne.case.ancestors.map((a) => [a.id, a.depth]), [["INQ-1", 0], ["PRJ-1", 1]], "homed under the dependent and its ancestors");
  assert.deepEqual(all2.case.ancestors.map((a) => a.id), ["INQ-2", "PRJ-2"]);
  assert.deepEqual(ne.options, [{ id: "opt", on: ["INQ-1"] }]);
  assert.deepEqual(ne.age, { state: "determined", since: iso(NOW - 2 * DAY), ms: 2 * DAY }, "aged from the cause's since");
  assert.equal(all2.age.state, "undetermined");
  // R43: the sentences by key: group, case, cited edition, edition named, the quoted words
  const both = word("queue.cited-case.both", { case: "CASE-7", group: "eastbay-watch" });
  const cited2 = word("queue.cited-editions.one", { list: "2" });
  const tail = word("queue.cited-docket.detail.tail"), dated = word("queue.cited-docket.detail.dated", { date: dayWord("2026-08-20") });
  assert.equal(ne.summary, word("queue.cited-newer-edition.summary", { name: "Was the contract bid?", cited: cited2, whose: both, edition: 3 }));
  assert.equal(ne.detail, [word("queue.cited-newer-edition.detail.numbered", { whose: both, edition: 3, cited: cited2 }), dated,
    word("queue.docket-entry.said.edition", { said: "a finding was corrected" }), tail].join(" "), "a listed key and no take-back are not remarked on");
  assert.deepEqual([ne.summary_key, ne.detail_key], ["queue.cited-newer-edition.summary", "queue.cited-newer-edition.detail.numbered"]);
  assert.equal(wd.summary, word("queue.cited-edition-withdrawn.summary", { name: "Was the contract bid?", cited: cited2, whose: both }));
  assert.equal(wd.detail, [word("queue.cited-edition-withdrawn.detail.numbered", { whose: both, edition: 2, cited: cited2 }), dated,
    word("queue.docket-entry.said.withdrawal", { said: "a source was retracted" }), word("queue.docket-entry.key-unlisted"),
    word("queue.docket-entry.taken-back.dated", { seq: 9, date: dayWord("2026-08-25") }), tail].join(" "), "key_listed false and the take-back are said");
  const none = word("queue.cited-case.none");
  assert.equal(all2.summary, word("queue.cited-edition-withdrawn.summary", { name: "INQ-2", cited: cited2, whose: none }), "group withheld: unnamed");
  assert.equal(all2.detail_key, "queue.cited-edition-withdrawn.detail.all");
  assert.equal(ne.basis.source, "reevaluation.citedCaseDependents"); assert.equal(ne.basis.what_changed, "a finding was corrected");
  assert.equal(wd.basis.reason, "a source was retracted"); assert.equal(wd.basis.key_listed, false);
  for (const it of [ne, wd, all2]) for (const s of [it.summary, it.detail, str(it.basis.detail, `${it.id}: the basis's detail`)]) assert.doesNotMatch(s, FORBIDDEN, s);
  // raised once: the same read twice is the same items; it leaves when the cause closes (the read no longer answers it)
  assert.deepEqual(ids(w.read("alice"), /^cited-/), ids(r, /^cited-/));
  w.fakes.reevaluation.citedCaseDependents = () => ({ ok: true, entries: all.slice(1, 2), truncated: false, cursor: null });
  assert.deepEqual(ids(w.read("alice"), /^cited-/), [`FINDING::cited-edition-withdrawn::INQ-1::${IMP}#6`]);
  // accepted work absent: nothing answered, nothing minted
  w.fakes.reevaluation.citedCaseDependents = () => ({ ok: true, entries: [], truncated: false, cursor: null, accepted_work_absent: true });
  assert.deepEqual(ids(w.read("alice"), /^cited-/), []);
  // at most 20 pages are followed, and a cut is stated on every item
  let n = 0;
  w.fakes.reevaluation.citedCaseDependents = () => { n += 1;
    return { ok: true, entries: [move("INQ-1", "edition", n)], truncated: true, cursor: `INQ-1#IMM-${n}` }; };
  const cut = ofKind(w.read("alice"), /^cited-/);
  assert.equal(n, 20); assert.equal(cut.length, 20); assert.ok(cut.every((i) => rec(i.basis.bound, `${i.id}: the basis's bound`).truncated === true));
});

/* R35's world: alice set the watch on IMP; ruth set one on IMP2 and was then revoked; ada the administrator; bob a member. */
/** @param {(a: ViewerArgs) => unknown} answer */
function watchWorld(answer) {
  /** @type {ViewerArgs[]} */
  const asked = [];
  const w = world({ caseImport: { watchItems: (a) => { asked.push(a); return answer(a); } } });
  w.member("ada", { role: "admin" }); w.member("alice"); w.member("bob"); w.member("ruth", { status: "revoked" });
  return { w, asked };
}
const IMP2 = "b".repeat(64);
/** The members every entry of a watch's answer opens with.
 *  @param {string} imp @param {string} set_by @param {number | null} seq @param {string | null} [seen_at] */
const head = (imp, set_by, seq, seen_at = iso(NOW - 5 * DAY)) => ({ import: imp, group: "eastbay-watch", case: imp === IMP ? "CASE-7" : "CASE-8",
  set_by, seq, seen_at });

test("R35 (case-import R20): the watch's items go to the member who set the watch, else (no longer active) the administrators, and nobody else; each item's subject the import, with no project home", () => {
  const answer = {
    entries: [
      { ...head(IMP, "alice", 1), kind: "edition", edition: 3, date: "2026-08-20", key_listed: true, move: true, what_changed: "a finding was corrected", taken_back: null },
      { ...head(IMP, "alice", 2), kind: "response", edition: 3, date: "2026-08-21", key_listed: false, move: false, taken_back: null },
      { ...head(IMP, "alice", 3), kind: "withdrawal", edition: "all", date: "2026-08-22", key_listed: true, move: true, reason: "retracted", taken_back: { seq: 4, date: "2026-08-23" } },
      { ...head(IMP2, "ruth", 1), kind: "reaction", edition: 1, date: "2026-08-24", key_listed: true, move: false, taken_back: null }],
    refused: [
      { ...head(IMP, "alice", 5, iso(NOW - 4 * DAY)), failed: "digest", detail: "the check failed" },
      { ...head(IMP, "alice", 5, iso(NOW - 6 * DAY)), failed: "signature", detail: "a second copy" },
      { ...head(IMP, "alice", null), failed: "form", detail: "no seq" }],
    unreadable: [{ import: IMP, group: "eastbay-watch", case: "CASE-7", set_by: "alice", docket: "https://x.example/?op=docketpublic",
                   sentence: DOCKET_UNREADABLE, reason: "not_json", at: iso(NOW - 3 * DAY) }] };
  const { w, asked } = watchWorld(() => answer);
  const KINDS = /^(followed-case-entry|cited-docket-entry-refused|cited-docket-unreadable)$/;
  const alice = w.read("alice");
  assert.deepEqual(asked.at(-1), { viewer: "member:alice" }, "case-import's read, under the viewer");
  assert.deepEqual(ids(alice, KINDS), [`CONDITION::cited-docket-unreadable::${IMP}`, `FINDING::cited-docket-entry-refused::${IMP}#5`,
    `FINDING::cited-docket-entry-refused::${IMP}#unnumbered`, `FINDING::followed-case-entry::${IMP}#1`,
    `FINDING::followed-case-entry::${IMP}#2`, `FINDING::followed-case-entry::${IMP}#3`],
    "every verified entry seen, a move or not; each refused entry; the unreadable watch");
  assert.deepEqual(ids(w.read("ada"), KINDS), [`FINDING::followed-case-entry::${IMP2}#1`], "a setter no longer active: the administrators");
  assert.deepEqual(ids(w.read("bob"), KINDS), [], "nobody else");
  assert.deepEqual(ids(w.read(null, "class:admin"), KINDS), [], "a caller with no member is none of them");
  const m = byId(alice);
  const e1 = found(m[`FINDING::followed-case-entry::${IMP}#1`], "entry 1"), e2 = found(m[`FINDING::followed-case-entry::${IMP}#2`], "entry 2"),
    e3 = found(m[`FINDING::followed-case-entry::${IMP}#3`], "entry 3");
  for (const it of [e1, e2, e3, found(m[`FINDING::cited-docket-entry-refused::${IMP}#5`], "the refused entry"),
                    found(m[`CONDITION::cited-docket-unreadable::${IMP}`], "the unreadable watch")]) {
    assert.deepEqual(it.subject, { kind: "import", id: IMP, group: "eastbay-watch", case: "CASE-7" }, it.id);
    assert.deepEqual(it.case.ancestors, [], `${it.id}: no project home`); assert.equal(it.case.ungrouped, true);
    assert.deepEqual(it.recipients, ["alice"]); assert.equal(it.basis.recipients_rule, "watch_setter");
    assert.equal(it.basis.source, "case-import.watchItems");
    for (const s of [it.summary, it.detail, str(it.basis.detail, `${it.id}: the basis's detail`), ...it.options.map((o) => str(o.label, `${it.id}: an option's label`))])
      assert.doesNotMatch(s, FORBIDDEN, `${it.id}: "${s}"`);
  }
  assert.equal(found(byId(w.read("ada"))[`FINDING::followed-case-entry::${IMP2}#1`], "ruth's watch's entry").basis.recipients_rule, "administrators");
  // followed-case-entry (R43): kind, edition, date, key_listed by key; a move's words quoted
  assert.equal(e1.class, "FINDING");
  const watched = word("queue.cited-case.both", { case: "CASE-7", group: "eastbay-watch" });
  assert.equal(e1.summary, word("queue.followed-case-entry.summary.edition", { whose: watched, edition: 3 }));
  assert.equal(e1.detail, [word("queue.followed-case-entry.detail", { seq: 1 }), word("queue.followed-case-entry.detail.date", { date: dayWord("2026-08-20") }),
    word("queue.followed-case-entry.detail.keyed"), word("queue.docket-entry.said.edition", { said: "a finding was corrected" }),
    word("queue.followed-case-entry.detail.moves")].join(" "));
  assert.equal(e2.summary, word("queue.followed-case-entry.summary.other", { whose: watched }));
  assert.equal(e2.detail, [word("queue.followed-case-entry.detail", { seq: 2 }), word("queue.followed-case-entry.detail.date", { date: dayWord("2026-08-21") }),
    word("queue.followed-case-entry.detail.unkeyed"), word("queue.followed-case-entry.detail.nomoves")].join(" "));
  assert.equal(e3.summary, word("queue.followed-case-entry.summary.withdrawal.all", { whose: watched }));
  assert.equal(e3.detail, [word("queue.followed-case-entry.detail", { seq: 3 }), word("queue.followed-case-entry.detail.date", { date: dayWord("2026-08-22") }),
    word("queue.followed-case-entry.detail.keyed"), word("queue.docket-entry.said.withdrawal", { said: "retracted" }),
    word("queue.docket-entry.taken-back.dated", { seq: 4, date: dayWord("2026-08-23") }), word("queue.followed-case-entry.detail.moves")].join(" "));
  assert.deepEqual([e2.basis.entry_kind, e2.basis.move, e2.basis.key_listed], ["response", false, false]);
  // refused: the check failed named, the copies of one seq one item
  const rf = found(m[`FINDING::cited-docket-entry-refused::${IMP}#5`], "the refused entry");
  assert.equal(rf.class, "FINDING");
  assert.deepEqual(rf.basis.failed, ["digest", "signature"]);
  assert.equal(rf.detail, word("queue.cited-docket-entry-refused.detail.other", { seq: 5, checks: `${word("queue.fill.check.digest")}, ${word("queue.fill.check.signature")}` }));
  assert.equal(rf.summary, word("queue.cited-docket-entry-refused.summary", { whose: watched }));
  assert.equal(found(m[`FINDING::cited-docket-entry-refused::${IMP}#unnumbered`], "the unnumbered refused entry").detail,
    word("queue.cited-docket-entry-refused.detail.unnumbered.one", { checks: word("queue.fill.check.form") }));
  // unreadable: a CONDITION opening with docket's sentence, its reason and instant, aged from the read
  const un = found(m[`CONDITION::cited-docket-unreadable::${IMP}`], "the unreadable watch");
  assert.equal(un.class, "CONDITION");
  assert.equal(un.summary, word("queue.cited-docket-unreadable.summary", { whose: watched }));
  assert.equal(un.detail, [word("queue.cited-docket-unreadable.detail"), word("queue.cited-docket-unreadable.detail.reason", { reason: word("queue.fill.reason.not_json") }),
    word("queue.cited-docket-unreadable.detail.at", { date: dayWord("2026-08-29") })].join(" "));
  assert.equal(un.basis.sentence, DOCKET_UNREADABLE, "docket's own sentence stays on the basis");
  assert.equal(DOCKET_UNREADABLE, word("docket.read_publisher_docket"));
  assert.deepEqual(un.age, { state: "determined", since: iso(NOW - 3 * DAY), ms: 3 * DAY });
  assert.deepEqual(un.options.map((o) => o.id), ["importwatch", "importunwatch"], "R12: a member's act changes it");
  assert.deepEqual(e1.options.map((o) => o.id), ["importedcase"]);
  // raised once: the same read twice is the same items; the unreadable leaves when a read succeeds or the watch ends
  assert.deepEqual(ids(w.read("alice"), KINDS), ids(alice, KINDS));
  answer.unreadable = [];
  assert.ok(!ids(w.read("alice"), KINDS).some((id) => id.startsWith("CONDITION::")));
  // a viewer case-import answers empty yields nothing
  w.fakes.caseImport.watchItems = () => ({ entries: [], refused: [], unreadable: [] });
  assert.deepEqual(ids(w.read("alice"), KINDS), []);
});

test("R35, R34 (K1339, K1366 F1): a verified entry that is not a publisher move reaches only the watch's setter, never as a cause of re-evaluation", () => {
  const { w } = watchWorld(() => ({ entries: [{ ...head(IMP, "alice", 2), kind: "response", edition: 3, date: "2026-08-21",
    key_listed: true, move: false, taken_back: null }], refused: [], unreadable: [] }));
  w.bundle("INQ-1", "inquiry"); w.bundle("PRJ-1", "project"); w.join("PRJ-1", "bob"); w.cite("PRJ-1", "INQ-1");
  /* reevaluation answers no move for a response: R34 mints nothing; only R35's item, alice's alone */
  for (const who of ["alice", "bob", "ada"]) {
    const r = w.read(who);
    assert.deepEqual(ids(r, /^cited-(newer-edition|edition-withdrawn)$/), [], `${who}: no re-evaluation item`);
  }
  assert.deepEqual(ids(w.read("alice"), /^followed-case-entry$/), [`FINDING::followed-case-entry::${IMP}#2`]);
  assert.deepEqual(ids(w.read("bob"), /^followed-case-entry$/), []);
});

test("R35 (N546; case-import R20's seen_at, K1419): each entry's item ages from the instant this copy read it, never the publisher's date nor this read's clock; a refused entry's copies age from the first read; unreadable seen_at is undetermined", () => {
  const answer = {
    entries: [
      { ...head(IMP, "alice", 1, iso(NOW - 2 * DAY)), kind: "edition", edition: 3, date: "2026-08-20", key_listed: true, move: true, what_changed: "w", taken_back: null },
      { ...head(IMP, "alice", 2, iso(NOW - 7 * DAY)), kind: "response", edition: 3, date: "2026-08-21", key_listed: true, move: false, taken_back: null },
      /* a later read seeing seq 2 again under a replaced watch: one item, aged from the first read */
      { ...head(IMP, "alice", 2, iso(NOW - DAY)), kind: "response", edition: 3, date: "2026-08-21", key_listed: true, move: false, taken_back: null },
      { ...head(IMP, "alice", 3, null), kind: "reaction", edition: 3, date: "2026-08-22", key_listed: true, move: false, taken_back: null },
      { ...head(IMP, "alice", 4, "not an instant"), kind: "disclosure", edition: 3, date: "2026-08-23", key_listed: true, move: false, taken_back: null }],
    refused: [
      { ...head(IMP, "alice", 5, iso(NOW - 3 * DAY)), failed: "digest", detail: "a" },
      { ...head(IMP, "alice", 5, iso(NOW - 9 * DAY)), failed: "signature", detail: "b" },
      { ...head(IMP, "alice", 5, null), failed: "chain", detail: "c" },
      { ...head(IMP, "alice", 6, null), failed: "digest", detail: "d" },
      { ...head(IMP, "alice", 7, null), failed: "digest", detail: "e" },
      { ...head(IMP, "alice", 7, iso(NOW - 8 * DAY)), failed: "signature", detail: "f" }],
    unreadable: [] };
  const { w } = watchWorld(() => answer);
  const m = byId(w.read("alice"));
  /** @param {number} seq @returns {QueueItem} */
  const f = (seq) => found(m[`FINDING::followed-case-entry::${IMP}#${seq}`], `entry ${seq}`);
  /** @param {number} seq @returns {QueueItem} */
  const rf = (seq) => found(m[`FINDING::cited-docket-entry-refused::${IMP}#${seq}`], `refused entry ${seq}`);
  assert.deepEqual(f(1).age, { state: "determined", since: iso(NOW - 2 * DAY), ms: 2 * DAY }, "from seen_at, not the publisher's date 2026-08-20");
  assert.equal(f(1).basis.seen_at, iso(NOW - 2 * DAY));
  assert.deepEqual(f(2).age, { state: "determined", since: iso(NOW - 7 * DAY), ms: 7 * DAY }, "the first read that saw it");
  for (const seq of [3, 4]) {
    assert.deepEqual([f(seq).age.state, reasonOf(f(seq).age)], ["undetermined", "no_seen_instant"], `seq ${seq}: never this read's clock`);
    assert.ok(!("since" in f(seq).age) && !("ms" in f(seq).age));
  }
  assert.deepEqual(rf(5).age, { state: "determined", since: iso(NOW - 9 * DAY), ms: 9 * DAY }, "a refused entry's copies: from the first read");
  assert.equal(rf(5).basis.seen_at, iso(NOW - 9 * DAY));
  assert.deepEqual(rf(5).basis.failed, ["digest", "signature", "chain"]);
  assert.deepEqual([rf(6).age.state, reasonOf(rf(6).age)], ["undetermined", "no_seen_instant"]);
  assert.deepEqual(rf(7).age, { state: "determined", since: iso(NOW - 8 * DAY), ms: 8 * DAY }, "an undated copy first, a dated one later: the dated one");
  /* the age is the read's instant less seen_at, so a later read is older by exactly the interval, and the item the same */
  const later = byId(w.read("alice", "member:alice", { now: NOW + DAY }));
  assert.equal(msOf(found(later[`FINDING::followed-case-entry::${IMP}#1`], "entry 1, read later").age), 3 * DAY);
  assert.equal(msOf(found(later[`FINDING::cited-docket-entry-refused::${IMP}#5`], "refused entry 5, read later").age), 10 * DAY);
  for (const it of [f(1), f(3), rf(5), rf(6)]) assert.doesNotMatch(detailOf(it.age) || "", /\b(obligation|condition|subject|bundle)s?\b/i);
});
