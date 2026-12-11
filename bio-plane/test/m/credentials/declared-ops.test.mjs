/* credentials R82 (T51; K4168, K4202): each op this module declares in DECLARED_OPS is held true against the op as the door runs
   it (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is
   refused naming it, and a field outside accepts is dropped or refused naming it. The ops the ops map holds are called through
   it, `url` carrying the control plane's stamps and the fields as the body; `signerregisterown` and `signerrevokeown` are the
   screens' names for the arms the store door routes as `signerregister` and `signerrevoke` (op-declarations R21), which call
   this module's services with the body and the stamped `by`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, credentialsOps, Credentials } from "../../../src/credentials/index.mjs";
import { world, PASSWORD } from "./fixture.mjs";
/** @import { MovedServices } from "../../../src/credentials/index.mjs" */


/* the fields a call sends, as the declaration helper builds them: each field's name and its sample value */
/** @typedef {{[field: string]: unknown}} Fields */

/* an answer's verdict: whether it is done, and its code or else its reason */
/** @param {unknown} a */
const verdict = (a) => typeof a === "object" && a !== null
  ? ["ok" in a ? a.ok : undefined, ("code" in a ? a.code : undefined) ?? ("reason" in a ? a.reason : undefined)]
  : [undefined, undefined];
/* two answers agree when they are both done or both refused for the same reason, whatever the instants and secrets in them */
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => {
  const [vx, vy] = [verdict(x), verdict(y)];
  return !!x && !!y && vx[0] === vy[0] && vx[1] === vy[1];
};
/* a refusal names a field by one of the field's codes (code, reason or error), the table's, never by guessing at its words */
/** @param {{[field: string]: string[]}} codes */
const named = (codes) => {
  const byField = new Map(Object.entries(codes));
  /** @param {unknown} answer @param {string} field */
  return (answer, field) => !!answer && typeof answer === "object"
    && (byField.get(field) || []).some((c) => ("code" in answer && answer.code === c) || ("reason" in answer && answer.reason === c)
      || ("error" in answer && answer.error === c));
};

/* ann and bob active, the founder claimed; signed in, ann's session token beside the world */
const group = async () => world().group("ann", "bob");
const signedIn = async () => {
  const w = await group();
  const l = await w.c.login({ handle: "ann", password: PASSWORD("ann") });
  assert.equal(l.ok, true);
  if (!("token" in l)) assert.fail("signed in");
  return { w, token: l.token };
};

/* the ops map as the door builds it for one call: the stamps in the address, every field the caller sent as the body */
/** @param {Credentials & MovedServices} c the kind credentialsOf answers @param {string} op @param {{[stamp: string]: string}} stamps @param {unknown} fields */
const door = (c, op, stamps, fields) =>
  credentialsOps(c, new URL("http://x/?" + new URLSearchParams([["op", op], ...Object.entries(stamps)])), fields, { VERSION: "test-build" });

/* the call the declaration is held against, each asked of a fresh world */
/** @param {(fields: Fields) => unknown} run @returns {(fields: Fields) => unknown} */
const asCall = (run) => run;

test("R82 credentials declares bootstrap: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "bootstrap", declaration: DECLARED_OPS.bootstrap, same: sameCode, outside: undefined,
    call: asCall(async (given) => door(world().c, "bootstrap", { fp: "fp-1" }, given).bootstrap()) });
});

test("R82 credentials declares bootstrap's members: the screens' field is accepted (not required), and an undeclared field is still dropped (control)", async () => {
  assert.equal(DECLARED_OPS.bootstrap.fields.accepts.includes("members"), true);
  assert.deepEqual(DECLARED_OPS.bootstrap.fields.requires, []);
  await declaredOpHolds({ op: "bootstrap", declaration: DECLARED_OPS.bootstrap, same: sameCode,
    call: asCall(async (given) => door(world().c, "bootstrap", { fp: "fp-1" }, given).bootstrap()),
    outside: ["undeclared_field_bootstrap"] });
});

test("R82 credentials declares claim: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "claim", declaration: DECLARED_OPS.claim, same: sameCode, outside: undefined,
    call: asCall(async (given) => door(world().c, "claim", { fp: "fp-1" }, given).claim()),
    refusedNaming: named({ password: ["PASSWORD_TOO_SHORT"] }), values: { password: "a-long-enough-password" } });
});

test("R82 credentials declares login: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  /* R4's one refusal answers a call missing either field, and names neither (it must not tell which arm refused) */
  await declaredOpHolds({ op: "login", declaration: DECLARED_OPS.login, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await group()).c, "login", {}, given).login()),
    refusedNaming: named({ handle: ["SIGN_IN_REFUSED"], password: ["SIGN_IN_REFUSED"] }),
    values: { handle: "ann", password: PASSWORD("ann") } });
});

