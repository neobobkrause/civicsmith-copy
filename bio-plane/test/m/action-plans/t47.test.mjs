/* action-plans T47 (T47-43): R19's date checks judged on the plan's local day, undetermined with no zone held (R48; N964;
   K1444 (iii)); C-124.63's words read by key from DEC-199's sentence, for both of R42's arms (R49; N963, N992); a closed
   plan's read names its closing instant `closed.at` (R50; N966). Each has its control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seeded, opened, option, choose, V, ms, OFFICE, FIRST, present } from "./fixture.mjs";
import { ACTION_PLAN_CHECKS, PLAN_WORDS } from "../../../src/action-plans/index.mjs";
import { isObj, isList } from "../../../src/action-plans/values.mjs";
/** @import { Seeded } from "./fixture.mjs" */
/** @import { Answer, PlanRead, OptionStarted, StartPreview, OptionStartArgs, Refusal, RelayedRefusal } from "../../../src/action-plans/index.mjs" */

/** A refusal's code, or its reason where it has none, as `r.code ?? r.reason` reads them (absent, it throws the
 *  TypeError that read throws). @param {object | null | undefined} r @returns {unknown} */
const code = (r) => {
  const a = present(r, "code");
  return ("code" in a ? a.code : undefined) ?? ("reason" in a ? a.reason : undefined);
};
/** An act's answer the test expects landed, narrowed to its success; it fails, naming the answer, where the act refused.
 *  @template {{ok: true}} T @param {Answer<T>} r @returns {T} */
const landed = (r) => (r.ok === true ? r : assert.fail(`refused: ${JSON.stringify(r)}`));
/** An act's answer the test expects refused, narrowed to the refusal; it fails, naming the answer, where the act landed.
 *  @template {{ok: true}} T @param {T | Refusal | RelayedRefusal} r @returns {Refusal | RelayedRefusal} */
const refused = (r) => (r.ok === false ? r : assert.fail(`not refused: ${JSON.stringify(r)}`));
/** A preview the test expects answered, narrowed to the preview; it fails, naming the answer, where it was not.
 *  @param {Answer<OptionStarted | StartPreview> | null} r @returns {StartPreview} */
