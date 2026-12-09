/* R6: dated waits come round, over the real `inquiry` (its R54–R56), on inquiry's own test world, the profile's zone
   America/Los_Angeles (UTC-7 in October: 07:00Z is the local midnight). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, inquiryMd, V } from "../inquiry/fixture.mjs";
import { producers, fresh, reader, ofKind, sentences, snapshot, notHintFailures, dayOn } from "./fixture.mjs";
import { WAIT_LOOK, HINT_MARK } from "../../../src/notice-producers/index.mjs";
import { WORDS } from "../ai-use/fixture.mjs";
/** @import { NoticeFills } from "../../../src/notice-producers/index.mjs" */

/* `words.json`'s sentence of `key`, its placeholders filled (a key the file lacks fails here) */
/** @param {string} key @param {NoticeFills | {readonly [name: string]: unknown}} [fills] @returns {string} */
const say = (key, fills = {}) => {
  const sentence = WORDS[key];
  assert.ok(typeof sentence === "string", `${key} is in words.json`);
  return sentence.replace(/\{([A-Za-z_]+)\}/g, (m, k) => (k in fills ? String(fills[k]) : m));
};

const Q = "INQ-2026-0701-q", R = "INQ-2026-0702-r";
const KIND = "inquiry-recheck-due";
const LA = () => ({ time_zone: { value: "America/Los_Angeles" } });
/** A wait as the inquiry's front matter writes it. @typedef {{text: string, description?: string | null, date?: string}} TestWait */
/** @param {TestWait[]} list */
const trig = (list) => ["recheck_triggers:", ...list.flatMap((t) => [`  - text: "${t.text}"`,
  `    description: "${t.description ?? "from the clerk"}"`, ...(t.date ? [`    date: "${t.date}"`] : [])])];
/** @param {string} id @param {TestWait[]} list */
const doc = (id, list) => inquiryMd(id, { extra: trig(list) });

function setup() {
  const w = world({ view: LA });
  w.member("alice"); w.member("bob");
  w.promote(Q, doc(Q, [{ text: "records reply", description: "from the city clerk", date: "2026-10-10" }]), null, { author: V("alice") });
  const n = producers(w.host, { membership: w.membership, inquiry: w.k });
  return { w, ...reader(n) };
}

test("R6: a wait due on the local day is one OBLIGATION inquiry-recheck-due, keyed by inquiry and date, to the member who set it and to nobody else; waiting before its local day", () => {
  const { read } = setup();
  assert.deepEqual(ofKind(read("alice", { now: "2026-10-10T06:59:59Z" }), KIND), [], "23:59:59 on the 9th, local");
  const items = ofKind(read("alice", { now: "2026-10-10T07:00:00Z" }), KIND);
  assert.equal(items.length, 1);
  const it = items[0];
  assert.ok(it);
  assert.equal(it.id, `OBLIGATION::${KIND}::${Q}::2026-10-10`);
  assert.equal(it.class, "OBLIGATION");
  assert.equal(it.due, "2026-10-10");
  assert.deepEqual(it.recipients, ["alice"]);
  assert.equal(it.subject.kind, "inquiry");
  assert.equal(it.subject.id, Q);
  assert.deepEqual(it.case.ancestors.map((a) => a.id), [Q]);
  for (const m of ["bob", null]) assert.deepEqual(ofKind(read(m, { now: "2026-10-11T00:00:00Z" }), KIND), [], String(m));
});