test("R82 credentials declares passwordreset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => {
    const w = await group();
    const made = w.c.passwordResetLinkMake({ member: "ann", by: "admin" });
    assert.equal(made.ok, true);
    if (!("link" in made)) assert.fail("a link made");
    return { w, link: made.link };
  };
  await declaredOpHolds({ op: "passwordreset", declaration: DECLARED_OPS.passwordreset, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await setup();
      return door(env.w.c, "passwordreset", {}, "link" in given ? { ...given, link: env.link } : given).passwordreset();
    }),
    refusedNaming: named({ link: ["RESET_LINK_DEAD"], password: ["PASSWORD_TOO_SHORT"] }), values: { password: "a-brand-new-passphrase" } });
});

test("R82 credentials declares passwordresetlink: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "passwordresetlink", declaration: DECLARED_OPS.passwordresetlink, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await group()).c, "passwordresetlink", { by: "admin" }, given).passwordresetlink()),
    refusedNaming: named({ member: ["RESET_LINK_MEMBER_NOT_ACTIVE"] }), values: { member: "ann" } });
});

test("R82 credentials declares reauth: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "reauth", declaration: DECLARED_OPS.reauth, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await signedIn();
      return door(env.w.c, "reauth", { session: env.token }, given).reauth();
    }),
    refusedNaming: named({ password: ["SIGN_IN_REFUSED"] }), values: { password: PASSWORD("ann") } });
});

test("R82 credentials declares recover: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => {
    const w = await group();
    const issued = w.c.recoveryCodesIssue({ by: "ann" });
    assert.equal(issued.ok, true);
    if (!("codes" in issued)) assert.fail("codes issued");
    return { w, code: issued.codes[0] };
  };
  await declaredOpHolds({ op: "recover", declaration: DECLARED_OPS.recover, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await setup();
      return door(env.w.c, "recover", {}, "code" in given ? { ...given, code: env.code } : given).recover();
    }),
    refusedNaming: named({ handle: ["RECOVERY_REFUSED"], code: ["RECOVERY_REFUSED"], password: ["PASSWORD_TOO_SHORT"] }),
    values: { handle: "ann", password: "a-brand-new-passphrase" } });
});

test("R82 credentials declares recoverycodesissue: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "recoverycodesissue", declaration: DECLARED_OPS.recoverycodesissue, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await group()).c, "recoverycodesissue", { by: "ann" }, given).recoverycodesissue()) });
});

test("R82 credentials declares securitymap: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  /* a missing or unreadable bound is refused SECURITY_PERIOD_INVALID, whose `what` names it (R45, R49) */
  const to = new Date(Math.floor(Date.now() / 3600e3) * 3600e3).toISOString(), from = new Date(Date.parse(to) - 6 * 3600e3).toISOString();
  await declaredOpHolds({ op: "securitymap", declaration: DECLARED_OPS.securitymap, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await group()).c, "securitymap", { by: "admin" }, given).securitymap()),
    refusedNaming: named({ from: ["SECURITY_PERIOD_INVALID"], to: ["SECURITY_PERIOD_INVALID"] }), values: { from, to } });
});

test("R82 credentials declares setpassword: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "setpassword", declaration: DECLARED_OPS.setpassword, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await signedIn();
      return door(env.w.c, "setpassword", { by: "member:ann", session: env.token }, given).setpassword();
    }),
    refusedNaming: named({ current: ["CURRENT_PASSWORD_WRONG"], password: ["PASSWORD_TOO_SHORT"] }),
    values: { current: PASSWORD("ann"), password: "a-brand-new-passphrase" } });
});

test("R82 credentials declares signeradd: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "signeradd", declaration: DECLARED_OPS.signeradd, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await group()).c, "signeradd", { by: "admin" }, given).signeradd()),
    refusedNaming: named({ keyB64: ["BAD_KEY"], memberId: ["NO_SUCH_MEMBER"] }), values: { keyB64: "AAAAnewkey", memberId: "ann" } });
});

test("R82 credentials declares signerset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => {
    const w = await group();
    assert.equal(w.c.signerAdd({ keyB64: "AAAAannkey", memberId: "ann", by: "admin" }).ok, true);
    return w;
  };
  await declaredOpHolds({ op: "signerset", declaration: DECLARED_OPS.signerset, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await setup()).c, "signerset", { by: "admin" }, given).signerset()),
    refusedNaming: named({ keyB64: ["NO_SUCH_KEY"], status: ["BAD_STATUS"] }), values: { keyB64: "AAAAannkey", status: "revoked" } });
});

test("R82 credentials declares signerregisterown: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  /* the store door's arm: this module's service with the body and the stamped `by` (here "ann"); of the body, the
     service reads `keyB64` and `comment`, and the calls held here send no `comment` */
  await declaredOpHolds({ op: "signerregisterown", declaration: DECLARED_OPS.signerregisterown, same: sameCode, outside: undefined,
    call: asCall(async (given) => (await group()).c.signerRegisterOwn({ keyB64: given.keyB64, by: "ann" })),
    refusedNaming: named({ keyB64: ["BAD_KEY"] }), values: { keyB64: "AAAAannnewkey" } });
});

