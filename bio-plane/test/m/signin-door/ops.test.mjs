/* signin-door R2, R4, R5: the store's half (`src/signin-door/ops.mjs`) driven at its interface, `signinDoorOps(c, url,
   body, env)`, over a stand-in `credentials` recording each in-plane call it is asked. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { signinDoorOps, keptLine } from "../../../src/signin-door/ops.mjs";
import { SIGNIN_TRACE_MAX, TRACE_FIELDS } from "../../../src/signin-door/index.mjs";

/** @import { DoorEnv } from '../../../src/signin-door/index.mjs' */
/** @import { SigninDoorOps } from '../../../src/signin-door/ops.mjs' */
/** @import { MovedServices } from '../../../src/credentials/index.mjs' */
/** @import { Refusal, TokenHeld } from '../../../src/ai-accounts/index.mjs' */

/** What the stand-in answers each in-plane call it records; absent is its own answer (none due, nothing dropped).
 *  @typedef {{disclosureDue?: Refusal, subscriptionTokenHold?: Refusal | TokenHeld, subscriptionTokenRefused?: {ok: boolean, dropped: boolean, unreadable?: true}}} Answers */
/** An in-plane call the stand-in was asked: its name, and what it was handed.
 *  @typedef {["disclosureDue" | "subscriptionTokenRefused", {member?: unknown} | undefined]
 *    | ["subscriptionTokenHold", {member?: unknown, token?: unknown, validFor?: unknown} | undefined]} Asked */
/** The stand-in `credentials`, with the calls it was asked. @typedef {MovedServices & {asked: Asked[]}} StandIn */

/** @type {DoorEnv} */
const TEST_ENV = { CIVICSMITH_TEST_INSTANCE: "civ-test", INSTANCE_NAME: "civ-test" };
/* what the stand-in hands back when the test gave it no answer for a token hold; no test reads it */
/** @type {Refusal} */
const NOT_ANSWERED = { ok: false, reason: "NOT_ANSWERED", code: "NOT_ANSWERED", check: "", translation: "", detail: "the stand-in was given no answer" };
/* every service the door's store half never asks */
const unasked = () => { throw new Error("signin-door's store half asks only disclosureDue, subscriptionTokenHold and subscriptionTokenRefused"); };
/** @param {Answers} [answers] @returns {StandIn} */
function credentials(answers = {}) {
  /** @type {Asked[]} */
  const asked = [];
  return { asked,
           disclosureDue: (args) => { asked.push(["disclosureDue", args]); return answers.disclosureDue ?? null; },
           subscriptionTokenHold: async (args) => { asked.push(["subscriptionTokenHold", args]); return answers.subscriptionTokenHold ?? NOT_ANSWERED; },
           subscriptionTokenRefused: (args) => { asked.push(["subscriptionTokenRefused", args]); return answers.subscriptionTokenRefused ?? { ok: true, dropped: false }; },
           accountReferenceSet: unasked, accountReferenceRemove: unasked, accountReferenceState: unasked, accountReferenceFor: unasked,
           accountFor: unasked, registerDisclosureRead: unasked, accountUsesSet: unasked, accountUses: unasked, accountUsesOf: unasked,
           accountHistory: unasked, subscriptionConnected: unasked, subscriptionDisconnect: unasked, groupKeySet: unasked,
           groupKeyRemove: unasked, groupKeySwitch: unasked, groupKeyState: unasked, groupKeySwitches: unasked, groupKeyNotice: unasked,
           groupKeyNoticeSeen: unasked, aiKeepAwaySet: unasked, aiKeepAwayState: unasked, aiKeptAway: unasked, projectKeySet: unasked,
           projectSigninSet: unasked, projectAccountRemove: unasked, projectAccountSwitch: unasked, projectAccountState: unasked,
           projectKeyNotice: unasked, projectKeyNoticeSeen: unasked, projectAccountsSuspended: unasked, projectAiKeepAwaySet: unasked,
           projectAiKeepAwayState: unasked, projectsKeptAway: unasked };
}
/** @param {string} path */
const at = (path) => new URL(`http://do/${path}`);
/** The store half's routes for a request to `path` (its op's name, then its query) with `body`, over `c`.
 *  @type {(c: StandIn, path: string, body: unknown, env?: DoorEnv) => SigninDoorOps} */
