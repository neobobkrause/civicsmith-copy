/* action-plans T51 fix round 10 (live walk E K10-1, K4; walk C C-M17): R54. Starting an option records the tier its
   fields state on the action it creates; an addressee with an empty role or organisation is refused by name. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, opened, option, choose, V, OFFICE, FIRST, present } from "./fixture.mjs";
import { ACTION_PLAN_CHECKS } from "../../../src/action-plans/index.mjs";
import { dateBeforePhase } from "./fixtures.mjs";
/** @import { Seeded } from "./fixture.mjs" */
/** @import { Answer, OptionAdded, OptionRevised, OptionStarted, StartPreview, OptionAddArgs, OptionStartArgs, Refusal, RelayedRefusal } from "../../../src/action-plans/index.mjs" */
/** @import { FrontValue, FrontList, FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

/** A refusal's code, or its reason where it carries no code; an answer carrying neither answers undefined.
 *  @param {object} r @returns {unknown} */
const code = (r) => ("code" in r ? r.code : undefined) ?? ("reason" in r ? r.reason : undefined);
/** @param {Seeded} w @param {unknown} opt @param {OptionStartArgs} [extra] @returns {Answer<OptionStarted | StartPreview> | null} */
const start = (w, opt, extra = {}) => w.ap.optionStart({ plan: w.PL, option: opt, kind: "other", author: V("bob"), viewer: V("bob"),
  why_first: FIRST.why_first, ...extra });
/** @param {Seeded} w @param {OptionAddArgs} extra @returns {Answer<OptionAdded>} */
const add = (w, extra) => w.ap.optionAdd({ plan: w.PL, summary: "Write to the press", category: "awareness", subjects: [w.S1],
  author: V("bob"), viewer: V("bob"), ...extra });
/** The action a start created; an answer with none (a refusal, a preview) fails here, where reading it would.
 *  @param {Answer<OptionStarted | StartPreview>} r @returns {string} */
const actionOf = (r) => { assert.ok(r.ok && !("preview" in r), "a start answers the action it created"); return r.action; };
/** A refusal, read member by member; an answer that is no refusal fails here, where its refusal's members would be missing.
 *  @param {Answer<OptionAdded> | Answer<OptionRevised>} r @returns {Refusal | RelayedRefusal} */
const refused = (r) => { assert.ok(!r.ok, "a refusal"); return r; };
/** Text a match is asked of; anything else throws the TypeError the match itself throws. @param {unknown} v @returns {string} */
const text = (v) => { if (typeof v !== "string") throw new TypeError(`The "string" argument must be of type string. Received ${typeof v}`); return v; };
/** A front-matter list; anything else throws, as reading its entries would fail. @param {FrontValue | undefined} v @returns {FrontList} */
const list = (v) => { if (!Array.isArray(v)) throw new TypeError(`not a list: ${typeof v}`); return v; };
/** A front-matter map; anything else throws, as reading its members would fail. @param {FrontValue | undefined} v @returns {FrontMap} */
const map = (v) => { if (v === null || typeof v !== "object" || Array.isArray(v)) throw new TypeError(`not a map: ${typeof v}`); return v; };

test("R54: starting a chosen legal option with tier 1, 2 or 3 records that tier on the action as its first risk-tier history entry, by the starter, in the start's own transaction; no tier, or an undetermined one, leaves the action undetermined (control)", () => {
  for (const tier of [1, 2, 3]) {
    const w = seeded();
    opened(w);
    const o = option(w, { category: "legal", tier, addressee: OFFICE });
    choose(w, [o]);
    const r = present(start(w, o), "ok");
    assert.equal(r.ok, true, JSON.stringify(r));
    const fm = present(w.fm(actionOf(r)), "risk_tier");
    assert.equal(fm.risk_tier, tier, `the action carries tier ${tier}`);
    assert.equal(list(fm.risk_tier_history).length, 1, "one history entry");
    const h = map(list(fm.risk_tier_history)[0]);
    assert.equal(h.tier, tier); assert.equal(h.prior, "undetermined"); assert.equal(h.by, "member:bob");
    assert.ok(typeof h.reason === "string" && h.reason.length > 0, "the entry says why");
    const read = w.actions.actionRead({ id: actionOf(r), viewer: "member:bob" });
    assert.ok(read.ok, "the action reads");
    assert.equal(read.risk_tier, tier, "the action's read answers the tier");
    assert.equal(read.risk_tier_history.revisions.length, 1);
  }
  /* control: no tier stated, an undetermined tier, and an awareness option leave the tier undetermined and the history empty */
  /** @type {{ readonly [field: string]: unknown }[]} each control's fields, the office its addressee */
  const controls = [{ category: "legal", addressee: OFFICE }, { category: "legal", tier: "undetermined", addressee: OFFICE },
                    { category: "awareness", addressee: OFFICE }];
  for (const fields of controls) {
    const w = seeded();
    opened(w);
    const o = option(w, fields);
    choose(w, [o]);
    const r = present(start(w, o), "ok");
    assert.equal(r.ok, true, JSON.stringify(r));
    const fm = present(w.fm(actionOf(r)), "risk_tier");
    assert.ok(fm.risk_tier === undefined || fm.risk_tier === "undetermined", JSON.stringify(fields));
    assert.equal(list(fm.risk_tier_history || []).length, 0, JSON.stringify(fields));
  }
});

