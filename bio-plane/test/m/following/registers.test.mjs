/* following R7–R9, R15: following a register, one behind an account or a fee, and a register query for a person. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, MEMBER, BOB, OUTSIDER, MACHINE, T0, DAY } from "./fixture.mjs";
/** @import { FollowRefusal } from "../../../src/following/checks.mjs" */
/** @import { FollowRecorded, TickRead, MemberActRequired } from "../../../src/following/index.mjs" */
/** @import { NoSuchEntityRefusal, NotAProceedingRefusal } from "../../../src/entities/index.mjs" */

const REG = "https://registry.ellery.example/permits";
const LIC = "https://licences.ellery.example/search?licence=L-00042";
/**
 * What one call of R9's test changes in the person query it asks for: any member `followPersonQuery` takes (null where
 * the test names none).
 * @typedef {{register?: string | null, scheme?: string, value?: string, address?: string, person?: string, gated?: {kind: string},
 *   cadence?: string, home?: string | null, ends?: string, author?: string, viewer?: string}} PersonQueryChange
 */
/** What following a register or a person query answers. @typedef {FollowRefusal | NoSuchEntityRefusal | NotAProceedingRefusal | FollowRecorded} FollowAnswer */

/** A follow's refusal, failing the test where the answer is no refusal: there the read of its reason answers undefined,
 *  never the reason the test expects. @param {FollowAnswer} r @returns {FollowRefusal | NoSuchEntityRefusal | NotAProceedingRefusal} */
function refused(r) {
  if (!("reason" in r)) assert.fail(`not refused: ${JSON.stringify(r)}`);
  return r;
}
/** The follow an act recorded, failing the test where it was refused: there no follow is held, and the test's later reads
 *  of it fail. @param {FollowAnswer} r @returns {number} */
function followOf(r) {
  if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`);
  return r.follow;
}
/** The follow a tick's read names, none for a per-meeting capture's (read as before: absent is undefined).
 *  @param {TickRead} x @returns {number | undefined} */
const followRead = (x) => ("follow" in x ? x.follow : undefined);
/** The price a follow left to its member's act states, none for a policy's (read as before: absent is undefined); the
 *  test fails where no such follow is listed, as the old read of its price threw. @param {MemberActRequired | undefined} m
 *  @returns {string | undefined} */
const priceOf = (m) => { assert.ok(m); return "price" in m ? m.price : undefined; };

test("R7 followRegister records a member switching a watch on; refusals as R1's and NO_LOCATOR; the tick re-reads a static register, re-renders through capture's render path when render is set, and otherwise says only its static form is followed", async () => {
  const w = world();
  assert.equal(refused(w.f.followRegister({ address: REG, author: MACHINE })).reason, "MACHINE_CANNOT_FOLLOW");
  for (const a of ["http://registry.ellery.example/p", "https://localhost/p", "https://10.0.0.1/p", "", null])
    assert.equal(refused(w.f.followRegister({ address: a, author: MEMBER, viewer: MEMBER })).reason, "NO_LOCATOR", String(a));
  assert.equal(refused(w.f.followRegister({ address: REG, author: MEMBER, viewer: MEMBER, cadence: "hourly" })).reason, "BAD_FOLLOW_CADENCE");
  assert.equal(w.rows(`SELECT * FROM follows`).length, 0);
  const s = w.f.followRegister({ address: REG, author: MEMBER, viewer: MEMBER });
  assert.equal(s.ok, true);
  assert.equal(s.form, "static");
  const r = w.f.followRegister({ address: `${REG}/rendered`, render: true, author: MEMBER, viewer: MEMBER });
  /* refused, it would hold no follow, and the tick below would capture one subject, not two */
  if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`);
  assert.equal(r.form, undefined);
  w.serve(REG, "<table><tr><td>P-1</td></tr></table>");
  w.serve(`${REG}/rendered`, "<table><tr><td>P-9</td></tr></table>");
  const t = await w.f.followTick(T0);
  assert.equal(t.captured.length, 2);
  const opts = /** @param {string} a */ (a) => w.fetches.find((o) => o.captureRequest.locator === a).captureRequest;
  assert.equal(opts(REG).render, false);
  assert.equal(opts(`${REG}/rendered`).render, true);
  const stat = t.read.find((x) => followRead(x) === s.follow);
  /* a read with no form, or no note, fails the comparisons below, as their undefined reads would */
  assert.ok(stat && "form" in stat && stat.note !== undefined, JSON.stringify(stat));
  assert.equal(stat.form, "static");
  assert.match(stat.note, /only its static form is followed/);
  const listed = w.f.follows({ viewer: MEMBER }).items.find((i) => "follow" in i && i.follow === s.follow);
  assert.ok(listed && "note" in listed);
  assert.match(listed.note, /only its static form is followed/);
  /* the next day it is re-read; the same bytes land nothing new, changed ones are captured */
  w.serve(REG, "<table><tr><td>P-1</td></tr><tr><td>P-2</td></tr></table>");
  const t2 = await w.f.followTick(T0 + DAY);
  assert.deepEqual(t2.captured.map((c) => c.address), [REG]);
  assert.equal(t2.read.find((x) => followRead(x) === r.follow).outcome, "unchanged");
});

