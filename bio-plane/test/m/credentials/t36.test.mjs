/* T36 (T36-7; DEC-172, K1957; K1946 T1, T3; K2038, N743, N744), at the interface: each outside security tool's
   credentials held under R29 (a set of named fields as one value; a set with no key removes it); the group's setting
   that keeps its material away from every assistant (R51, R52) and what it refuses (R35, with R27 and R32); a member's
   own account always served otherwise (K1757's "the group's key only" retired); the tally's totals for a period (R49);
   and the store-internal route `securitycount` (R50). R45's failure answer is in t35-tally.test.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, PASSWORD, SEAL } from "./fixture.mjs";
import { ACCOUNT_CHECKS, KEYED_SERVICE_CHECKS, SIGN_IN_CHECKS, SECURITY_KINDS, SECURITY_SERVICE_PREFIX,
         credentialsOf } from "../../../src/credentials/index.mjs";
import { notAnAdmin } from "../../../src/membership/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";

/** @import { TestSql } from './fixture.mjs' */

const H = 3600e3;
/** @param {object | null} r an answer */
const shape = (r) => {
  if (r === null) assert.fail("an answer, not null");
  return { ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined, code: "code" in r ? r.code : undefined,
    check: "check" in r ? r.check : undefined, translation: "translation" in r ? r.translation : undefined };
};
/** @param {Readonly<{check: string, translation: unknown}>} entry the code's row of its table @param {string} code */
const row = (entry, code) => ({ ok: false, reason: code, code, check: entry.check, translation: entry.translation });
/** @param {string | null} member */
const ask = (member) => ({ kind: "ask", member });
/** @param {number} ms */
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, "Z");
/** @param {number} t @param {() => void} fn */
async function at(t, fn) {
  const real = Date.now;
  Date.now = () => t;
  try { return await fn(); } finally { Date.now = real; }
}
/** @param {{sql: TestSql}} w @param {string} kind @param {number} hour @param {number} n @param {string} [country] */
const lay = (w, kind, hour, n, country = "") =>
  w.sql.exec(`INSERT INTO security_counts (kind, hour, country, count) VALUES (?,?,?,?)
              ON CONFLICT(kind, hour, country) DO UPDATE SET count=count+excluded.count`, kind, hour, country, n);

/* ===== R29: the security tools' keys ===== */

const FIELDS = { service_account_key: '{"type":"service_account","private_key":"-----SENTINEL-PK-77-----"}', tenant: "t-SENT-3" };

