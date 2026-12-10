/* The assistant and each member's disclosure (R53–R55; DEC-172, K1957, K2093; D311), at the module's interface: the
   module over the real record-core, over the REAL ai-accounts and membership for whether the group keeps its material
   away from AI (ai-accounts R21, R7; in ai-accounts' own test world), and its routes through the frame control-plane
   joins them to. Since T36 the assistant has no switch of its own: `assistantset` and `ASSISTANT_ENABLED` are retired.
   The page's words are setup-page's (its R18, R24). */
import test from "node:test";
import assert from "node:assert/strict";
import { boot, frame, providers } from "./fixture.mjs";
import { world as aiAccountsWorld } from "../ai-accounts/fixture.mjs";
import { ASSISTANT_DISCLOSURE, INSTANCE_SETUP_CHECKS, INSTANCE_SETUP_TABLES, INSTANCE_SETUP_TABLE_DECLARATIONS }
  from "../../../src/setup.mjs";
import * as S from "../../../src/setup.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { DatabaseSync } from "node:sqlite" */
/** @import { InstanceSetup, InstanceSetupCode, SetupEnv } from "../../../src/setup.mjs" */

/**
 * A route's reply through the frame as these tests read it: its `ok`, and the route's answer as `result`.
 * @typedef {{ok?: unknown, result: {readonly [field: string]: unknown}}} RouteReply
 */
/** The frame's reply to one of this module's own routes, read for its answer (the module's own channel).
 *  @param {unknown} out @returns {out is RouteReply} */
const isReply = (out) => typeof out === "object" && out !== null && "result" in out && typeof out.result === "object" && out.result !== null;
/** @param {InstanceSetup} m @param {string} path @param {unknown} [body] @returns {Promise<RouteReply>} */
const call = async (m, path, body) => {
  const res = await frame(m, new Request(`http://do/${path}`,
    body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) }));
  assert.ok(res);
  const out = await res.json();
  assert.ok(isReply(out));
  return out;
};
/** The count a `SELECT count(*) n` query answers, from its one row. @param {DatabaseSync} db @param {string} q @returns {unknown} */
const countOf = (db, q) => {
  const row = db.prepare(q).get();
  assert.ok(row);
  return row.n;
};

/* This module over ai-accounts' and membership's own world, the group claimed by its founder `admin`. */
/** @param {{env?: SetupEnv, st?: null}} [opts] */
async function over({ env = {}, st = null } = {}) {
  const c = aiAccountsWorld();
  await c.claim();
  const w = await boot({ env, st, more: { membership: c.m, aiAccounts: c.a } });
  return { ...w, c };
}
const REASON = "We hold tenants' medical letters; none of it may leave our own Civicsmith.";