const previewed = (r) => (r && r.ok === true && "preview" in r ? r : assert.fail(`no preview: ${JSON.stringify(r)}`));
/* words.json, setup-words' file, read by path (S5: it waits on setup-words' accessor): its list of words. */
/** @param {unknown} file @returns {readonly unknown[]} */
const wordsOf = (file) => {
  const words = isObj(file) ? file.words : undefined;
  return isList(words) ? words : assert.fail("words.json holds no list of words");
};
/** A word of words.json as an entry, its key to its English; none where it has no key. @param {unknown} w @returns {[string, unknown][]} */
const entryOf = (w) => (isObj(w) && typeof w.key === "string" ? [[w.key, w.en]] : []);
const WORDS = Object.fromEntries(
  wordsOf(JSON.parse(await readFile(new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8")))
    .flatMap(entryOf));
/** The plan as bob reads it at `nowMs`, which the test expects read. @param {Seeded} w @param {number} [nowMs] */
const read = (w, nowMs) => landed(w.ap.planRead({ id: w.PL, viewer: V("bob"), nowMs }));
/** @param {PlanRead} r @param {string} check */
const of = (r, check) => r.checks.filter((c) => c.check === check);
/* K5292: the team's stated zone governs, so a zone other than the profile's is the team's own; none held is no stated zone, no profile and no place. */
/** @param {Seeded} w */
const TOKYO = (w) => w.record.setSetting("team_time_zone", "Asia/Tokyo", "test");
/** @param {Seeded} w */
const NONE = (w) => { w.record.setSetting("team_time_zone", "", "test"); w.record.setSetting("jurisdiction_profiles", [], "test"); w.actions.place = () => null; };

test("R48: date_past compares a pending option's regulated date with the plan's local day of the read's instant, never the UTC day, in a zone west and east of UTC; with no zone held it is answered undetermined with its reason", () => {
  /* the test profile's zone, America/Halifax: on 15 October 2026, local midnight is 03:00 UTC */
  const w = seeded();
  opened(w);
  const o = option(w, { dates: [{ date: "2026-10-14", basis: "the order" }] });
  const west = read(w, ms("2026-10-15T02:30:00Z"));
  assert.deepEqual(of(west, "date_past"), [], "the UTC day is the 15th, the plan's local day still the 14th: a deadline is met by anything on its day");
  const after = of(read(w, ms("2026-10-15T03:00:00Z")), "date_past");
  assert.deepEqual(after.map((c) => [c.option, c.date, c.state ?? null]), [[o, "2026-10-14", null]], "control: on the local day after, it is past");
  assert.match(present(after[0], "says").says, /has passed \(the order\)/);
  /* the reverse: a zone east of UTC, where the local day has begun before the UTC day */
  TOKYO(w);
  assert.equal(of(read(w, ms("2026-10-14T15:00:00Z")), "date_past").length, 1, "the local day is the 15th, the UTC day still the 14th");
  assert.deepEqual(of(read(w, ms("2026-10-14T14:59:59Z")), "date_past"), [], "control: a second before local midnight");
  /* no zone held: undetermined with its reason, never computed on the UTC day and never left out */
  NONE(w);
  for (const at of ["2026-10-01T12:00:00Z", "2027-06-01T12:00:00Z"]) {
    const none = of(read(w, ms(at)), "date_past");
    assert.equal(none.length, 1, at);
    const first = present(none[0], "option");
    assert.deepEqual([first.option, first.date, first.state], [o, "2026-10-14", "undetermined"], at);
    assert.match(first.says, /no time zone is held/);
    assert.doesNotMatch(first.says, /has passed \(/);
  }
  /* control: every other check is unchanged, and an option not pending (declined) is asked nothing either way */
  assert.equal(w.ap.optionDispose({ plan: w.PL, options: [o], disposition: "declined", reason: "Too late", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.deepEqual(read(w, ms("2027-06-01T12:00:00Z")).checks, []);
  const w2 = seeded({ profiles: null });
  opened(w2);
  option(w2, { dates: [{ date: "2026-09-01", basis: "the order" }] });
  assert.deepEqual(of(read(w2, ms("2027-06-01T12:00:00Z")), "date_past").map((c) => c.state), ["undetermined"], "no profile, no zone");
});

test("R48: date_before_phase compares a regulated date with the plan's local day on which its phase can start, never the UTC day; with no zone held it is answered undetermined with its reason", () => {
  const w = seeded();
  opened(w);
  const on = option(w, { dates: [{ date: "2026-10-14", basis: "the statute" }] });
  const before = option(w, { dates: [{ date: "2026-10-13", basis: "the statute" }] });
  choose(w, [on, before]);
  /* the scenario is set at an instant whose UTC day is the 15th and whose Halifax day is the 14th: its plan_start phase can
     start then */
  w.clock.now = "2026-10-15T02:00:00Z";
  const phases = [{ id: "a", name: "A", options: [on, before], starts: "plan_start", checkpoint: { after_days: 3 },
                    branches: { met: "b", not_met: "b" } },
                  { id: "b", name: "B", options: [], starts: { after: "a" } }];
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "S", phases, author: V("bob"), viewer: V("bob") }).ok, true);
  const at = ms("2026-10-15T02:30:00Z");
  const found = of(read(w, at), "date_before_phase");
  assert.deepEqual(found.map((c) => [c.option, c.date, c.state ?? null]), [[before, "2026-10-13", null]],
    "the 14th is the phase's local start day, so only the 13th falls before it");
  assert.match(present(found[0], "says").says, /falls before phase a can start \(2026-10-14\)/);
  /* control: in a zone east of UTC the same instant's local day is the 15th, and both fall before it */
  TOKYO(w);
  assert.deepEqual(of(read(w, at), "date_before_phase").map((c) => c.option).sort(), [on, before].sort());
  /* no zone held: each is answered undetermined with its reason */
  NONE(w);
  const none = of(read(w, at), "date_before_phase");
  assert.deepEqual(none.map((c) => [c.option, c.state]).sort(), [[on, "undetermined"], [before, "undetermined"]].sort());
  for (const c of none) { assert.equal(c.phase, "a"); assert.match(c.says, /no time zone is held/); }
  /* control: a scenario set aside is not checked (R39), zone or none */
  assert.equal(w.ap.scenarioSetAside({ plan: w.PL, scenario: 1, reason: "Not now", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.deepEqual(of(read(w, at), "date_before_phase"), []);
});

test("R49: C-124.63 DOCUMENT_FIRST_NO_REASON is the one code for an absent and a malformed why_first, its translation words.json's refusal.DOCUMENT_FIRST_NO_REASON read by key (DEC-199's sentence); code, number and where unmoved", () => {
  const key = "refusal.DOCUMENT_FIRST_NO_REASON";
  assert.equal(typeof WORDS[key], "string", "words.json holds it");
  assert.equal(PLAN_WORDS[key], WORDS[key], "held by key, verbatim");
  const row = ACTION_PLAN_CHECKS.DOCUMENT_FIRST_NO_REASON;
  assert.deepEqual([row.check, row.where, row.translation], ["C-124.63", "src/action-plans/index.mjs optionStart > is-document-first", WORDS[key]]);
  /* answered so at the interface, for each arm */
  const w = seeded();
  opened(w);
  const out = option(w, { addressee: OFFICE });
  choose(w, [out]);
  const start = (/** @type {OptionStartArgs} */ extra = {}) => w.ap.optionStart({ plan: w.PL, option: out, kind: "other", author: V("bob"), viewer: V("bob"), ...extra });
  /** @type {{[arm: string]: Answer<OptionStarted | StartPreview> | null}} each arm's answer */
  const arms = { absent: start(), empty: start({ why_first: "" }), over: start({ why_first: "x".repeat(501) }),
                 quote: start({ why_first: 'a "q"' }), backslash: start({ why_first: "a\\b" }), linebreak: start({ why_first: "a\nb" }) };
  for (const [arm, r] of Object.entries(arms))
    assert.deepEqual([code(r), refused(present(r, "check")).check, refused(present(r, "translation")).translation], ["DOCUMENT_FIRST_NO_REASON", "C-124.63", WORDS[key]], arm);
  const preview = previewed(w.ap.optionStartPreview({ plan: w.PL, option: out, kind: "other", author: V("bob"), viewer: V("bob") }));
  assert.deepEqual([code(preview.refusal), present(preview.refusal, "translation").translation], ["DOCUMENT_FIRST_NO_REASON", WORDS[key]], "the preview answers the same");
  /* control: a well-formed reason lands, and no new code is minted for either arm */
  assert.equal(present(start({ why_first: FIRST.why_first }), "ok").ok, true);
  assert.equal(Object.values(ACTION_PLAN_CHECKS).filter((r) => r.check === "C-124.63").length, 1);
  assert.equal(Object.keys(ACTION_PLAN_CHECKS).filter((c) => /DOCUMENT_FIRST|WHY_FIRST/.test(c)).length, 1);
});

test("R50: planRead answers a closed plan's closed: {at, by, reason, note, summary}, at the instant its close was recorded; an open or paused plan answers no closed key", () => {
  const w = seeded();
  opened(w);
  assert.equal("closed" in read(w), false, "control: an open plan");
  assert.equal(w.ap.planPause({ id: w.PL, reason: "Waiting", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal("closed" in read(w), false, "control: a paused plan");
  w.clock.now = "2026-10-20T17:45:12Z";
  const c = w.ap.planClose({ id: w.PL, reason: "Done here", note: "Ask sooner", author: V("bob"), viewer: V("bob") });
  assert.equal(c.ok, true, JSON.stringify(c));
  w.clock.now = "2026-11-02T09:00:00Z";
  const r = read(w);
  const closed = present(r.closed, "at");
  assert.deepEqual(Object.keys(closed).sort(), ["at", "by", "note", "reason", "summary"]);
  assert.equal(closed.at, "2026-10-20T17:45:12Z", "the instant the close was recorded, not the read's");
  assert.equal(closed.at, c.at);
  assert.equal(closed.at, present(w.rows(`SELECT at FROM plan_history WHERE plan_id=? AND kind='close'`, w.PL)[0], "at").at);
  assert.deepEqual([closed.by, closed.reason, closed.note], [V("bob"), "Done here", "Ask sooner"]);
  assert.equal(closed.summary.state, "undetermined", "no reader registered");
  /* as `summary.says` reads it: a stated summary has none */
  assert.equal(typeof ("says" in closed.summary ? closed.summary.says : undefined), "string");
  /* no other top-level field of the read names the closing instant */
  for (const k of Object.keys(r)) assert.equal(/clos/.test(k) && k !== "closed", false, k);
  /* control: a later read keeps the same instant */
  w.clock.now = "2027-01-01T00:00:00Z";
  assert.equal(present(read(w).closed, "at").at, "2026-10-20T17:45:12Z");
});