test("R29 a security tool's credentials are held under `security:<tool_id>` by an active administrator only, as one key or a set of named fields held as one value, answered to the in-plane caller as set only while on; sealed and never shown", async () => {
  const w = await world().group("ann", "dee");
  w.m.memberSet({ memberId: "dee", status: "revoked", by: "admin" });
  assert.equal(SECURITY_SERVICE_PREFIX, "security:");
  const before = w.snapshot();
  for (const by of ["ann", "dee", "nobody", "class:admin", "class:ai", null])
    assert.deepEqual(await w.c.keyedServiceSet({ service: "security:t1", key: FIELDS, by }),
      notAnAdmin(by, localize("credentials.index.setting_the_teams_key", "setting the team's key for an outside service")), String(by));
  assert.equal(w.snapshot(), before, "no refusal writes");
  /* a set of named fields: held, off when first set, answered as the object it was set as once on */
  const s = await w.c.keyedServiceSet({ service: "security:t1", key: FIELDS, by: "second" });
  assert.deepEqual({ ...s, set_at: null }, { ok: true, service: "security:t1", held: true, set_at: null });
  assert.deepEqual(shape(await w.c.keyedServiceFor({ service: "security:t1" })), row(KEYED_SERVICE_CHECKS.KEYED_SERVICE_OFF, "KEYED_SERVICE_OFF"),
    "off by default");
  const switched = w.c.keyedServiceSwitch({ service: "security:t1", on: true, by: "admin" });
  assert.deepEqual(switched !== null && "on" in switched ? switched.on : undefined, true);
  assert.deepEqual(await w.c.keyedServiceFor({ service: "security:t1" }), { ok: true, service: "security:t1", key: FIELDS });
  /* one key, a string, for another tool; each tool its own */
  await w.c.keyedServiceSet({ service: "security:scanii-1", key: "scanii-SENTINEL-key", by: "admin" });
  w.c.keyedServiceSwitch({ service: "security:scanii-1", on: true, by: "admin" });
  assert.deepEqual(await w.c.keyedServiceFor({ service: "security:scanii-1" }), { ok: true, service: "security:scanii-1", key: "scanii-SENTINEL-key" });
  /* a set replaces a key and a key a set, one row, the switch kept */
  await w.c.keyedServiceSet({ service: "security:scanii-1", key: { api_key: "k2", api_secret: "s2" }, by: "admin" });
  const asSet = await w.c.keyedServiceFor({ service: "security:scanii-1" });
  assert.ok(asSet !== null && asSet.ok === true);
  assert.deepEqual(asSet.key, { api_key: "k2", api_secret: "s2" });
  await w.c.keyedServiceSet({ service: "security:scanii-1", key: "k3", by: "admin" });
  const asKey = await w.c.keyedServiceFor({ service: "security:scanii-1" });
  assert.ok(asKey !== null && asKey.ok === true);
  assert.equal(asKey.key, "k3");
  assert.equal(w.row(`SELECT COUNT(*) AS n FROM keyed_services WHERE service='security:scanii-1'`)?.n, 1);
  /* listed after the named services, by service, never a key */
  const listed = w.c.keyedServices().services;
  assert.deepEqual(listed.map((x) => [x.service, x.held, x.on, x.set_by]),
    [["courtlistener", false, false, null], ["security:scanii-1", true, true, "admin"], ["security:t1", true, true, "second"]]);
  /* sealed: no table, answer or route carries a field, the whole set, or its digest */
  const { createHash } = await import("node:crypto");
  const dump = w.snapshot();
  const said = JSON.stringify([listed, w.ops("by=admin").keyedservices(), s]);
  for (const secret of [FIELDS.service_account_key, FIELDS.tenant, "SENTINEL-PK-77", "scanii-SENTINEL-key", JSON.stringify(FIELDS)]) {
    assert.ok(!dump.includes(secret) && !said.includes(secret), secret);
    assert.ok(!dump.includes(createHash("sha256").update(secret).digest("hex")), `${secret}: its digest`);
  }
  assert.equal(w.core.declared.get("keyed_services").classes.export, "never");
  /* sealed under its own service and form: a set moved under another tool does not open, nor relabelled a key */
  w.sql.exec(`UPDATE keyed_services SET form='key' WHERE service='security:t1'`);
  assert.deepEqual(shape(await w.c.keyedServiceFor({ service: "security:t1" })), row(ACCOUNT_CHECKS.ACCOUNT_SEAL_UNAVAILABLE, "ACCOUNT_SEAL_UNAVAILABLE"));
  w.sql.exec(`UPDATE keyed_services SET form='fields' WHERE service='security:t1'`);
  w.sql.exec(`UPDATE keyed_services SET sealed=(SELECT sealed FROM keyed_services WHERE service='security:t1'),
              iv=(SELECT iv FROM keyed_services WHERE service='security:t1'), form='fields' WHERE service='security:scanii-1'`);
  assert.deepEqual(shape(await w.c.keyedServiceFor({ service: "security:scanii-1" })), row(ACCOUNT_CHECKS.ACCOUNT_SEAL_UNAVAILABLE, "ACCOUNT_SEAL_UNAVAILABLE"));
  const other = credentialsOf({ storage: { sql: w.sql } }, { record: w.core, membership: w.m, sealSecret: `${SEAL}-other` });
  assert.deepEqual(shape(await other.keyedServiceFor({ service: "security:t1" })), row(ACCOUNT_CHECKS.ACCOUNT_SEAL_UNAVAILABLE, "ACCOUNT_SEAL_UNAVAILABLE"));
  assert.deepEqual(await w.c.keyedServiceFor({ service: "security:t1" }), { ok: true, service: "security:t1", key: FIELDS });
});

