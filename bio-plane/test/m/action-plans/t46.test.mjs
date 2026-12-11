/* action-plans T46 (T46-39): the pause as the document's own state (R46 (a); N914; record-grammar R58), the look-again
   day read on the place's local day (R46 (b); N928; K1444 (iii)), and the words read by key from words.json (R47;
   DEC-194, N913). Each has its control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seeded, opened, present, V, ms } from "./fixture.mjs";
import { ACTION_PLAN_CHECKS, PLAN_WORDS } from "../../../src/action-plans/index.mjs";
/** @import { Seeded } from "./fixture.mjs" */
/** @import { Answer, PlanPauseArgs, PlanOpened, ScenarioSet, ScenarioMoved, PlanPaused } from "../../../src/action-plans/index.mjs" */
/** @import { PlanCheckCode } from "../../../src/action-plans/checks.mjs" */
/** @import { FrontMap, FrontList, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

/** An answer's code: its `code`, else its `reason`, either read only where the answer has it (a read of a member it
 *  lacks is undefined).
 *  @template {object} T @param {T} r @returns {unknown} */
const code = (r) => ("code" in r ? r.code : undefined) ?? ("reason" in r ? r.reason : undefined);
/** A member of the plan's document the test expects to be a map. @param {FrontValue | undefined} v @param {string} what @returns {FrontMap} */
const mapOf = (v, what) => { assert.ok(v && typeof v === "object" && !Array.isArray(v), `${what} is a map`); return v; };
/** A member of the plan's document the test expects to be a list. @param {FrontValue | undefined} v @param {string} what @returns {FrontList} */
const listOf = (v, what) => { assert.ok(Array.isArray(v), `${what} is a list`); return v; };
/* words.json, setup-words' file, read by its path and taken as it is written there: a list of words, each with its key
   and English (it waits on setup-words' reader of it). */
const WORDS = Object.fromEntries(
  /** @type {{words: {key?: unknown, en?: unknown}[]}} */ (JSON.parse(await readFile(new URL("../../../../docs/development/ux-substrate/screens/words.json", import.meta.url), "utf8"))).words
    .filter((w) => w && typeof w.key === "string").map((w) => [String(w.key), w.en]));
/** PLAN_WORDS, by key. */
const planWord = new Map(Object.entries(PLAN_WORDS));
/** @param {Seeded} w @param {PlanPauseArgs} [extra] */
const pause = (w, extra = {}) => w.ap.planPause({ id: w.PL, reason: "Waiting on the audit", look_again: "2026-11-01", author: V("bob"), viewer: V("bob"), ...extra });
/** @param {Seeded} w @param {PlanPauseArgs} [extra] */
const resume = (w, extra = {}) => w.ap.planResume({ id: w.PL, reason: "The audit is out", author: V("bob"), viewer: V("bob"), ...extra });
/** @param {Seeded} w */
const states = (w) => listOf(present(w.fm(present(w.PL, "PL")), "state_history").state_history || [], "state_history")
  .map((h) => mapOf(h, "a state move")).map((h) => [h.from_state, h.to_state]);
/** @param {Seeded} w */
const row = (w) => present(w.rows(`SELECT state FROM plans WHERE plan_id=?`, w.PL)[0], "state").state;