test("R8 a register behind an account, or fee-bearing, is never read on the tick (member_act_required, nothing fetched); refreshRegister is its member's own act, price shown first, what it brings marked not reproducible by the public", async () => {
  const w = world();
  assert.equal(refused(w.f.followRegister({ address: REG, gated: { kind: "fee" }, author: MEMBER, viewer: MEMBER })).reason, "BAD_GATE");
  const acc = followOf(w.f.followRegister({ address: REG, gated: { kind: "account" }, author: MEMBER, viewer: MEMBER }));
  const fee = followOf(w.f.followRegister({ address: `${REG}/paid`, gated: { kind: "fee", price: "$4.00 per search" }, author: MEMBER, viewer: MEMBER }));
  const pub = followOf(w.f.followRegister({ address: `${REG}/open`, author: MEMBER, viewer: MEMBER }));
  w.serve(REG, "account page");
  w.serve(`${REG}/paid`, "paid page");
  w.serve(`${REG}/open`, "open page");
  const t = await w.f.followTick(T0);
  assert.deepEqual(t.member_act_required.map((m) => [m.follow, m.gate]).sort(), [[acc, "account"], [fee, "fee"]]);
  assert.equal(priceOf(t.member_act_required.find((m) => m.follow === fee)), "$4.00 per search");
  assert.deepEqual(w.fetches.map((o) => o.captureRequest.locator), [`${REG}/open`], "nothing gated is fetched");
  const accItem = w.f.follows({ viewer: MEMBER }).items.find((i) => "follow" in i && i.follow === acc);
  assert.ok(accItem && "unscheduled" in accItem);
  assert.match(accItem.unscheduled, /member's own act/);
  /* the refresh: only the following member, with their own credential; a fee only once its price is accepted */
  const cred = { kind: "login", credential: "CRD-1", supplied_by: MEMBER };
  /* an answer with no reason fails each read below, as its undefined reason would */
  const notGated = await w.f.refreshRegister({ follow: pub, author: MEMBER });
  if (!("reason" in notGated)) assert.fail(`not refused: ${JSON.stringify(notGated)}`);
  assert.equal(notGated.reason, "NOT_GATED");
  const byBob = await w.f.refreshRegister({ follow: acc, author: BOB, credential: cred });
  if (!("reason" in byBob)) assert.fail(`not refused: ${JSON.stringify(byBob)}`);
  assert.equal(byBob.reason, "NOT_THE_FOLLOWER");
  const byMachine = await w.f.refreshRegister({ follow: acc, author: MACHINE, credential: cred });
  if (!("reason" in byMachine)) assert.fail(`not refused: ${JSON.stringify(byMachine)}`);
  assert.equal(byMachine.reason, "NOT_THE_FOLLOWER");
  const noCredential = await w.f.refreshRegister({ follow: acc, author: MEMBER });
  if (!("reason" in noCredential)) assert.fail(`not refused: ${JSON.stringify(noCredential)}`);
  assert.equal(noCredential.reason, "NO_CREDENTIAL");
  const shown = await w.f.refreshRegister({ follow: fee, author: MEMBER });
  if (!("reason" in shown)) assert.fail(`not refused: ${JSON.stringify(shown)}`);
  assert.equal(shown.reason, "PRICE_FIRST");
  assert.equal("price" in shown ? shown.price : undefined, "$4.00 per search");
  assert.equal(w.fetches.length, 1, "nothing fetched before the act is whole");
  const a = await w.f.refreshRegister({ follow: acc, author: MEMBER, credential: cred });
  assert.equal(a.ok, true);
  assert.equal(a.reproducible_by_public, false);
  const o = w.fetches.at(-1);
  assert.equal(o.cls, "member");
  assert.equal(o.sessMember, MEMBER);
  assert.deepEqual(o.captureRequest.credential, cred);
  assert.equal(w.landed.at(-1).filed.doc.capture.reproducible_by_public, false);
  assert.match(w.landed.at(-1).say.notes, /not reproducible by the public/);
  const f = await w.f.refreshRegister({ follow: fee, author: MEMBER, price: "$4.00 per search" });
  assert.equal(f.ok, true);
  assert.equal(w.landed.at(-1).filed.doc.capture.reproducible_by_public, false);
});

test("R9 followPersonQuery follows one register's own query for one identifier in a scheme the profile lists for that register; by name alone, across registers or in an unlisted scheme it is refused PERSON_QUERY_NOT_NAMED; a tick reads only that answer", async () => {
  const w = world();
  w.project("PRJ-2026-0001-a");
  w.bundle("INFO-2026-0002-a", { project: "PRJ-2026-0001-a" });
  const person = w.entity("A. Licensee", "person");
  /** @param {PersonQueryChange} x */
  const q = (x) => w.f.followPersonQuery({ register: "ellery.licences", scheme: "ellery_licence", value: "L-00042", address: LIC, person,
                                           home: "INFO-2026-0002-a", author: MEMBER, viewer: MEMBER, ...x });
  /** @type {PersonQueryChange[]} */
  const no = [
    { value: "Alex Licensee" },                                   /* a name is not an identifier of the scheme */
    { value: "Alex Licensee", address: "https://licences.ellery.example/search?name=Alex%20Licensee" },
    { register: "ellery.legistar" },                              /* a register the scheme is not listed for */
    { register: null },                                           /* across registers */
    { scheme: "marlow_bar" },                                     /* a scheme the profile lists for no register */
    { scheme: "no_such_scheme" },
    { address: "https://elsewhere.example/search?licence=L-00042" },  /* not the register's own address */
    { address: "https://licences.ellery.example/search?licence=L-00043" },
    { home: null },
    { person: "ENT-2026-0999" },
  ];
  for (const x of no) assert.equal(refused(q(x)).reason, "PERSON_QUERY_NOT_NAMED", JSON.stringify(x));
  assert.equal(refused(q({ author: MACHINE })).reason, "MACHINE_CANNOT_FOLLOW");
  assert.equal(w.rows(`SELECT * FROM follows`).length, 0);
  const r = q({});
  assert.equal(r.ok, true);
  w.serve(LIC, '<p>L-00042 active; see <a href="https://licences.ellery.example/person/7">all records</a></p>');
  const t = await w.f.followTick(T0);
  assert.equal(t.captured.length, 1);
  assert.deepEqual(w.fetches.map((o) => o.captureRequest.locator), [LIC], "only the query's answer: no link out of it, no search elsewhere");
  /* fee-bearing or account-gated, it falls under R8 */
  const g = followOf(q({ value: "L-00077", address: "https://licences.ellery.example/search?licence=L-00077", gated: { kind: "account" } }));
  const t2 = await w.f.followTick(T0 + 2 * DAY);
  assert.ok(t2.member_act_required.some((m) => m.follow === g && m.kind === "person-query"));
  assert.ok(!w.fetches.some((o) => /L-00077/.test(o.captureRequest.locator)));
});

test("R15 nothing a member's credential or a fee would pay for is fetched unattended: no tick passes a credential or reads a gated subject", async () => {
  const w = world();
  w.f.followRegister({ address: REG, gated: { kind: "account" }, author: MEMBER, viewer: MEMBER });
  w.f.followRegister({ address: `${REG}/paid`, gated: { kind: "fee", price: "$1" }, author: MEMBER, viewer: MEMBER });
  w.f.followRegister({ address: `${REG}/open`, author: MEMBER, viewer: MEMBER });
  w.serve(REG, "a"); w.serve(`${REG}/paid`, "b"); w.serve(`${REG}/open`, "c");
  for (let d = 0; d < 4; d++) await w.f.followTick(T0 + d * DAY);
  assert.ok(w.fetches.length >= 1);
  for (const o of w.fetches) {
    assert.equal(o.cls, "daemon");
    assert.equal(o.captureRequest.credential, undefined);
    assert.equal(o.captureRequest.locator, `${REG}/open`);
  }
  /* only the member's own act carries a credential, and only from that member */
  const byOutsider = await w.f.refreshRegister({ follow: 1, author: OUTSIDER, credential: { kind: "login" } });
  if (!("reason" in byOutsider)) assert.fail(`not refused: ${JSON.stringify(byOutsider)}`);
  assert.equal(byOutsider.reason, "NOT_THE_FOLLOWER");
});