test("R6 R20: it names what is awaited, from whom and by when (DEC-98), in queue.inquiry-recheck-due.summary's and .detail's words: {question} the inquiry's title, {what} the wait's text, {who} its description (its own leading \"from\" left to the sentence), {date} its day by date.daymonth", () => {
  const { w, read } = setup();
  const it = ofKind(read("alice", { now: "2026-10-11T00:00:00Z" }), KIND)[0];
  assert.ok(it);
  const title = [...w.st.sql.exec(`SELECT title FROM bundles WHERE bundle_id=?`, Q)][0]?.title;
  const fills = { question: title ?? Q, what: "records reply", who: "the city clerk", date: say("date.daymonth", { day: "10", month: say("date.month.october") }) };
  assert.equal(it.summary_key, "queue.inquiry-recheck-due.summary");
  assert.equal(it.detail_key, "queue.inquiry-recheck-due.detail");
  assert.deepEqual(it.fills, fills);
  assert.equal(it.summary, say("queue.inquiry-recheck-due.summary", fills));
  assert.equal(it.detail, say("queue.inquiry-recheck-due.detail", fills));
  assert.ok(it.detail.includes(`: records reply, from the city clerk, by ${dayOn(10, "october")}.`));
  assert.doesNotMatch(it.detail, /from from/, "control: the description's own \"from\" is not said twice");
  assert.ok(!/\{/.test(it.summary + it.detail), "every placeholder filled");
  assert.deepEqual(it.subject.waits?.map((x) => [x.index, x.text, x.description]), [[0, "records reply", "from the city clerk"]]);
  for (const s of sentences(it)) assert.doesNotMatch(s, /\bobligation\b/i, s);
  assert.equal(it.options[0]?.id, WAIT_LOOK.id);
});

test("R6: raised once; it leaves when its setter records a look, sets a new date or removes the wait, or the inquiry concludes", () => {
  const { w, read } = setup();
  const at = "2026-10-11T00:00:00Z";
  assert.deepEqual(ofKind(read("alice", { now: at }), KIND).map((i) => i.id), ofKind(read("alice", { now: at }), KIND).map((i) => i.id));
  const before = snapshot((q) => w.st.sql.exec(q));
  read("alice", { now: at });
  assert.deepEqual(snapshot((q) => w.st.sql.exec(q)), before, "the read writes nothing");
  assert.equal(w.k.waitLook({ inquiry: Q, index: 0, by: V("alice") }).ok, true);
  assert.deepEqual(ofKind(read("alice", { now: at }), KIND), [], "looked");
  /* a new date: the old item leaves, a new one comes when that day does */
  w.promote(R, doc(R, [{ text: "agenda out", date: "2026-10-10" }]), null, { author: V("alice") });
  assert.equal(ofKind(read("alice", { now: at }), KIND).length, 1);
  w.promote(R, doc(R, [{ text: "agenda out", date: "2026-10-20" }]), undefined, { author: V("alice") });
  assert.deepEqual(ofKind(read("alice", { now: at }), KIND), [], "re-dated");
  assert.deepEqual(ofKind(read("alice", { now: "2026-10-20T07:00:00Z" }), KIND).map((i) => i.id), [`OBLIGATION::${KIND}::${R}::2026-10-20`]);
  w.promote(R, doc(R, []), undefined, { author: V("alice") });
  assert.deepEqual(ofKind(read("alice", { now: "2026-10-20T07:00:00Z" }), KIND), [], "removed");
  w.promote(R, doc(R, [{ text: "x", date: "2026-10-10" }]), undefined, { author: V("alice") });
  w.st.sql.exec(`UPDATE bundles SET current_state='concluded' WHERE bundle_id=?`, R);
  assert.deepEqual(ofKind(read("alice", { now: at }), KIND), [], "concluded");
});

test("R6: an inquiry the viewer may not see raises nothing", () => {
  const { w, read } = setup();
  const P = w.project("Bob's own", "bob");
  w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, P, Q);
  assert.deepEqual(ofKind(read("alice", { now: "2026-10-11T00:00:00Z" }), KIND), []);
});

test("R6: its age runs from the start of the wait's local day in inquiry's zone, never the UTC midnight (K1444 (iii), K1688): west of UTC, at the day boundary", () => {
  const { read } = setup();
  const at = (/** @type {string} */ now) => { const it = ofKind(read("alice", { now }), KIND)[0]; assert.ok(it); return it.age; };
  /** @param {string} now @returns {number} */
  const msAt = (now) => { const age = at(now); assert.ok(age.state === "determined", JSON.stringify(age)); return age.ms; };
  assert.deepEqual(at("2026-10-10T07:00:00Z"), { state: "determined", since: "2026-10-10", ms: 0 }, "local midnight in Los Angeles");
  assert.equal(msAt("2026-10-10T08:00:00Z"), 3_600_000, "one hour, not the eight a UTC midnight would give");
  assert.equal(msAt("2026-10-11T07:00:00Z"), 86_400_000);
});