test("R54: the start's preview leaves no tier entry behind, and the real start after it records exactly one (control)", () => {
  const w = seeded();
  opened(w);
  const o = option(w, { category: "legal", tier: 2, addressee: OFFICE });
  choose(w, [o]);
  const p = w.ap.optionStartPreview({ plan: w.PL, option: o, kind: "other", author: V("bob"), viewer: V("bob"), why_first: FIRST.why_first });
  assert.ok(p, "the preview answers");
  assert.equal(w.count("bundles WHERE object_type='action'"), 0, "the preview wrote no action");
  const r = present(start(w, o), "action");
  assert.equal(list(present(w.fm(actionOf(r)), "risk_tier_history").risk_tier_history).length, 1);
});

test("R54: an addressee whose role or organisation is empty is refused ADDRESSEE_INCOMPLETE naming each empty field, its own code and check, never the private-individual sentence; a missing shape stays ADDRESSEE_REFUSED (control)", () => {
  const w = seeded();
  opened(w);
  const press = { state: "named", kind: "press", role: "", organisation: "" };
  const both = add(w, { addressee: press });
  assert.equal(code(both), "ADDRESSEE_INCOMPLETE");
  assert.deepEqual(refused(both).empty, ["role", "organisation"]);
  assert.equal(refused(both).check, ACTION_PLAN_CHECKS.ADDRESSEE_INCOMPLETE.check);
  assert.notEqual(refused(both).check, ACTION_PLAN_CHECKS.ADDRESSEE_REFUSED.check, "a code and check of its own");
  assert.equal(refused(both).translation, ACTION_PLAN_CHECKS.ADDRESSEE_INCOMPLETE.translation);
  assert.notEqual(refused(both).translation, ACTION_PLAN_CHECKS.ADDRESSEE_REFUSED.translation);
  assert.match(text(refused(both).detail), /role/); assert.match(text(refused(both).detail), /organisation/);
  assert.doesNotMatch(text(refused(both).detail), /private individual/);
  const outlet = add(w, { addressee: { ...press, role: "Reporter" } });
  assert.equal(code(outlet), "ADDRESSEE_INCOMPLETE");
  assert.deepEqual(refused(outlet).empty, ["organisation"]);
  assert.match(text(refused(outlet).detail), /organisation/); assert.doesNotMatch(text(refused(outlet).detail), /role/);
  const role = add(w, { addressee: { ...press, organisation: "The Daily" } });
  assert.deepEqual(refused(role).empty, ["role"]);
  const spaces = add(w, { addressee: { ...press, role: "   ", organisation: "The Daily" } });
  assert.deepEqual(refused(spaces).empty, ["role"], "blank is empty");
  const office = add(w, { addressee: { ...OFFICE, role: "" } });
  assert.equal(code(office), "ADDRESSEE_INCOMPLETE");
  assert.deepEqual(refused(office).empty, ["role"]);
  /* controls: a whole addressee lands; a private person, or an absent field, keeps the old refusal */
  assert.equal(add(w, { addressee: { ...press, role: "Reporter", organisation: "The Daily" } }).ok, true);
  const person = add(w, { addressee: { state: "named", name: "Jane Doe" } });
  assert.equal(code(person), "ADDRESSEE_REFUSED");
  assert.equal(refused(person).translation, ACTION_PLAN_CHECKS.ADDRESSEE_REFUSED.translation);
  assert.equal(code(add(w, { addressee: { state: "named", kind: "press", role: "Reporter" } })), "ADDRESSEE_REFUSED", "absent, not empty");
  assert.equal(code(add(w, { addressee: { state: "named", kind: "person", role: "", organisation: "" } })), "ADDRESSEE_REFUSED", "an unknown kind");
});

test("R54: optionRevise refuses an emptied role or organisation the same way", () => {
  const w = seeded();
  opened(w);
  const added = add(w, { addressee: { state: "named", kind: "press", role: "Reporter", organisation: "The Daily" } });
  const o = "option" in added ? added.option : undefined;
  const r = w.ap.optionRevise({ plan: w.PL, option: o, addressee: { state: "named", kind: "press", role: "Reporter", organisation: "" }, reason: "Fix",
    author: V("bob"), viewer: V("bob") });
  assert.equal(code(r), "ADDRESSEE_INCOMPLETE");
  assert.deepEqual(refused(r).empty, ["organisation"]);
});

test("R54: each date_before_phase check carries start, the ISO local day its phase can start, or null when no zone is held; the published fixture shows both (K5277)", () => {
  const f = dateBeforePhase();
  const read = f.read, undetermined = f.undetermined;
  assert.ok(read.ok && undetermined.ok, "both reads answer the plan");
  const found = read.checks.filter((c) => c.check === "date_before_phase");
  assert.deepEqual(found.map((c) => [c.option, c.date, c.start]), [[f.before, "2026-10-13", "2026-10-14"]]);
  /* control: no zone held, each is undetermined and its start is null, not absent */
  const none = undetermined.checks.filter((c) => c.check === "date_before_phase");
  assert.equal(none.length, 2);
  for (const c of none) { assert.equal(c.state, "undetermined"); assert.ok("start" in c); assert.equal(c.start, null); }
});