test("R46 (a): planPause writes paused as the document's current_state and planResume open, each along record-grammar's edge in the act that logs it; a close from paused writes closed; the document, the log and every read agree", () => {
  const w = seeded();
  const PL = opened(w).id;
  /** @param {string} state */
  const agree = (state) => {
    assert.equal(present(w.record.head(PL), "currentState").currentState, state, "the record's head");
    assert.equal(present(w.fm(PL), "current_state").current_state, state, "the document");
    assert.equal(row(w), state, "the projection");
    const read = w.ap.planRead({ id: w.PL, viewer: V("bob") });
    if (!read.ok) assert.fail("bob reads the plan");
    assert.equal(read.state, state, "the read");
  };
  agree("open");
  const logs = () => w.rows(`SELECT kind FROM plan_history WHERE plan_id=? ORDER BY seq`, w.PL).map((r) => r.kind);
  const p = pause(w);
  assert.equal(p.ok, true, JSON.stringify(p));
  agree("paused");
  assert.equal(present(w.fm(PL), "prior_state").prior_state, "open");
  assert.deepEqual(states(w), [["open", "paused"]], "the move is in the document's state_history");
  assert.equal(logs().at(-1), "pause", "in the same act as its Plan Log entry");
  const r = resume(w);
  assert.equal(r.ok, true, JSON.stringify(r));
  agree("open");
  assert.equal(present(w.fm(PL), "prior_state").prior_state, "paused");
  assert.deepEqual(states(w), [["open", "paused"], ["paused", "open"]]);
  assert.equal(pause(w).ok, true);
  const c = w.ap.planClose({ id: w.PL, reason: "Done", author: V("bob"), viewer: V("bob") });
  assert.equal(c.ok, true, JSON.stringify(c));
  agree("closed");
  assert.deepEqual(states(w), [["open", "paused"], ["paused", "open"], ["open", "paused"], ["paused", "closed"]]);
  /* control: a refused pause or resume moves nothing, in the document or the log */
  const w2 = seeded();
  const PL2 = opened(w2).id;
  const before = w2.text(PL2);
  assert.equal(code(resume(w2)), "PLAN_NOT_PAUSED");
  assert.equal(code(pause(w2, { reason: "" })), "PLAN_NO_REASON");
  assert.equal(w2.text(PL2), before);
  assert.equal(present(w2.record.head(PL2), "currentState").currentState, "open");
  /* control: an act that is no pause or resume leaves the state where it stands */
  assert.equal(pause(w2).ok, true);
  assert.equal(w2.ap.optionAdd({ plan: w2.PL, summary: "While paused", category: "other", subjects: [w2.S1], author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal(present(w2.record.head(PL2), "currentState").currentState, "paused");
  assert.deepEqual(states(w2), [["open", "paused"]]);
});

test("R46 (b): plansToLookAgain answers a look_again day on the local day of nowMs in the place's zone, never the UTC day: begun locally but not in UTC, and begun in UTC but not locally; with no zone held no plan is answered due", () => {
  /* the test profile's zone, America/Halifax: on 1 November 2026, local midnight is 03:00 UTC */
  const w = seeded();
  opened(w);
  assert.equal(pause(w).ok, true);
  /** @param {string} iso */
  const look = (iso) => {
    const page = w.ap.plansToLookAgain({ nowMs: ms(iso) });
    if (!page.ok) assert.fail("plansToLookAgain answers a page");
    return page;
  };
  const early = look("2026-11-01T02:30:00Z");
  assert.deepEqual(early.items, [], "begun in UTC, not yet in the plan's zone");
  assert.equal(early.day, "2026-10-31");
  const due = look("2026-11-01T03:00:00Z");
  assert.equal(due.day, "2026-11-01");
  assert.deepEqual(due.items.map((i) => [i.plan, i.look_again]), [[w.PL, "2026-11-01"]], "control: the local day has begun");
  /* the reverse: a zone ahead of UTC (the place's view as actions R68 answers it) */
  w.record.setSetting("team_time_zone", "Asia/Tokyo", "test");   /* the team's stated zone governs (K5292) */
  const ahead = look("2026-10-31T15:00:00Z");
  assert.equal(ahead.day, "2026-11-01");
  assert.deepEqual(ahead.items.map((i) => i.plan), [w.PL], "begun in the plan's zone, not yet in UTC");
  assert.deepEqual(look("2026-10-31T14:59:59Z").items, [], "control: a second before local midnight");
  /* no zone held: the day is undetermined and nothing is answered due, however late */
  w.record.setSetting("team_time_zone", "", "test"); w.record.setSetting("jurisdiction_profiles", [], "test"); w.actions.place = () => null;
  const none = look("2027-06-01T12:00:00Z");
  assert.deepEqual(none.items, []);
  if (typeof none.day === "string") assert.fail("with no zone held the day is undetermined");
  assert.equal(none.day.state, "undetermined");
  const w2 = seeded({ profiles: null });
  opened(w2);
  assert.equal(pause(w2).ok, true);
  const noProfile = w2.ap.plansToLookAgain({ nowMs: ms("2027-06-01T12:00:00Z") });
  if (!noProfile.ok) assert.fail("plansToLookAgain answers a page");
  assert.deepEqual(noProfile.items, [], "no profile, no zone");
});

test("R47: C-124.30 and C-124.58–.62 take their translations from words.json's refusal.<CODE>, read by key, answered so at the interface; codes, numbers and wheres unmoved; a row words.json does not hold keeps its own (control); C-124.63's words are R49's (T47) and tested there", () => {
  /** @type {[PlanCheckCode, string][]} */
  const ROWS = [["SCENARIO_OUT_OF_RANGE", "C-124.30"], ["NO_SUCH_SCENARIO", "C-124.58"], ["SCENARIO_ALREADY_SET_ASIDE", "C-124.59"],
                ["SCENARIO_NOT_SET_ASIDE", "C-124.60"], ["PLAN_NOT_OPEN", "C-124.61"], ["PLAN_NOT_PAUSED", "C-124.62"],
                ["PLAN_NO_TITLE", "C-124.2"]];
  const rows = new Map(ROWS);
  for (const [c, check] of ROWS) {
    assert.equal(typeof WORDS[`refusal.${c}`], "string", `words.json holds refusal.${c}`);
    assert.equal(planWord.get(`refusal.${c}`), WORDS[`refusal.${c}`], `${c}: held by key, verbatim`);
    assert.equal(ACTION_PLAN_CHECKS[c].translation, WORDS[`refusal.${c}`], c);
    assert.equal(ACTION_PLAN_CHECKS[c].check, check, c);
  }
  /* every key held is words.json's, verbatim */
  for (const [k, en] of Object.entries(PLAN_WORDS)) assert.equal(en, WORDS[k], k);
  /* answered so at the interface */
  const w = seeded();
  opened(w);
  const phases = [{ id: "p", name: "P", options: [], starts: "plan_start" }];
  assert.equal(w.ap.scenarioSet({ plan: w.PL, scenario: 1, name: "S", phases, author: V("bob"), viewer: V("bob") }).ok, true);
  /** @typedef {Answer<PlanOpened | ScenarioSet | ScenarioMoved | PlanPaused>} Said each act's answer */
  /** @type {Map<PlanCheckCode, Said>} */
  const said = new Map(/** @type {[PlanCheckCode, Said][]} none said yet */ ([]));
  said.set("PLAN_NO_TITLE", w.ap.planOpen({ project: w.P, subjects: [w.S1], title: "", author: V("bob"), viewer: V("bob") }));
  said.set("SCENARIO_OUT_OF_RANGE", w.ap.scenarioSet({ plan: w.PL, scenario: 0, name: "S", phases, author: V("bob"), viewer: V("bob") }));
  said.set("NO_SUCH_SCENARIO", w.ap.scenarioSetAside({ plan: w.PL, scenario: 9, reason: "r", author: V("bob"), viewer: V("bob") }));
  said.set("SCENARIO_NOT_SET_ASIDE", w.ap.scenarioRestore({ plan: w.PL, scenario: 1, reason: "r", author: V("bob"), viewer: V("bob") }));
  said.set("PLAN_NOT_PAUSED", resume(w));
  assert.equal(w.ap.scenarioSetAside({ plan: w.PL, scenario: 1, reason: "r", author: V("bob"), viewer: V("bob") }).ok, true);
  said.set("SCENARIO_ALREADY_SET_ASIDE", w.ap.scenarioSetAside({ plan: w.PL, scenario: 1, reason: "r", author: V("bob"), viewer: V("bob") }));
  assert.equal(pause(w).ok, true);
  said.set("PLAN_NOT_OPEN", pause(w));
  for (const [c, r] of said) {
    assert.equal(code(r), c);
    if (r.ok) assert.fail(`${c} is a refusal`);
    assert.deepEqual([r.check, r.translation], [rows.get(c), WORDS[`refusal.${c}`]], c);
    const where = r.where ?? ACTION_PLAN_CHECKS[c].where;
    assert.ok(typeof where === "string", `${c}'s where is text`);
    assert.match(where, /^src\/action-plans\/index\.mjs /);
  }
  /* T50-47 (K3736): C-124.2 PLAN_NO_TITLE reads refusal.PLAN_NO_TITLE by key too (DEC-260), answered above. */
  assert.equal(PLAN_WORDS["refusal.PLAN_NO_TITLE"], WORDS["refusal.PLAN_NO_TITLE"], "PLAN_NO_TITLE held by key, verbatim");
  assert.equal(ACTION_PLAN_CHECKS.PLAN_NO_TITLE.translation, WORDS["refusal.PLAN_NO_TITLE"]);
  /* control (R47): every code this module mints has a words.json row, so none keeps its own text, but ADDRESSEE_INCOMPLETE
     (R54, T51): a code the design has no row for yet, which keeps its own `localize`d sentence and is reported to BOB;
     SUBJECT_MALFORMED reads its row by key (T51, action-plans words check, K3949) and PLAN_WORDS, which holds only R47's
     rows, does not carry it */
  const NO_ROW_YET = ["ADDRESSEE_INCOMPLETE"];
  for (const c of Object.keys(ACTION_PLAN_CHECKS)) assert.ok(`refusal.${c}` in WORDS || NO_ROW_YET.includes(c), c);
  assert.equal(ACTION_PLAN_CHECKS.SUBJECT_MALFORMED.translation, WORDS["refusal.SUBJECT_MALFORMED"]);
  assert.equal("refusal.SUBJECT_MALFORMED" in PLAN_WORDS, false);
});

test("R47 R20: the closing note is prompted with the key plan.close.lessons and words.json's words for it, read by key; a closed plan asks for none (control)", () => {
  const w = seeded();
  opened(w);
  assert.equal(typeof WORDS["plan.close.lessons"], "string");
  const open = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!open.ok) assert.fail("bob reads the plan");
  assert.deepEqual(open.close_note_prompt, { key: "plan.close.lessons", en: WORDS["plan.close.lessons"] });
  assert.equal(pause(w).ok, true);
  const paused = w.ap.planRead({ id: w.PL, viewer: V("bob") });
  if (!paused.ok) assert.fail("bob reads the plan");
  assert.equal(present(paused.close_note_prompt, "key").key, "plan.close.lessons", "a paused plan may be closed");
  assert.equal(w.ap.planClose({ id: w.PL, reason: "Done", note: "Ask sooner", author: V("bob"), viewer: V("bob") }).ok, true);
  assert.equal("close_note_prompt" in w.ap.planRead({ id: w.PL, viewer: V("bob") }), false);
});
