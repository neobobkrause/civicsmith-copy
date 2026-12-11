/* R80, R81 (T51; K4168, K4202): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. The door puts the stamps in the address and the
   fields in the body; a fresh store is built for each call. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS } from "../../../src/member-roster/index.mjs";
import { world, threeAdmins } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { MembersOps } from "../../../src/member-roster/index.mjs" */

/** @typedef {Object<string, unknown>} Answer an op's answer, read field by field */
/** @param {Answer | null | undefined} x @param {Answer | null | undefined} y @returns {boolean} */
const sameCode = (x, y) => !!x && !!y && x.ok === y.ok && (x.code ?? x.reason) === (y.code ?? y.reason);
/* a refusal names a field by the code its owner refuses that field with (strict: no sentence is searched) */
/** @param {Object<string, string[]>} codes @returns {(answer: Answer | null | undefined, field: string) => boolean} */
const named = (codes) => (answer, field) => !!answer && typeof answer === "object"
  && (codes[field] || []).some((c) => answer.code === c || answer.reason === c);

/** @typedef {World & {invite?: unknown, link?: unknown}} Scene a world, with what a scene made for the call */
/**
 * @typedef {Object} Door how the door runs the call
 * @property {() => Promise<Scene> | Scene} [scene]
 * @property {Object<string, string> | ((w: Scene) => Object<string, string>)} [stamps]
 * @property {Object<string, (w: Scene, v: unknown) => unknown>} [real]
 * @property {(w: Scene) => Object<string, unknown>} [body]
 */
/** @typedef {(given: Object<string, unknown>) => Promise<Answer | null | undefined>} Call */

/* the call as the door runs it over a fresh store: `scene(w)` makes it, `stamps(w)` the address, `real` turns a sample into
   what the store holds (an invitation, a link), `body` adds what the plane puts in the body for this op */
/** @param {keyof MembersOps} op @param {Door} door @returns {Call} */
const mk = (op, { scene = () => world().group("ann"), stamps = {}, real = {}, body = () => ({}) }) => async (given) => {
  const w = await scene();
  const fields = Object.fromEntries(Object.entries(given).map(([k, v]) => { const turn = real[k]; return [k, turn ? turn(w, v) : v]; }));
  const q = new URLSearchParams(typeof stamps === "function" ? stamps(w) : stamps).toString();
  return await w.ops(q, { ...fields, ...body(w) })[op]();
};
/** @returns {Promise<Scene>} */
const invited = async () => { const w = await world().group(); const a = await w.m.memberAdd({ memberId: "newbie", cover: "A cover", by: "admin" }); return { ...w, invite: a.invite }; };
const fourAdmins = async () => {
  const w = await threeAdmins();
  await w.m.memberAdd({ memberId: "fourth", cover: "c", role: "admin", by: "admin" });
  await w.m.adminEndorse({ memberId: "fourth", by: "second" });
  const done = await w.m.adminEndorse({ memberId: "fourth", by: "third" });
  await w.m.enroll({ invite: done.invite, handle: "fourth", password: "fourth-passphrase-x" });
  return w;
};
/* `outside` absent is the helper's own probe (its `outside ?? ...`) */
/**
 * @param {string} op @param {Call} call @param {Object<string, string[]>} codes @param {Object<string, unknown>} values
 * @param {string[] | undefined} outside
 */
const holds = (op, call, codes, values, outside) => declaredOpHolds({ op, declaration: DECLARED_OPS[op], call,
  refusedNaming: named(codes), same: sameCode, values, outside });
/** @type {Object<string, string>} */
const BY_ADMIN = { by: "admin", viewer: "admin" };

/**
 * @typedef {Object} Case one declared op, as its test runs it
 * @property {string} id the requirement
 * @property {Call} call
 * @property {Object<string, string[]>} codes
 * @property {Object<string, unknown>} [values]
 * @property {string[]} [outside]
 */