test("R53 assistantState answers {on, set_by, set_at, reason} from ai-accounts' keep-away (its R21): on, with the three null, while the group does not keep its material away; on: false with the setting's who, when and reason in the administrator's words while it does; on again, the three null, once it is turned off; it writes nothing", async () => {
  const w = await over();
  assert.deepEqual(w.m.assistantState(), { ok: true, on: true, set_by: null, set_at: null, reason: null });
  const before = w.c.snapshot();
  assert.equal(w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" }).ok, true);
  const k = w.c.c.aiKeepAwayState();
  const st = w.m.assistantState();
  assert.deepEqual(st, { ok: true, on: false, set_by: k.set_by, set_at: k.set_at, reason: REASON });
  assert.ok(typeof st.set_by === "string" && st.set_by && typeof st.set_at === "string" && st.set_at);
  assert.equal(w.c.c.aiKeepAwaySet({ on: false, by: "admin" }).ok, true);
  assert.deepEqual(w.m.assistantState(), { ok: true, on: true, set_by: null, set_at: null, reason: null });
  /* reads write nothing */
  const mark = w.c.snapshot();
  for (let i = 0; i < 3; i += 1) w.m.assistantState();
  assert.equal(w.c.snapshot(), mark);
  assert.notEqual(before, mark, "the sets themselves were ai-accounts' writes");
});

test("R53 (K2093) any keep-away `on` other than false is read as kept away: a state ai-accounts could not read (on: null), any other value, an answer that is no object, or a provider that throws all answer on: false with set_by, set_at and reason null; assistantState never throws", async () => {
  /** @param {() => unknown} keepAway */
  const st = (keepAway) => ({ ...providers(), aiAccounts: { aiKeepAwayState: keepAway } });
  /** @type {[string, () => unknown][]} */
  const cases = [
    ["on: null (not read)", () => ({ on: null, reason: null, set_by: null, set_at: null })],
    ["on: undefined", () => ({ reason: "x", set_by: "admin", set_at: "2026-10-08T00:00:00Z" })],
    ["on: a string", () => ({ on: "false", reason: null, set_by: null, set_at: null })],
    ["on: 0", () => ({ on: 0 })],
    ["no object", () => null],
    ["throws", () => { throw new Error("the store did not answer"); }],
  ];
  for (const [why, keepAway] of cases) {
    const w = await boot({ prov: st(keepAway) });
    const r = w.m.assistantState();
    assert.deepEqual([r.ok, r.on, r.set_by, r.set_at, r.reason], [true, false, null, null, null], why);
    assert.equal(r.detail, word("instance-setup.assistant.detail.keep_away_unread"), why);
  }
  /* the real setting, unreadable: ai-accounts answers on: null, and this module reads it as kept away */
  const w = await over();
  w.c.db.exec(`DROP TABLE ai_keep_away`);
  assert.equal(w.c.c.aiKeepAwayState().on, null);
  assert.deepEqual([w.m.assistantState().on, w.m.assistantState().reason], [false, null]);
  /* an ai-accounts without the read at all is the same */
  const bare = await boot({ prov: { ...providers(), aiAccounts: {} } });
  assert.equal(bare.m.assistantState().on, false);
});

test("R53 (T36) the switch is retired: no assistantSet and no op=assistantset; op=assistantstate answers the derived state; the first boot reads no ASSISTANT_ENABLED, so a binding left set, on or off, changes nothing at any boot; rows the switch wrote are kept and no longer read", async () => {
  const w = await over({ env: { ASSISTANT_ENABLED: "off" } });
  assert.equal("assistantSet" in w.m, false);
  assert.equal("ASSISTANT_INSTALLER" in S, false);
  assert.equal("ASSISTANT_SWITCH_MALFORMED" in INSTANCE_SETUP_CHECKS, false);
  assert.equal("assistant" in w.started, false, "the first boot records nothing about the assistant");
  assert.equal(countOf(w.st.db, `SELECT count(*) n FROM assistant_switch`), 0);
  assert.equal(w.m.assistantState().on, true, "ASSISTANT_ENABLED=off bound at the first boot is not read");
  const routes = Object.keys(S.instanceSetupOps(w.m, new URL("http://do/"), null));
  assert.equal(routes.includes("assistantset"), false);
  assert.ok(routes.includes("assistantstate"));
  const set = await frame(w.m, new Request("http://do/assistantset?by=admin", { method: "POST", body: JSON.stringify({ on: false }) }));
  assert.equal(set, null, "assistantset is no route of this module's");
  const state = await call(w.m, "assistantstate");
  assert.deepEqual([state.ok, state.result.on, state.result.reason], [true, true, null]);
  /* a row the retired switch wrote (an older store's) is kept, and no longer read: keep-away alone decides */
  w.st.db.prepare(`INSERT INTO assistant_switch (on_, set_by, set_at) VALUES (0, 'installer', '2026-10-01T00:00:00Z')`).run();
  assert.equal(w.m.assistantState().on, true);
  w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" });
  w.st.db.prepare(`INSERT INTO assistant_switch (on_, set_by, set_at) VALUES (1, 'admin', '2026-10-02T00:00:00Z')`).run();
  assert.equal(w.m.assistantState().on, false);
  assert.equal(countOf(w.st.db, `SELECT count(*) n FROM assistant_switch`), 2, "kept");
  /* a later boot with the binding changed to on reads it no more than the first did */
  const later = await boot({ st: w.st, env: { ASSISTANT_ENABLED: "on" }, more: { membership: w.c.m, aiAccounts: w.c.a } });
  assert.equal("assistant" in later.started, false);
  assert.equal(later.m.assistantState().on, false);
  /* enabling binds nothing: the state names no account and no secret */
  assert.deepEqual(Object.keys(later.m.assistantState()).sort(), ["ok", "on", "reason", "set_at", "set_by"]);
});

test("R54 disclosureShown records who, when and the version, only by the member's own act: DISCLOSURE_MALFORMED without a member or a version, DISCLOSURE_NOT_THE_MEMBERS for another member, an administrator or a machine; nothing written on a refusal", async () => {
  const w = await boot({ now: () => Date.parse("2026-10-06T09:00:00Z") });
  const v = ASSISTANT_DISCLOSURE.version;
  /** @type {[{member?: string, version?: string, by: string | null}, InstanceSetupCode][]} */
  const cases = [[{ version: v, by: "ruth" }, "DISCLOSURE_MALFORMED"], [{ member: "ruth", by: "ruth" }, "DISCLOSURE_MALFORMED"],
                 [{ member: " ", version: v, by: " " }, "DISCLOSURE_MALFORMED"],
                 [{ member: "ruth", version: v, by: "admin" }, "DISCLOSURE_NOT_THE_MEMBERS"],
                 [{ member: "ruth", version: v, by: "member:ada" }, "DISCLOSURE_NOT_THE_MEMBERS"],
                 [{ member: "class:ai", version: v, by: "class:ai" }, "DISCLOSURE_NOT_THE_MEMBERS"],
                 [{ member: "ruth", version: v, by: null }, "DISCLOSURE_NOT_THE_MEMBERS"]];
  for (const [args, code] of cases) {
    const r = w.m.disclosureShown(args);
    assert.ok(r.ok === false, JSON.stringify(args));
    assert.deepEqual([r.ok, r.reason, r.check], [false, code, INSTANCE_SETUP_CHECKS[code].check], JSON.stringify(args));
  }
  assert.equal(countOf(w.st.db, `SELECT count(*) n FROM assistant_disclosures`), 0);
  const r = w.m.disclosureShown({ member: "ruth", version: v, by: "ruth" });
  assert.deepEqual(r, { ok: true, member: "ruth", version: v, shown_at: "2026-10-06T09:00:00.000Z", shown: true });
  /* through the route: `by` is the stamp, so a body naming the member cannot record it for them */
  const forged = await call(w.m, "disclosureshown?by=mallory", { member: "ada", version: v, by: "ada" });
  assert.equal(forged.result.reason, "DISCLOSURE_NOT_THE_MEMBERS");
  const own = await call(w.m, "disclosureshown?by=ada", { member: "ada", version: v });
  assert.equal(own.result.ok, true);
});

test("R54 disclosureOf answers shown: false for a member with none recorded at the current version, an earlier version, or no member named; true only once recorded at that version; it never states a disclosure shown that was not", async () => {
  const w = await boot({ now: () => Date.parse("2026-10-06T09:00:00Z") });
  const v = ASSISTANT_DISCLOSURE.version;
  assert.equal(typeof v, "string");
  assert.match(ASSISTANT_DISCLOSURE.meaning, /go to Anthropic under your own account/);
  const none = w.m.disclosureOf({ member: "ruth" });
  assert.deepEqual([none.ok, none.shown, none.version, none.shown_at], [true, false, v, null]);
  assert.equal(w.m.disclosureOf({}).shown, false);
  w.m.disclosureShown({ member: "ruth", version: "D311-0", by: "ruth" });
  assert.equal(w.m.disclosureOf({ member: "ruth" }).shown, false, "an earlier version is not the current one");
  assert.equal(w.m.disclosureOf({ member: "ruth", version: "D311-0" }).shown, true);
  w.m.disclosureShown({ member: "ruth", version: v, by: "ruth" });
  assert.deepEqual(w.m.disclosureOf({ member: "ruth" }), { ok: true, member: "ruth", version: v, shown: true, shown_at: "2026-10-06T09:00:00.000Z" });
  assert.equal(w.m.disclosureOf({ member: "ada" }).shown, false, "one member's disclosure is not another's");
  const route = await call(w.m, "disclosureof?member=ruth");
  assert.equal(route.result.shown, true);
});

test("R55 (T37; N765, K231) assistantGate answers ai-accounts.aiKeptAway() (its R7) as given: null while the group does not keep its material away; otherwise ai-accounts' one AI_KEPT_AWAY refusal with its row and keep_away {reason, set_by, set_at} in the administrator's words; the three null, and said so, when the setting could not be read; ASSISTANT_OFF and C-119.5 retired, the number never reused; whoever asks; turning keep-away off ends nothing recorded and starts nothing", async () => {
  const w = await over();
  assert.equal(w.m.assistantGate(), null);
  assert.equal(w.c.c.aiKeptAway(), null);
  w.m.disclosureShown({ member: "admin", version: ASSISTANT_DISCLOSURE.version, by: "admin" });
  w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" });
  const k = w.c.c.aiKeepAwayState();
  const off = w.m.assistantGate();
  /* as given: equal to what ai-accounts answers, field for field */
  assert.deepEqual(off, w.c.c.aiKeptAway());
  assert.ok(off !== null);
  assert.deepEqual([off.ok, off.reason, off.code, off.check], [false, "AI_KEPT_AWAY", "AI_KEPT_AWAY", "C-29.31"]);
  assert.deepEqual(off.keep_away, { reason: REASON, set_by: k.set_by, set_at: k.set_at });
  /* the retired row: no ASSISTANT_OFF, and no row of this module's numbered C-119.5 */
  assert.equal("ASSISTANT_OFF" in INSTANCE_SETUP_CHECKS, false);
  assert.equal(Object.values(INSTANCE_SETUP_CHECKS).some((r) => r.check === "C-119.5"), false);
  /* whoever asks: the gate takes no caller, so no account or class changes it */
  assert.deepEqual(w.m.assistantGate(), off);
  /* turning it off ends nothing recorded (the disclosure stays) and starts nothing (the gate writes nothing) */
  const mark = w.c.snapshot();
  w.m.assistantGate();
  assert.equal(w.c.snapshot(), mark);
  w.c.c.aiKeepAwaySet({ on: false, by: "admin" });
  assert.equal(w.m.assistantGate(), null);
  assert.equal(w.m.disclosureOf({ member: "admin" }).shown, true);
  /* a setting that could not be read: ai-accounts' refusal, the three null, said so */
  w.c.db.exec(`DROP TABLE ai_keep_away`);
  const unread = w.m.assistantGate();
  assert.ok(unread !== null && "keep_away" in unread);
  assert.deepEqual([unread.reason, unread.keep_away], ["AI_KEPT_AWAY", { reason: null, set_by: null, set_at: null }]);
  assert.equal(unread.detail, localize("ai-accounts.index.whether_the_team_keeps_its", "whether the team keeps its material away from every assistant could not be read, so no account was read or used. Nothing was sent."));
});

test("R55 (T37) the one site: an ai-accounts whose aiKeptAway throws is the store's silence (STORE_DID_NOT_ANSWER), never an open gate; this module mints no AI_KEPT_AWAY of its own (no such row is its)", async () => {
  const w = await boot({ prov: { ...providers(), aiAccounts: { aiKeepAwayState: () => ({ on: false, reason: null, set_by: null, set_at: null }), aiKeptAway() { throw new Error("no answer"); } } } });
  const r = w.m.assistantGate();
  assert.ok(r !== null);
  assert.deepEqual([r.ok, r.reason], [false, "STORE_DID_NOT_ANSWER"]);
  const bare = await boot({ prov: { ...providers(), aiAccounts: {} } });
  const silent = bare.m.assistantGate();
  assert.ok(silent !== null);
  assert.equal(silent.reason, "STORE_DID_NOT_ANSWER");
  assert.equal("AI_KEPT_AWAY" in INSTANCE_SETUP_CHECKS, false);
});

test("R55 (K2157) assistantGate stays exported under its name: null while the group does not keep its material away; otherwise the refusal envelope with ok, reason, code, check, translation, detail and keep_away, as ai-accounts R7 answers it", async () => {
  const w = await over();
  assert.equal(typeof w.m.assistantGate, "function");
  assert.equal(typeof S.InstanceSetup.prototype.assistantGate, "function");
  assert.equal(w.m.assistantGate(), null);
  w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" });
  const off = w.m.assistantGate();
  assert.ok(off !== null);
  for (const k of ["ok", "reason", "code", "check", "translation", "detail", "keep_away"]) assert.ok(k in off, k);
});

test("R55 R53 (T37; K2201) assistantState keeps its answer {on, set_by, set_at, reason} unchanged beside the gate and gates nothing itself: on: false with the setting while kept away, as the gate refuses", async () => {
  const w = await over();
  w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" });
  const st = w.m.assistantState();
  assert.deepEqual(Object.keys(st).sort(), ["ok", "on", "reason", "set_at", "set_by"]);
  assert.deepEqual([st.on, st.reason], [false, REASON]);
  const gate = w.m.assistantGate();
  assert.ok(gate !== null);
  assert.equal(gate.reason, "AI_KEPT_AWAY");
});

test("R55 R65 (T37) the draft (R65) is refused AI_KEPT_AWAY with the reason while the group keeps its material away, whatever account the door resolved, and is reached past it once keep-away is off", async () => {
  const w = await over();
  const ASSISTANT = { on: true, account: { kind: "apikey", level: "group" } };
  const ANSWERS = [{ question: "What does your group work on?", text: "We read the port's contracts." }];
  w.c.c.aiKeepAwaySet({ on: true, reason: REASON, by: "admin" });
  const r = await w.m.groupDescriptionDraft({ answers: ANSWERS, assistant: ASSISTANT, viewer: "admin", by: "admin" });
  assert.ok("keep_away" in r && r.keep_away);
  assert.deepEqual([r.ok, r.reason, r.keep_away.reason], [false, "AI_KEPT_AWAY", REASON]);
  w.c.c.aiKeepAwaySet({ on: false, by: "admin" });
  const past = await w.m.groupDescriptionDraft({ answers: ANSWERS, assistant: ASSISTANT, viewer: "admin", by: "admin" });
  assert.ok("reason" in past);
  assert.equal(past.reason, "ASSISTANT_DRAFT_UNAVAILABLE", "no turn handed in: past every refusal");
});

test("R28 R41 R53 R54 every table is declared explicitly to record-core (declareTable, its R21), each of INSTANCE_SETUP_TABLES exempt from purge and only the four seed ledgers cleared, the retired switch's kept rows and the disclosures among them, the disclosures never exported", async () => {
  const w = await boot();
  assert.ok("purge" in w.started && w.started.purge);
  assert.equal(w.started.purge.ok, true);
  const mine = w.record.declaredTables().filter((d) => d.module === "instance-setup");
  assert.deepEqual(mine.map((d) => d.name), INSTANCE_SETUP_TABLE_DECLARATIONS.map((d) => d.name));
  /** @type {readonly string[]} */
  const tables = INSTANCE_SETUP_TABLES;
  for (const d of mine) assert.equal(d.purge, tables.includes(d.name) ? "exempt" : "clear", d.name);
  assert.deepEqual(mine.filter((d) => d.purge === "clear").map((d) => d.name), ["seed_entities", "seed_lines", "seed_offices", "seed_bodies"]);
  const disc = mine.find((d) => d.name === "assistant_disclosures");
  assert.ok(disc);
  assert.equal(disc.export, "never");
  w.st.db.prepare(`INSERT INTO assistant_switch (on_, set_by, set_at) VALUES (1, 'admin', '2026-10-01T00:00:00Z')`).run();
  w.m.disclosureShown({ member: "ruth", version: ASSISTANT_DISCLOSURE.version, by: "ruth" });
  w.record.purge({});
  assert.equal(countOf(w.st.db, `SELECT count(*) n FROM assistant_switch`), 1, "the kept rows survive a purge");
  assert.equal(w.m.disclosureOf({ member: "ruth" }).shown, true);
});