test("R29 a set with no key removes the service's key and the service is off: for a security tool (file-safety R30) and the named service alike; an administrator's act only; removing none answers removed: false", async () => {
  const w = await world().group("ann");
  for (const service of ["security:t1", "courtlistener"]) {
    await w.c.keyedServiceSet({ service, key: { api_key: "k" }, by: "admin" });
    w.c.keyedServiceSwitch({ service, on: true, by: "admin" });
    const on = await w.c.keyedServiceFor({ service });
    assert.ok(on !== null, service);
    assert.equal(on.ok, true, service);
    const before = w.snapshot();
    assert.deepEqual(await w.c.keyedServiceSet({ service, by: "ann" }), notAnAdmin("ann", localize("credentials.index.setting_the_teams_key", "setting the team's key for an outside service")));
    assert.equal(w.snapshot(), before, "a refused removal removes nothing");
    for (const key of [undefined, null]) {
      const r = await w.c.keyedServiceSet({ service, key, by: "second" });
      assert.deepEqual(r, { ok: true, service, held: false, removed: key === undefined }, `${service} ${String(key)}`);
    }
    assert.deepEqual(shape(await w.c.keyedServiceFor({ service })), row(KEYED_SERVICE_CHECKS.KEYED_SERVICE_OFF, "KEYED_SERVICE_OFF"), service);
    assert.equal(w.row(`SELECT COUNT(*) AS n FROM keyed_services WHERE service=?`, service)?.n, 0, "nothing of it is kept");
    /* set again: off again until switched on */
    await w.c.keyedServiceSet({ service, key: "k2", by: "admin" });
    assert.deepEqual(shape(await w.c.keyedServiceFor({ service })), row(KEYED_SERVICE_CHECKS.KEYED_SERVICE_OFF, "KEYED_SERVICE_OFF"), `${service}: off again`);
  }
  assert.deepEqual(w.c.keyedServices().services.map((x) => x.service), ["courtlistener", "security:t1"]);
  /* the route: the body's set, the stamp's `by`, and a body with no key removes */
  const t9 = await w.ops("by=admin", { service: "security:t9", key: { a: "b" } }).keyedserviceset();
  assert.ok(t9 !== null && t9.ok === true);
  assert.equal(t9.held, true);
  assert.deepEqual(await w.ops("by=admin", { service: "security:t9" }).keyedserviceset(),
    { ok: true, service: "security:t9", held: false, removed: true });
  const t9Ann = await w.ops("by=ann", { service: "security:t9", by: "admin" }).keyedserviceset();
  assert.ok(t9Ann !== null && t9Ann.ok === false);
  assert.equal(t9Ann.reason, "NOT_AN_ADMIN");
});

/* ===== R51, R52: keeping the group's material away from AI ===== */

/* ===== R35 with R27 and R32: keep-away refuses every account; otherwise a member's own is always served ===== */

async function servedWorld() {
  const w = await world().group("ann", "bob");
  await w.c.accountReferenceSet({ member: "ann", kind: "apikey", secret: "sk-ant-api03-ANN", by: "ann" });
  w.c.accountUsesSet({ owner: "member:ann", switch: "standing", on: true, by: "ann" });
  await w.c.groupKeySet({ key: "sk-ant-api03-GROUP", by: "admin" });
  w.c.groupKeySwitch({ on: true, by: "admin" });
  w.c.accountUsesSet({ owner: "group", switch: "standing", on: true, by: "admin" });
  w.c.groupKeyNoticeSeen({ member: "bob", by: "bob" });
  /** @param {string} id */
  const tokenOf = async (id) => {
    const r = await w.c.login({ handle: `${id}`, password: PASSWORD(id) });
    if (!("token" in r)) assert.fail(`${id} signs in`);
    return r.token;
  };
  const ann = await tokenOf("ann");
  const bob = await tokenOf("bob");
  return { ...w, session: { ann, bob } };
}