/** @type {Object<string, Case>} */
const CASES = {
  adminendorse: { id: "R80", call: mk("adminendorse", { scene: async () => { const w = await world().group(); await w.m.memberAdd({ memberId: "third", cover: "c", role: "admin", by: "admin" }); return w; }, stamps: { by: "second" } }),
    codes: { memberId: ["NO_SUCH_MEMBER"] }, values: { memberId: "third" } },
  expertiseconfirm: { id: "R80", call: mk("expertiseconfirm", { scene: async () => { const w = await world().group("ann"); w.m.expertiseDeclare({ memberId: "ann", label: "CPA" }); return w; }, body: () => ({ by: "admin" }) }),
    codes: { memberId: ["NO_SUCH_MEMBER"], label: ["NOT_DECLARED"] }, values: { memberId: "ann", label: "CPA" } },
  expertisedeclare: { id: "R80", call: mk("expertisedeclare", { body: () => ({ memberId: "ann" }) }),
    codes: { label: ["EXPERTISE_NO_LABEL"] }, values: { label: "CPA" } },
  expertisewithdraw: { id: "R80", call: mk("expertisewithdraw", { scene: async () => { const w = await world().group("ann"); w.m.expertiseDeclare({ memberId: "ann", label: "CPA" }); w.m.expertiseConfirm({ memberId: "ann", label: "CPA", by: "admin" }); return w; }, stamps: { by: "second" } }),
    codes: { memberId: ["NO_SUCH_MEMBER"], label: ["NOT_DECLARED"], reason: ["NO_REASON"] }, values: { memberId: "ann", label: "CPA", reason: "the licence lapsed" } },
  memberpairingset: { id: "R80", call: mk("memberpairingset", { stamps: { by: "ann" } }),
    codes: { memberId: ["NO_SUCH_MEMBER"] }, values: { memberId: "ann", published: true } },
  adminremove: { id: "R81", call: mk("adminremove", { scene: fourAdmins, stamps: { by: "second" } }),
    codes: { memberId: ["NO_SUCH_MEMBER"], reason: ["NO_REASON"] }, values: { memberId: "third", reason: "lost trust" } },
  courtnoticeset: { id: "R81", call: mk("courtnoticeset", { stamps: BY_ADMIN }),
    codes: { choice: ["COURT_NOTICE_UNKNOWN_CHOICE"] }, values: { choice: "tell" } },
  enroll: { id: "R81", call: mk("enroll", { scene: invited, real: { invite: (w) => w.invite } }),
    codes: { invite: ["NO_SUCH_INVITATION"], handle: ["NO_HANDLE"], password: ["PASSWORD_TOO_SHORT"] }, values: { handle: "newbie", password: "a-long-enough-passphrase" } },
  founderhandleset: { id: "R81", call: mk("founderhandleset", { scene: async () => { const w = world(); await w.claim(); return w; }, stamps: BY_ADMIN }),
    codes: { handle: ["NO_HANDLE"] }, values: { handle: "steward" } },
  groupdescriptionset: { id: "R81", call: mk("groupdescriptionset", { stamps: BY_ADMIN }),
    codes: { kinds: ["GROUP_KIND_UNKNOWN"] }, values: { kinds: ["issue"] } },
  handlecheck: { id: "R81", call: mk("handlecheck", { scene: invited, real: { invite: (w) => w.invite } }),
    codes: { invite: ["NO_SUCH_INVITATION"] }, values: { handle: "newbie" } },
  hostingaccessset: { id: "R81", call: mk("hostingaccessset", { stamps: BY_ADMIN }),
    codes: { holders: ["NO_HOLDERS"] }, values: { holders: "the founder" } },
  invitelook: { id: "R81", call: mk("invitelook", { scene: invited, real: { invite: (w) => w.invite } }),
    codes: { invite: ["NO_SUCH_INVITATION"] } },
  invitewithdraw: { id: "R81", call: mk("invitewithdraw", { scene: invited, stamps: BY_ADMIN }),
    codes: { memberId: ["NO_SUCH_MEMBER"] }, values: { memberId: "newbie" } },
  joinlinkenable: { id: "R81", call: mk("joinlinkenable", { stamps: BY_ADMIN }),
    codes: { dailyCap: ["BAD_DAILY_CAP"] }, values: { dailyCap: 5 } },
  joinlinkinvite: { id: "R81", call: mk("joinlinkinvite", { scene: async () => { const w = await world().group(); return { ...w, link: w.m.joinLinkEnable({ dailyCap: 5, by: "admin" }).link }; }, real: { link: (w) => w.link } }),
    codes: { link: ["NO_SUCH_JOIN_LINK"], cover: ["NO_COVER"] }, values: { cover: "A cover" } },
  memberadd: { id: "R81", call: mk("memberadd", { stamps: BY_ADMIN }),
    codes: { memberId: ["BAD_MEMBER_ID"], cover: ["NO_COVER"], expertise: ["EXPERTISE_IS_NOT_ASSIGNED"] }, values: { memberId: "newcomer", cover: "A cover" },
    outside: ["undeclared_field_memberadd", "expertise"] },
  membercaps: { id: "R81", call: mk("membercaps", { stamps: BY_ADMIN }),
    codes: { memberId: ["NO_SUCH_MEMBER"], capabilities: ["BAD_CAPABILITY"] }, values: { memberId: "ann", capabilities: ["publish"] } },
  memberset: { id: "R81", call: mk("memberset", { stamps: BY_ADMIN }),
    codes: { memberId: ["NO_SUCH_MEMBER"], status: ["BAD_STATUS"] }, values: { memberId: "ann", status: "revoked" } },
  websitekeycreate: { id: "R81", call: mk("websitekeycreate", { stamps: BY_ADMIN }),
    codes: { dailyCap: ["BAD_DAILY_CAP"] }, values: { dailyCap: 5 } },
};