test("R6: with no zone in inquiry's answer, the age is undetermined, never computed on the UTC day", async () => {
  const { w } = setup();
  const { fresh } = await import("./fixture.mjs");
  const n = fresh(w.host, { membership: w.membership, inquiry: { datedWaits: (/** @type {{member?: unknown}} */ { member }) => ({ ok: true, member, zone: null,
    waits: [{ inquiry: Q, index: 0, text: "records reply", description: "from the clerk", date: "2026-10-10", set_by: member, state: "due" }] }) } });
  const it = ofKind(reader(n).read("alice", { now: "2026-10-11T00:00:00Z" }), KIND)[0];
  assert.ok(it);
  assert.equal(it.age.state, "undetermined");
  assert.equal(it.age.reason, "no_zone");
  assert.equal(it.due, "2026-10-10");
});

test("R11: a dated wait's to-do is no hint: it carries no \"Hint · machine work\" mark and never calls itself a hint or a signal", () => {
  const { read } = setup();
  const items = ofKind(read("alice", { now: "2026-10-11T00:00:00Z" }), KIND);
  assert.equal(items.length, 1);
  const [it] = items;
  assert.ok(it);
  assert.deepEqual(notHintFailures(it, HINT_MARK), []);
});

test("R20 R6: a wait due on a day of last year names its year (date.daymonthyear); several waits on one day are one item naming each; control: a wait with no description names its text as from whom", async () => {
  const { w } = setup();
  const { fresh } = await import("./fixture.mjs");
  const waits = (/** @type {unknown} */ member) => [{ inquiry: Q, index: 0, text: "records reply", description: "from the city clerk", date: "2025-12-30", set_by: member, state: "due" },
                             { inquiry: Q, index: 1, text: "the vote count", description: "the council's secretary", date: "2025-12-30", set_by: member, state: "due" },
                             { inquiry: R, index: 0, text: "agenda out", description: null, date: "2026-10-10", set_by: member, state: "due" }];
  const n = fresh(w.host, { membership: w.membership, inquiry: { datedWaits: (/** @type {{member?: unknown}} */ { member }) => ({ ok: true, member, zone: "America/Los_Angeles", waits: waits(member) }) } });
  const got = Object.fromEntries(ofKind(reader(n).read("alice", { now: "2026-10-11T00:00:00Z" }), KIND).map((i) => [i.subject.id, i]));
  assert.equal(got[Q].fills.date, say("date.daymonthyear", { day: "30", month: say("date.month.december"), year: "2025" }));
  assert.equal(got[Q].fills.what, "records reply; the vote count");
  assert.equal(got[Q].fills.who, "the city clerk; the council's secretary");
  assert.equal(got[Q].detail, say("queue.inquiry-recheck-due.detail", got[Q].fills));
  assert.equal(got[R].fills.date, dayOn(10, "october"), "control: this year's day names no year");
  assert.equal(got[R].fills.who, "agenda out");
});

test("R26 (T51; N889; DEC-340) R6 writes no day as ISO text: a wait's day names its month and day and its year when it is last year's", () => {
  const { w } = setup();
  const waits = [{ inquiry: Q, index: 0, text: "records reply", description: "from the city clerk", date: "2025-12-30", set_by: "alice", state: "due" }];
  const n = fresh(w.host, { membership: w.membership, inquiry: { datedWaits: (/** @type {{member?: unknown}} */ { member }) => ({ ok: true, member, zone: "America/Los_Angeles", waits }) } });
  const [it] = ofKind(reader(n).read("alice", { now: "2026-10-11T00:00:00Z" }), KIND);
  assert.ok(it);
  assert.doesNotMatch(it.summary + it.detail, /\d{4}-\d{2}-\d{2}/, "no ISO day");
  assert.ok(it.detail.includes(dayOn(30, "december", 2025)), "last year's day names its year");
});