test("R35 while the group keeps its material away every account is refused AI_KEPT_AWAY (C-29.31) with R52's reason, who and when, before any account is read: the member's own reference and the group key alike, for every act and every caller; R27 and R32 are refused the same, minting nothing", async () => {
  const w = await servedWorld();
  const annServed = await w.c.accountFor({ member: "ann", act: ask("ann") });
  assert.ok(annServed.ok === true);
  assert.equal(annServed.level, "member");
  const bobServed = await w.c.accountFor({ member: "bob", act: ask("bob") });
  assert.ok(bobServed.ok === true);
  assert.equal(bobServed.level, "group");
  const set = w.c.aiKeepAwaySet({ on: true, reason: "A confidentiality order.", by: "second" });
  assert.ok(set.ok === true);
  const keepAway = { reason: "A confidentiality order.", set_by: "second", set_at: set.set_at };
  /** @param {object} r @param {string} label */
  const want = (r, label) => {
    assert.deepEqual(shape(r), row(ACCOUNT_CHECKS.AI_KEPT_AWAY, "AI_KEPT_AWAY"), label);
    assert.deepEqual("keep_away" in r ? r.keep_away : undefined, keepAway, label);
  };
  /* the refusal carries the setting's reason, who and when, as R52 answers them */
  const kept = await w.c.accountFor({ member: "ann", act: ask("ann") });
  assert.deepEqual(Object.keys(kept).sort(), ["check", "code", "detail", "keep_away", "ok", "reason", "translation"]);
  assert.ok(kept.ok === false);
  const { on, uses, ...state } = w.c.aiKeepAwayState();
  assert.deepEqual([on, kept.keep_away], [true, state]);
  const before = w.snapshot();
  for (const [member, act] of [["ann", ask("ann")], ["ann", { kind: "run", member: "ann" }], ["ann", { kind: "standing", member: "ann" }],
                               ["bob", ask("bob")], ["bob", { kind: "run", member: "bob" }], ["ann", ask("bob")], ["class:ai", ask("class:ai")],
                               ["ghost", ask("ghost")], [null, null]]) {
    want(await w.c.accountFor({ member, act }), `accountFor ${member} ${JSON.stringify(act)}`);
    want(await w.c.accountReferenceFor({ member, act }), `accountReferenceFor ${member}`);
  }
  for (const id of /** @type {const} */ (["ann", "bob"])) {
    want(await w.c.aiGrantMint({ member: id, by: id, session: w.session[id] }), `R27 ${id}`);
    want(await w.c.aiGrantMintStanding({ member: id, question: "what is new?" }), `R32 ${id}`);
  }
  assert.equal(w.snapshot(), before, "nothing read, unsealed, minted or written");
  /* before any account is read: a reference that would not open is not reached */
  const other = credentialsOf({ storage: { sql: w.sql } }, { record: w.core, membership: w.m, sealSecret: "another-secret" });
  want(await other.accountFor({ member: "ann", act: ask("ann") }), "before the seal");
  /* R22's own-act refusals still come first for the mint: they are about the caller, not an account */
  const notYours = await w.c.aiGrantMint({ member: "ann", by: "bob", session: w.session.bob });
  assert.ok(notYours.ok === false);
  assert.equal(notYours.reason, "NOT_YOUR_ACCOUNT");
  /* turned off: served again, each as before */
  w.c.aiKeepAwaySet({ on: false, by: "admin" });
  const annAgain = await w.c.accountFor({ member: "ann", act: ask("ann") });
  assert.ok(annAgain.ok === true);
  assert.equal(annAgain.level, "member");
  const bobAgain = await w.c.accountFor({ member: "bob", act: ask("bob") });
  assert.ok(bobAgain.ok === true);
  assert.equal(bobAgain.level, "group");
  assert.equal((await w.c.aiGrantMint({ member: "ann", by: "ann", session: w.session.ann })).ok, true);
  assert.equal((await w.c.aiGrantMintStanding({ member: "bob", question: "q" })).ok, true);
  /* a setting that cannot be read keeps everything away (fail closed), naming that it could not be read */
  w.sql.exec(`DROP TABLE ai_keep_away`);
  const unread = await w.c.accountFor({ member: "ann", act: ask("ann") });
  assert.ok(unread.ok === false);
  assert.deepEqual([shape(unread), unread.keep_away], [row(ACCOUNT_CHECKS.AI_KEPT_AWAY, "AI_KEPT_AWAY"), { reason: null, set_by: null, set_at: null }]);
  assert.match(unread.detail, /could not be read/);
});