const door = (c, path, body, env = {}) => signinDoorOps(c, at(path), body, env);
/** The trace fields, as names any field could be. @type {readonly string[]} */
const TRACE_NAMES = TRACE_FIELDS;

test("R2 (ai-accounts R23): `signindisclosuredue` asks `disclosureDue` for the stamped member, `by` from the query and never the body, and answers its refusal as given, or `{ok: true}` when it answers null", async () => {
  /** @type {Refusal} */
  const due = { ok: false, reason: "DISCLOSURE_DUE", code: "DISCLOSURE_DUE", check: "C-29.40", translation: "", detail: "" };
  const c = credentials({ disclosureDue: due });
  assert.deepEqual(door(c, "signindisclosuredue?by=member%3Aann", { member: "member:forged" }).signindisclosuredue(), due);
  assert.deepEqual(c.asked, [["disclosureDue", { member: "member:ann" }]]);
  assert.deepEqual(door(credentials(), "signindisclosuredue?by=member%3Aann", {}).signindisclosuredue(), { ok: true }, "control: shown");
});

test("R4 (ai-accounts R19): `signintokenhold` hands the body's `token` and `validFor` to `subscriptionTokenHold` for the stamped member and answers its result; `signintokenrefused` calls `subscriptionTokenRefused` for the stamped member", async () => {
  const c = credentials({ subscriptionTokenHold: { ok: true, since: "s" }, subscriptionTokenRefused: { ok: true, dropped: true } });
  assert.deepEqual(await door(c, "signintokenhold?by=member%3Aann", { token: "tok", validFor: "1 year", member: "member:forged" }).signintokenhold(),
                   { ok: true, since: "s" });
  assert.deepEqual(door(c, "signintokenrefused?by=member%3Aann", { member: "member:forged" }).signintokenrefused(), { ok: true, dropped: true });
  assert.deepEqual(c.asked, [["subscriptionTokenHold", { member: "member:ann", token: "tok", validFor: "1 year" }],
                             ["subscriptionTokenRefused", { member: "member:ann" }]]);
  const none = credentials();
  door(none, "signintokenhold?by=member%3Aann", null).signintokenhold();
  assert.deepEqual(none.asked, [["subscriptionTokenHold", { member: "member:ann", token: null, validFor: null }]]);
});

test("R5 (connect §3): on a test instance the trace keeps the last 200 lines, each only the named fields as short scalars (no token, secret or code field), and `signintraceread` answers them oldest first; off a test instance nothing is kept and no line is read (the refusal is the door's alone)", async () => {
  const c = credentials();
  for (let i = 0; i < SIGNIN_TRACE_MAX + 25; i++)
    assert.equal(door(c, "signintracekeep", { line: { event: "signin.door", trace: `t${i}`, ms_total: i, held: false,
                                                     token: "sentinel-token", secret: "s", address: "https://x?code=1" } }, TEST_ENV).signintracekeep().kept, true);
  const read = door(c, "signintraceread", null, TEST_ENV).signintraceread();
  assert.equal(read.ok, true);
  assert.equal(read.lines.length, SIGNIN_TRACE_MAX);
  assert.deepEqual([read.lines[0]?.trace, read.lines.at(-1)?.trace], ["t25", `t${SIGNIN_TRACE_MAX + 24}`]);
  for (const l of read.lines) assert.deepEqual(Object.keys(l).filter((k) => !TRACE_NAMES.includes(k)), []);
  assert.equal(JSON.stringify(read).includes("sentinel-token"), false);
  assert.deepEqual(keptLine({ step: "x".repeat(201), status: 200, at: { nested: 1 } }), { status: 200 });
  assert.deepEqual(door(c, "signintracekeep", { line: { token: "t" } }, TEST_ENV).signintracekeep(), { ok: true, kept: false });
  /* another store's trace is its own */
  assert.deepEqual(door(credentials(), "signintraceread", null, TEST_ENV).signintraceread().lines, []);
  const prod = credentials();
  assert.deepEqual(door(prod, "signintracekeep", { line: { event: "signin.door" } }, { INSTANCE_NAME: "oakland" }).signintracekeep(), { ok: true, kept: false });
  assert.deepEqual(door(c, "signintraceread", null, { INSTANCE_NAME: "oakland" }).signintraceread().lines, [], "no line read off a test instance");
  assert.deepEqual(door(prod, "signintraceread", null, TEST_ENV).signintraceread().lines, [], "nothing was kept off the test instance");
});