test("R82 credentials declares signerknown: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => {
    const w = await group();
    assert.equal(w.c.signerRegisterOwn({ keyB64: "AAAAannkey", by: "ann" }).ok, true);
    return w;
  };
  /* R83: the key from the body, the administrator from the door's stamp; an absent key is R6's BAD_KEY */
  await declaredOpHolds({ op: "signerknown", declaration: DECLARED_OPS.signerknown, same: sameCode, outside: undefined,
    call: asCall(async (given) => door((await setup()).c, "signerknown", { by: "admin" }, given).signerknown()),
    refusedNaming: named({ keyB64: ["BAD_KEY"] }), values: { keyB64: "AAAAannkey" } });
});

test("R82 credentials declares signerrevokeown: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  const setup = async () => {
    const w = await group();
    assert.equal(w.c.signerRegisterOwn({ keyB64: "AAAAannkey", by: "ann" }).ok, true);
    return w;
  };
  /* the store door's arm: this module's service with the body and the stamped `by` (here "ann"); of the body, the
     service reads `keyB64` alone */
  await declaredOpHolds({ op: "signerrevokeown", declaration: DECLARED_OPS.signerrevokeown, same: sameCode, outside: undefined,
    call: asCall(async (given) => (await setup()).c.signerRevokeOwn({ keyB64: given.keyB64, by: "ann" })),
    refusedNaming: named({ keyB64: ["NO_SUCH_KEY"] }), values: { keyB64: "AAAAannkey" } });
});

test("R82 credentials declares signout: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "signout", declaration: DECLARED_OPS.signout, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await signedIn();
      return door(env.w.c, "signout", { session: env.token }, given).signout();
    }) });
});

test("R82 credentials declares signouteverywhere: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "signouteverywhere", declaration: DECLARED_OPS.signouteverywhere, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await signedIn();
      return door(env.w.c, "signouteverywhere", { session: env.token }, given).signouteverywhere();
    }) });
});

test("R82 credentials declares unlock: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "unlock", declaration: DECLARED_OPS.unlock, same: sameCode, outside: undefined,
    call: asCall(async (given) => {
      const env = await signedIn();
      return door(env.w.c, "unlock", { session: env.token }, given).unlock();
    }),
    refusedNaming: named({ password: ["SIGN_IN_REFUSED"] }), values: { password: PASSWORD("ann") } });
});

test("R82 every declared op is one this module serves: an arm of its ops map, or the service the store door's arm calls for the screens' own-key names; control: an op it does not serve is not declared", async () => {
  const w = await group();
  const arms = credentialsOps(w.c, new URL("http://x/?"), null, {});
  /** @type {ReadonlyArray<"aicredentialmint" | "aicredentialrevoke" | "aicredentials" | "aicredentiallook" | "bootstrap" | "claim" | "login" | "setpassword" | "session" | "unlock" | "reauth" | "passwordresetlink" | "passwordresetlook" | "passwordreset" | "signout" | "signouteverywhere" | "securitymap" | "recoverycodesissue" | "recoverycodesstate" | "recover" | "signeradd" | "signerlist" | "signerset" | "signerknown" | "aigrantmint" | "keyedserviceset" | "keyedserviceswitch" | "keyedservices" | "securitycount">} the ops map's arms, by name */
  const ARMS = ["aicredentialmint", "aicredentialrevoke", "aicredentials", "aicredentiallook", "bootstrap", "claim", "login",
    "setpassword", "session", "unlock", "reauth", "passwordresetlink", "passwordresetlook", "passwordreset", "signout",
    "signouteverywhere", "securitymap", "recoverycodesissue", "recoverycodesstate", "recover", "signeradd", "signerlist",
    "signerset", "signerknown", "aigrantmint", "keyedserviceset", "keyedserviceswitch", "keyedservices", "securitycount"];
  /** @param {string} op */
  const armOf = (op) => { const name = ARMS.find((n) => n === op); return name === undefined ? undefined : arms[name]; };
  const viaDoor = new Map([["signerregisterown", typeof Credentials.prototype.signerRegisterOwn],
                           ["signerrevokeown", typeof Credentials.prototype.signerRevokeOwn]]);
  for (const op of Object.keys(DECLARED_OPS)) {
    const served = viaDoor.get(op);
    if (served !== undefined) assert.equal(served, "function", op);
    else assert.equal(typeof armOf(op), "function", op);
  }
  /* an op served elsewhere (the control plane's route to the member's own runner) has no arm here and no row */
  assert.equal("subscriptionsignin" in arms ? typeof arms.subscriptionsignin : "undefined", "undefined");
  assert.equal(Object.hasOwn(DECLARED_OPS, "subscriptionsignin"), false);
  /* every row states the shape the registry takes */
  for (const [op, row] of Object.entries(DECLARED_OPS)) {
    /** @type {readonly string[]} */
    const accepts = row.fields.accepts;
    assert.equal(typeof row.mutating, "boolean", op);
    assert.ok(Array.isArray(row.fields.accepts) && Array.isArray(row.fields.requires), op);
    for (const r of row.fields.requires) assert.ok([r].flat().every((f) => accepts.includes(f)), `${op}: ${r} is required, so accepted`);
  }
});