test("R35 R52 the refusal carries the reason R52 answers, in the administrator's words", async () => {
  const w = await servedWorld();
  const words = "Our counsel asked us to keep case material away from every AI service until the appeal is decided.";
  w.c.aiKeepAwaySet({ on: true, reason: words, by: "admin" });
  for (const r of [await w.c.accountFor({ member: "ann", act: ask("ann") }), await w.c.accountFor({ member: "bob", act: ask("bob") }),
                   await w.c.aiGrantMint({ member: "ann", by: "ann", session: w.session.ann }),
                   await w.c.aiGrantMintStanding({ member: "bob", question: "q" })]) {
    if (!(r.ok === false && "keep_away" in r && typeof r.keep_away === "object" && r.keep_away !== null
      && "reason" in r.keep_away)) assert.fail("AI_KEPT_AWAY, with its keep_away");
    assert.equal(r.reason, "AI_KEPT_AWAY");
    assert.equal(r.keep_away.reason, words);
    assert.equal(r.keep_away.reason, w.c.aiKeepAwayState().reason);
  }
});

/* ===== R49: the counts for a period ===== */

test("R49 securityTotals answers R44's counts for the hours that start at or after `from` and before `to`, each kind summed over every country and the counts not placed; it names no country, writes nothing and is reached by no route", async () => {
  const w = await world().group();
  const NOW = (Math.floor(Date.now() / H) + 48) * H + 30 * 60e3, HOUR = Math.floor(NOW / H);
  lay(w, "signin", HOUR - 3, 2, "");
  lay(w, "signin", HOUR - 3, 3, "DE");
  lay(w, "credential", HOUR - 2, 4, "US");
  lay(w, "credential", HOUR - 2, 1, "");
  lay(w, "rate", HOUR - 1, 7, "BR");
  lay(w, "handover", HOUR, 5, "");
  lay(w, "through", HOUR - 4, 1, "");
  lay(w, "signin", HOUR - 24 * 100, 9, "CN");   /* older than any count kept, still summed if asked */
  const before = w.snapshot();
  await at(NOW, () => {
    const all = w.c.securityTotals({ from: iso((HOUR - 3) * H), to: iso((HOUR + 1) * H) });
    assert.deepEqual(Object.keys(all).sort(), ["counts", "from", "ok", "to"]);
    assert.deepEqual(all, { ok: true, from: iso((HOUR - 3) * H), to: iso((HOUR + 1) * H),
      counts: { signin: 5, credential: 5, rate: 7, handover: 5, through: 0 } });
    assert.deepEqual(Object.keys(all.counts), [...SECURITY_KINDS], "keyed by the five kinds");
    /* an hour counts when it starts at or after `from` and before `to` */
    const before = w.c.securityTotals({ from: (HOUR - 3) * H + 1, to: (HOUR - 1) * H });
    assert.deepEqual("counts" in before ? before.counts : undefined,
      { signin: 0, credential: 5, rate: 0, handover: 0, through: 0 }, "HOUR-3 starts before from; HOUR-1 starts at to");
    const atFrom = w.c.securityTotals({ from: (HOUR - 1) * H, to: (HOUR - 1) * H + 1 });
    assert.deepEqual("counts" in atFrom ? atFrom.counts?.rate : undefined, 7, "an hour starting at from");
    const asText = w.c.securityTotals({ from: String((HOUR - 5) * H), to: iso(NOW) });
    assert.deepEqual("counts" in asText ? asText.counts?.through : undefined, 1, "milliseconds as text");
    const long = w.c.securityTotals({ from: NOW - 200 * 24 * H, to: NOW });
    assert.deepEqual("counts" in long ? long.counts?.signin : undefined, 14, "no bound on the period");
    const said = JSON.stringify(w.c.securityTotals({ from: NOW - 200 * 24 * H, to: NOW }));
    for (const c of ["DE", "US", "BR", "CN"]) assert.ok(!said.includes(`"${c}"`), `names no country: ${c}`);
  });
  assert.equal(w.snapshot(), before, "it writes nothing");
  assert.ok(!Object.keys(w.ops()).some((op) => /securitytotals/i.test(op)), "reached by no route");
});