/** @param {string} op @returns {() => Promise<void>} */
const holdsCase = (op) => async () => {
  const c = CASES[op];
  if (!c) return assert.fail(`${op} is a case`);
  await holds(op, c.call, c.codes, c.values ?? {}, c.outside);
};
test("R80 member-roster declares adminendorse: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("adminendorse"));
test("R80 member-roster declares expertiseconfirm: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("expertiseconfirm"));
test("R80 member-roster declares expertisedeclare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("expertisedeclare"));
test("R80 member-roster declares expertisewithdraw: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("expertisewithdraw"));
test("R80 member-roster declares memberpairingset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("memberpairingset"));
test("R81 member-roster declares adminremove: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("adminremove"));
test("R81 member-roster declares courtnoticeset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("courtnoticeset"));
test("R81 member-roster declares enroll: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("enroll"));
test("R81 member-roster declares founderhandleset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("founderhandleset"));
test("R81 member-roster declares groupdescriptionset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("groupdescriptionset"));
test("R81 member-roster declares handlecheck: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("handlecheck"));
test("R81 member-roster declares hostingaccessset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("hostingaccessset"));
test("R81 member-roster declares invitelook: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("invitelook"));
test("R81 member-roster declares invitewithdraw: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("invitewithdraw"));
test("R81 member-roster declares joinlinkenable: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("joinlinkenable"));
test("R81 member-roster declares joinlinkinvite: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("joinlinkinvite"));
test("R81 member-roster declares memberadd: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("memberadd"));
test("R81 member-roster declares membercaps: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("membercaps"));
test("R81 member-roster declares memberset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("memberset"));
test("R81 member-roster declares websitekeycreate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", holdsCase("websitekeycreate"));

test("R80 R81 DECLARED_OPS declares exactly the ops of R80 and R81, each with the whole row, frozen", () => {
  const r80 = ["adminendorse", "expertiseconfirm", "expertisedeclare", "expertisewithdraw", "memberpairingset"];
  assert.deepEqual(Object.keys(CASES).filter((o) => CASES[o]?.id === "R80").sort(), r80);
  assert.equal(Object.keys(DECLARED_OPS).length, Object.keys(CASES).length, "R81's ops are the rest, and nothing else is declared");
  for (const op of Object.keys(CASES)) assert.ok(DECLARED_OPS[op], op);
  assert.ok(Object.isFrozen(DECLARED_OPS));
  for (const [op, d] of Object.entries(DECLARED_OPS)) {
    assert.deepEqual(Object.keys(d.fields).sort(), ["accepts", "requires"], op);
    assert.equal(typeof d.mutating, "boolean", op);
    assert.ok(typeof d.weight === "string" && d.weight, op);
    assert.ok(typeof d.description === "string" && d.description, op);
    assert.ok(d.classes === null || Array.isArray(d.classes), op);
    for (const r of d.fields.requires) for (const f of [r].flat()) assert.ok(d.fields.accepts.includes(f), `${op}: ${f} is required, so accepted`);
  }
  assert.equal(DECLARED_OPS.expertisewithdraw?.refusal, "NO_REASON");
  assert.deepEqual(DECLARED_OPS.expertisewithdraw?.stamps, ["viewer", "by"]);
});

test("R80 expertiseconfirm accepts withdraw: with withdraw: true it is accepted by the declaration and withdraws as before", async () => {
  const confirm = DECLARED_OPS.expertiseconfirm;
  if (!confirm) return assert.fail("expertiseconfirm is declared");
  assert.ok(confirm.fields.accepts.includes("withdraw"));
  assert.ok(!confirm.fields.requires.flat().includes("withdraw"));
  const w = await world().group("ann");
  w.m.expertiseDeclare({ memberId: "ann", label: "CPA" });
  w.m.expertiseConfirm({ memberId: "ann", label: "CPA", by: "admin" });
  const r = await w.ops("", { memberId: "ann", label: "CPA", by: "second", withdraw: true }).expertiseconfirm();
  assert.deepEqual([r.ok, r.state], [true, "withdrawn"]);
});

/* the ids the descriptions are localized under, each named here (K874); `expertisewithdraw`'s is the design's key */
const DESCRIPTION_IDS = [
  "member-roster.declared.adminendorse",
  "member-roster.declared.adminremove",
  "member-roster.declared.courtnoticeset",
  "member-roster.declared.enroll",
  "member-roster.declared.expertiseconfirm",
  "member-roster.declared.expertisedeclare",
  "member-roster.declared.founderhandleset",
  "member-roster.declared.groupdescriptionset",
  "member-roster.declared.handlecheck",
  "member-roster.declared.hostingaccessset",
  "member-roster.declared.invitelook",
  "member-roster.declared.invitewithdraw",
  "member-roster.declared.joinlinkenable",
  "member-roster.declared.joinlinkinvite",
  "member-roster.declared.memberadd",
  "member-roster.declared.membercaps",
  "member-roster.declared.memberpairingset",
  "member-roster.declared.memberset",
  "member-roster.declared.websitekeycreate",
];

test("R80 R81 the words of the declarations: expertisewithdraw's description is the design's key, the others are English localized once under their own ids", () => {
  assert.equal(DECLARED_OPS.expertisewithdraw?.description, "act.owed_expertisewithdraw.does");
  assert.deepEqual(DESCRIPTION_IDS.map((id) => id.slice("member-roster.declared.".length)).sort(),
    Object.keys(DECLARED_OPS).filter((o) => o !== "expertisewithdraw").sort(), "one id for each of the other ops, no more");
  for (const op of Object.keys(DECLARED_OPS).filter((o) => o !== "expertisewithdraw")) {
    const d = DECLARED_OPS[op]?.description;
    assert.ok(typeof d === "string" && d.length > 10 && d !== `member-roster.declared.${op}`, `${op}: the words, not the id`);
    assert.equal(d.includes("{"), false, `${op}: no placeholder`);
  }
});