test("R49 a period that is not from an earlier instant to a later one is refused SECURITY_PERIOD_INVALID (R45's row) naming what; counts that cannot be read are a refusal naming the failure (SECURITY_COUNTS_UNREADABLE, C-96.44), never zeros; it never throws", async () => {
  const w = await world().group();
  const now = Date.now();
  const notInstant = localize("credentials.index.from_is_not_an", "from is not an instant");
  for (const [from, to, what] of [[null, now, notInstant], ["soon", now, notInstant], [now - H, undefined, localize("credentials.index.to_is_not_an", "to is not an instant")],
                                  [now, now, localize("credentials.index.from_is_not_before", "from is not before to")], [now, now - H, localize("credentials.index.from_is_not_before", "from is not before to")], [{}, [], notInstant]]) {
    const r = w.c.securityTotals({ from, to });
    assert.deepEqual([shape(r), "what" in r ? r.what : undefined], [row(SIGN_IN_CHECKS.SECURITY_PERIOD_INVALID, "SECURITY_PERIOD_INVALID"), what], what);
    assert.match(r.detail, new RegExp(`^${what}\\.`));
  }
  assert.deepEqual(shape(w.c.securityTotals()), row(SIGN_IN_CHECKS.SECURITY_PERIOD_INVALID, "SECURITY_PERIOD_INVALID"));
  w.sql.exec(`DROP TABLE security_counts`);
  const r = w.c.securityTotals({ from: now - H, to: now });
  assert.deepEqual(shape(r), row(SIGN_IN_CHECKS.SECURITY_COUNTS_UNREADABLE, "SECURITY_COUNTS_UNREADABLE"));
  assert.equal("counts" in r ? r.counts : undefined, undefined, "no figure, never zeros");
  assert.match("failure" in r && typeof r.failure === "string" ? r.failure : "", /security_counts/);
  const broken = Object.create(Object.getPrototypeOf(w.c));
  assert.deepEqual(shape(w.c.securityTotals.call(broken, { from: now - H, to: now })), row(SIGN_IN_CHECKS.SECURITY_COUNTS_UNREADABLE, "SECURITY_COUNTS_UNREADABLE"));
});

/* ===== R50: the store-internal route ===== */

test("R50 the ops map routes `securitycount`, R44's write, taking {kind, country} from the body only and answering as R44 does", async () => {
  const w = await world().group();
  const hour = Math.floor(Date.now() / H);
  assert.deepEqual(w.ops("", { kind: "credential", country: "nl" }).securitycount(), { ok: true, kind: "credential", counted: true });
  assert.deepEqual(w.ops("", { kind: "rate" }).securitycount(), { ok: true, kind: "rate", counted: true });
  /* anything but kind and country is not read: not the query's, not another field of the body */
  assert.deepEqual(w.ops("kind=signin&country=FR", { kind: "handover", country: null, address: "203.0.113.9", hour: 1, by: "admin" })
    .securitycount(), { ok: true, kind: "handover", counted: true });
  const tally = w.rows(`SELECT kind, hour, country, count FROM security_counts ORDER BY kind`);
  assert.deepEqual(tally, [{ kind: "credential", hour, country: "NL", count: 1 }, { kind: "handover", hour, country: "", count: 1 },
                           { kind: "rate", hour, country: "", count: 1 }]);
  assert.ok(!JSON.stringify(w.rows(`SELECT * FROM security_counts`)).includes("203.0.113.9"));
  /* R44's refusal, as R44 answers it */
  for (const [body, kind] of [[{ kind: "nope" }, "nope"], [{}, null], [null, null], [[], null], ["signin", null]])
    assert.deepEqual(w.ops("kind=signin", body).securitycount(), w.c.securityCount({ kind }), JSON.stringify(body));
  assert.equal(w.rows(`SELECT * FROM security_counts`).length, 3, "the refusals counted nothing");
});
