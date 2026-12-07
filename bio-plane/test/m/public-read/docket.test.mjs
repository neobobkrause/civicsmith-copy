/* public-read — the docket beside a case (N520; DEC-116 items 7, 8, DEC-100 item 2): R20, the withdrawal stamp and the
   docket's last date on `publishedCase`; R21, `op=docketpublic` and `op=docketfeed` served with no credential; and the
   docket's share of R10 (its public answers only) and R16 (reached only through `withdrawalOf`, `docketPublic` and
   `docketFeed`; nothing written). Driven at the module's interface: `publishedCase`, `docketPublic`, `docketFeed` and
   their store ops over a real world, and the door (`publicReadDoorOp`) over the published store's stub, with the
   plane's helpers bound as `control-plane` R23 and R25 state them. The docket is the fixture's `docketOn`, on `docket`'s
   R12, R14 and R15 interface. Each claim has its negative control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf, bucket, docketOn, SIG } from "./fixture.mjs";
import { publicReadDoorOp } from "../../../src/public-read/door.mjs";
import { PUBLIC_READ_OWN_OPS, DOCKET_FEED_MEDIA_TYPE } from "../../../src/public-read/reads.mjs";
import { rowOf } from "../../../src/public-read/checks.mjs";
import { bindPublishedPlane } from "../../../src/publication/worker.mjs";
/** @import { DoorAnswer, DoorHelpers } from "../../../src/public-read/door.mjs" */
/** @import { PublishedPlane } from "../../../src/publication/worker.mjs" */
/** @import { DocketStandIn, StandInDocket, Query } from "./fixture.mjs" */

/* What these tests read of this module's own answers (the store's reads and the door's, decoded from its own bytes),
   each member as the test reads it. */
/** An edition's row of `edition_index`. @typedef {{edition: unknown, withdrawn: {seq?: unknown} | null}} EditionRowRead */
/** `publishedCase`'s answer, its R20 keys and its editions. @typedef {{withdrawn?: unknown, docket_last_entry?: unknown,
 *  edition_index: EditionRowRead[]}} CaseRead */
/** A refusal, decoded. @typedef {{reason: unknown, code?: unknown, check?: unknown, translation?: unknown, op?: unknown,
 *  argument?: unknown, correlation?: unknown}} RefusalRead */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {Promise<Response>} res @returns {Promise<DoorAnswer>} */
async function doAnswer(res) {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  /* a body was read, so the reply was awaited */
  if (!r) throw new TypeError("no reply was read");
  const reply = { status: typeof r.status === "number" ? r.status : 200, body: out };
  if (("ok" in out ? out.ok : undefined) === true) return { answered: true, result: "result" in out ? out.result : undefined, reply };
  if (("ok" in out ? out.ok : undefined) === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  const reason = "reason" in out ? out.reason : undefined, said = "correlation" in out ? out.correlation : undefined;
  const correlation = reason === "STORE_INTERNAL_ERROR" && typeof said === "string" && UUID.test(said)
    ? said : undefined;
  return correlation ? { answered: false, result: undefined, correlation } : { answered: false, result: undefined };
}
/** @param {DoorAnswer} out @param {object} [extra] */
const storeRefusal = (out, extra = {}) => {
  /* as reading `.body` of nothing: a TypeError where the answer carries no reply */
  if (!out.reply) throw new TypeError("the store's refusal carries no reply");
  return json({ ...out.reply.body, ...extra }, out.reply.status);
};
/** @param {string} op @param {string} [correlation] */
const storeSilent = (op, correlation = undefined) =>
  json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op, detail: "the store did not answer", correlation }, 502);
/** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */
const requiredArgument = (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error });
/** @type {DoorHelpers} */
const HELPERS = { json, requiredArgument, storeSilent, storeRefusal, doAnswer };
/** @type {PublishedPlane & {StoreSilent: new (message?: string) => Error}} the plane's helpers, and a silence class the binding does not read */
const PLANE = { ...HELPERS, StoreSilent: class extends Error {}, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER",
                STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio" };
bindPublishedPlane(PLANE);

/* What a stranger's request can carry that is no read's business: a credential, a session, every stamp. */
const CREDENTIALED = { token: "op-token-secret", viewer: "member:olive", by: "member:olive", identity: "olive",
                       author: "member:olive", secret: "s3cret", session: "sess-1", aiCred: "ai-1", principal: "p" };

const CASE = "CASE-2026-0001", F = "INQ-2026-0001";
const T1 = "2026-09-28T01:00:00Z", T2 = "2026-09-29T01:00:00Z";
const D1 = "2026-10-01T09:00:00Z", D2 = "2026-10-02T09:00:00Z", D3 = "2026-10-03T09:00:00Z";
/** @param {number} n */
const DIGEST = (n) => String(n).repeat(64).slice(0, 64);

/* CASE editions 1 and 2 over F, each signed and published, and its docket held on `docketOn` (no entry yet). */
function twoEditions() {
  const docket = docketOn({ cases: [CASE] });
  const w = world({ docket });
  w.member("olive");
  const proj = w.project("Parks", "olive");
  w.inquiry(F);
  /** @type {[number, string][]} */
  const editions = [[1, T1], [2, T2]];
  for (const [ed, at] of editions) {
    if (ed > 1) w.inquiry(F, { question: "Is it answered, edition 2?" });
    const pin = w.head(F);
    w.prepare(CASE, ed, { project: proj, roles: [{ target: F, version_sha: pin, ...(ed > 1 ? { edition: ed } : {}) }] });
    assert.equal(w.signCase(CASE, ed, { project: proj, roster: [{ bundle_id: F, version_sha: pin }], sig: SIG(ed), at }).ok, true);
    const text = w.text(F);
    assert.equal(w.signFinding(F, { sig: SIG(10 + ed), at, shas: [{ sha256: pin, path: "bundle.md", kind: "bundle",
                                                                   bytes: Buffer.byteLength(text) }] }).ok, true);
  }
  const env = { PUBLISHED: bucket() };
  return { w, docket, env };
}
/** @param w the world (publication's fixture world, unstated) @param {{PUBLISHED: unknown}} env @param {string} op @param {Query} [q]
 *  @param {{fetch: (req: Request) => Promise<Response>}} [stub] */
const doorOp = (w, env, op, q = {}, stub = stubOf(w)) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publicReadDoorOp(op, url, env, stub, HELPERS);
};
/** The door's answer, as a test reads its members: a TypeError, as reading a member of null, where it answered none.
 *  @param w the world (publication's fixture world, unstated) @param {{PUBLISHED: unknown}} env @param {string} op @param {Query} [q]
 *  @param {{fetch: (req: Request) => Promise<Response>}} [stub] */
const door = async (w, env, op, q, stub) => {
  const r = await doorOp(w, env, op, q, stub);
  if (!r) throw new TypeError(`the door answered nothing for ${op}`);
  return r;
};
/** @param {() => Response} res */
const replying = (res) => ({ async fetch() { return res(); } });
/** The first request a spy saw; as reading a member of nothing, a TypeError where it saw none. @param {Request[]} asked */
const firstAsked = (asked) => {
  const first = asked[0];
  if (!first) throw new TypeError("the store was asked nothing");
  return first;
};
/** The docket's own answer, as reading a member of it reads it: a TypeError where it is null.
 *  @param {StandInDocket | null} d @returns {StandInDocket} */
const answered = (d) => {
  if (!d) throw new TypeError("the docket answered null");
  return d;
};
/* `publishedCase`'s answer with R20's keys taken out, so "the edition is answered whole as before" can be compared. */
/** @param {CaseRead} c */
const withoutDocket = (c) => {
  const { withdrawn, docket_last_entry, ...rest } = c;
  return { ...rest, edition_index: rest.edition_index.map(({ withdrawn: _w, ...e }) => e) };
};

test("R20 a withdrawn edition answers `withdrawn` at the top, its stamp linked to the withdrawal entry; the edition is answered whole as before", async () => {
  const { w, docket, env } = twoEditions();
  const before1 = w.read("publishedcase", { id: CASE, edition: 1 });
  const before2 = w.read("publishedcase", { id: CASE });
  /* negative control: with no withdrawal, every edition answers `withdrawn: null`, stated and never omitted */
  assert.deepEqual([before1.withdrawn, before2.withdrawn], [null, null]);
  assert.deepEqual(before2.edition_index.map((/** @type {EditionRowRead} */ e) => [e.edition, e.withdrawn]), [[1, null], [2, null]]);
  docket.place(CASE, { seq: 1, date: D1, kind: "withdrawal", shelf: "listed", edition: 1, reason: "The memo was forged.",
                       digest: DIGEST(1) });
  const STAMP1 = { seq: 1, date: D1, reason: "The memo was forged.",
                   entry: { seq: 1, id: `${CASE}#1`, digest: DIGEST(1), docket: `op=docketpublic&case=${CASE}` } };
  const c1 = w.read("publishedcase", { id: CASE, edition: 1 });
  assert.deepEqual(c1.withdrawn, STAMP1, "the stamp: the docket's seq, date and reason, and the link to the entry");
  assert.deepEqual(Object.keys(c1).slice(0, 4), ["ok", "caseId", "edition", "withdrawn"], "at the top of the answer");
  assert.deepEqual(withoutDocket(c1), withoutDocket(before1), "the withdrawn edition is answered whole, exactly as before");
  /* every edition's row says which stand withdrawn; edition 2 is not, and answers whole too */
  const c2 = w.read("publishedcase", { id: CASE });
  assert.deepEqual([c2.edition, c2.withdrawn], [2, null], "negative control: an edition no withdrawal names");
  assert.deepEqual(c2.edition_index.map((/** @type {EditionRowRead} */ e) => [e.edition, e.withdrawn]), [[1, STAMP1], [2, null]]);
  assert.deepEqual(withoutDocket(c2), withoutDocket(before2));
  /* by hash, by finding and by case: one stamp; and through the Worker, the same */
  const pin1 = c1.findings[0].bundle_sha;
  assert.deepEqual(w.read("publishedcase", { sha256: pin1 }).withdrawn, STAMP1);
  assert.deepEqual(w.read("publishedcase", { id: F, edition: 1 }).withdrawn, STAMP1);
  const viaDoor = /** @type {{ok: unknown, edition: unknown, withdrawn: unknown}} */ (await (await door(w, env, "publishedcase", { id: CASE, edition: 1 })).json());
  assert.deepEqual([viaDoor.ok, viaDoor.edition, viaDoor.withdrawn], [true, 1, STAMP1]);
  /* a withdrawal of `all` names every edition ratified at its date (the docket decides which, its R12); each carries it */
  docket.place(CASE, { seq: 2, date: D2, kind: "withdrawal", shelf: "listed", edition: "all", covers: [2],
                       reason: "We no longer stand behind the case.", digest: DIGEST(2) });
  const all = w.read("publishedcase", { id: CASE });
  assert.deepEqual(all.withdrawn, { seq: 2, date: D2, reason: "We no longer stand behind the case.",
                                    entry: { seq: 2, id: `${CASE}#2`, digest: DIGEST(2), docket: `op=docketpublic&case=${CASE}` } });
  assert.deepEqual(all.edition_index.map((/** @type {EditionRowRead} */ e) => [e.edition, e.withdrawn && e.withdrawn.seq]), [[1, 1], [2, 2]]);
  /* it is read, never composed: what `withdrawalOf` answers is what is stamped, for each edition asked */
  assert.ok(docket.calls.some(([m, c, ed]) => m === "withdrawalOf" && c === CASE && ed === 1));
  assert.ok(docket.calls.some(([m, c, ed]) => m === "withdrawalOf" && c === CASE && ed === 2));
});

test("R20 `docket_last_entry` is the docket's `last_entry` (its R14), null when the case has no public entry", async () => {
  const { w, docket, env } = twoEditions();
  /* negative control: a docket with no public entry */
  assert.equal(w.read("publishedcase", { id: CASE }).docket_last_entry, null);
  docket.place(CASE, { seq: 1, date: D1, kind: "response", shelf: "listed", edition: 1 });
  assert.equal(w.read("publishedcase", { id: CASE }).docket_last_entry, D1);
  docket.place(CASE, { seq: 2, date: D3, kind: "reaction", shelf: "reactions", edition: 2 });
  assert.equal(w.read("publishedcase", { id: CASE, edition: 1 }).docket_last_entry, D3, "the case's docket, whichever edition is read");
  assert.equal(/** @type {CaseRead} */ (await (await door(w, env, "publishedcase", { id: CASE })).json()).docket_last_entry, D3, "through the Worker");
  /* the same date the docket's public read answers (its R14), read synchronously and without any capture's bytes */
  assert.equal(w.read("publishedcase", { id: CASE }).docket_last_entry, answered(await docket.docketPublic({ case: CASE })).last_entry);
  assert.equal(typeof w.pr.publishedCase({ caseId: CASE }).then, "undefined", "publishedCase stays synchronous");
  const reads = docket.calls.length;
  w.read("publishedcase", { id: CASE });
  assert.equal(docket.calls.slice(reads).some(([m]) => m === "docketPublic"), false, "the case read never reads the docket's bytes");
  /* a docket that answers nothing for the case states no date */
  docket.held.delete(CASE);
  assert.equal(w.read("publishedcase", { id: CASE }).docket_last_entry, null);
});

test("R21 R10 op=docketpublic serves the case's docket with no credential, at the store op and through the door, forwarding only `case`", async () => {
  const { w, docket, env } = twoEditions();
  docket.place(CASE, { seq: 1, date: D1, kind: "response", shelf: "listed", edition: 1 });
  docket.place(CASE, { seq: 2, date: D2, kind: "withdrawal", shelf: "listed", edition: 1, reason: "r", digest: DIGEST(2) });
  const expected = { ...(await docket.docketPublic({ case: CASE })), ok: true, case: CASE };
  const s = await w.read("docketpublic", { case: CASE, ...CREDENTIALED });
  assert.deepEqual(s, expected, "the docket's own answer, served as it answers it");
  assert.equal(s.last_entry, D2);
  const r = await door(w, env, "docketpublic", { case: CASE, ...CREDENTIALED });
  assert.deepEqual([r.status, await r.json()], [200, expected]);
  /* what the door asks the store: `case` and nothing else, and no header */
  /** @type {Request[]} */ const asked = [];
  const spy = { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } };
  await doorOp(w, env, "docketpublic", { case: CASE, other: "x", ...CREDENTIALED }, spy);
  const sent = new URL(firstAsked(asked).url);
  assert.deepEqual([sent.pathname, [...sent.searchParams]], ["/docketpublic", [["case", CASE]]]);
  assert.deepEqual([...firstAsked(asked).headers], [], "no header reaches the store");
  /* the docket is asked with the case alone: nothing of the caller reaches it */
  const docketAsked = docket.calls.filter(([m]) => m === "docketPublic");
  assert.ok(docketAsked.every((c) => c.length === 2 && c[1] === CASE));
  for (const v of Object.values(CREDENTIALED)) assert.equal(JSON.stringify(docket.calls).includes(v), false, `${v} reached the docket`);
  /* its names are this module's own ops: no registered public read may take them (R18) */
  for (const own of ["docketpublic", "docketfeed"]) {
    assert.ok(PUBLIC_READ_OWN_OPS.includes(own));
    assert.equal(w.pr.registerPublicReads("m", { [own]: () => 1 }).reason, "PROVIDER_MALFORMED", own);
  }
});

test("R21 op=docketfeed serves the case's Atom feed, its own bytes, as application/atom+xml at one fixed address per case", async () => {
  const { w, docket, env } = twoEditions();
  docket.place(CASE, { seq: 1, date: D1, kind: "response", shelf: "listed", edition: 1 });
  docket.place(CASE, { seq: 2, date: D2, kind: "outcome", shelf: "listed", edition: 2 });
  const feed = await docket.docketFeed({ case: CASE });
  assert.deepEqual(await w.read("docketfeed", { case: CASE }), { ok: true, case: CASE, media_type: "application/atom+xml", feed });
  const r = await door(w, env, "docketfeed", { case: CASE, ...CREDENTIALED });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("content-type"), "application/atom+xml");
  assert.equal(DOCKET_FEED_MEDIA_TYPE, "application/atom+xml");
  assert.equal(r.headers.get("access-control-allow-origin"), "*", "a reader's own software pulls it from anywhere");
  assert.equal(await r.text(), feed, "the feed's bytes, exactly as the docket wrote them, never wrapped");
  /* one fixed address: the same request answers the same bytes; a new entry changes the feed, never its address */
  assert.equal(await (await door(w, env, "docketfeed", { case: CASE })).text(), feed);
  docket.place(CASE, { seq: 3, date: D3, kind: "reaction", shelf: "reactions", edition: 2 });
  const later = await (await door(w, env, "docketfeed", { case: CASE })).text();
  assert.notEqual(later, feed);
  assert.equal(later, await docket.docketFeed({ case: CASE }));
  /* negative control: the docket read is JSON, never the feed's media type */
  assert.match((await door(w, env, "docketpublic", { case: CASE })).headers.get("content-type") ?? "", /application\/json/);
});

test("R21 R17 a case the docket answers null for is NOT_PUBLISHED (C-98.8), the same bytes as publishedcase's for an absent case; no case is the argument refusal", async () => {
  const { w, docket, env } = twoEditions();
  const absentCase = await door(w, env, "publishedcase", { id: "CASE-2099-0404" });
  const absentBody = await absentCase.text();
  assert.equal(absentCase.status, 404);
  assert.deepEqual((({ reason, code, check, translation }) => [reason, code, check, translation])(/** @type {RefusalRead} */ (JSON.parse(absentBody))),
                   ["NOT_PUBLISHED", "NOT_PUBLISHED", "C-98.8", rowOf("NOT_PUBLISHED").translation]);
  for (const op of ["docketpublic", "docketfeed"]) {
    for (const c of ["CASE-2099-0404", "CASE-2026-0002"]) {
      const s = await w.read(op, { case: c });
      assert.deepEqual(s, w.pr.publishedCase({ id: "CASE-2099-0404" }), `${op} ${c}: publishedCase's own answer`);
      const r = await door(w, env, op, { case: c });
      assert.deepEqual([r.status, await r.text()], [404, absentBody], `${op} ${c}: the same bytes through the door`);
    }
    /* a case the record holds but the docket answers null for (no ratified edition, its R14) is the same answer */
    docket.held.delete(CASE);
    assert.deepEqual([(await door(w, env, op, { case: CASE })).status, (await w.read(op, { case: CASE })).reason], [404, "NOT_PUBLISHED"]);
    docket.hold(CASE);
    /* negative control: the case the docket holds answers */
    assert.equal((await door(w, env, op, { case: CASE })).status, 200, op);
    /* no case: the argument refusal at 400, and the store is never asked */
    for (const q of [{}, { case: "" }, { case: "   " }]) {
      /** @type {Request[]} */ const asked = [];
      const b = await door(w, env, op, q, { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } });
      assert.equal(b.status, 400);
      assert.deepEqual((({ reason, op: o, argument }) => [reason, o, argument])(/** @type {RefusalRead} */ (await b.json())), ["REQUIRED_ARGUMENT_MISSING", op, "case"]);
      assert.equal(asked.length, 0);
    }
    assert.equal((await w.read(op, {})).reason, "NOT_PUBLISHED", `${op}: the store op with no case answers nothing published`);
  }
});

test("R21 R9 the docket reads relay the store's own refusal with its status and sentence, and a reply that is no answer as STORE_DID_NOT_ANSWER", async () => {
  const { w, env } = twoEditions();
  for (const op of ["docketpublic", "docketfeed"]) {
    const refused = await door(w, env, op, { case: CASE },
      replying(() => Response.json({ ok: false, reason: "STORE_BUSY", detail: "the store refused" }, { status: 429 })));
    assert.deepEqual([refused.status, /** @type {RefusalRead} */ (await refused.json()).reason], [429, "STORE_BUSY"], op);
    const silent = await door(w, env, op, { case: CASE },
      replying(() => Response.json({ ok: false, reason: "STORE_INTERNAL_ERROR", correlation: "0f0e0d0c-0b0a-4908-8706-050403020100" }, { status: 500 })));
    const sb = /** @type {RefusalRead} */ (await silent.json());
    assert.deepEqual([silent.status, sb.reason, sb.op, sb.correlation], [502, "STORE_DID_NOT_ANSWER", op, "0f0e0d0c-0b0a-4908-8706-050403020100"]);
    /* an answer with nothing in it is a silence, never a claim */
    for (const result of [null, 7, { feed: "x" }]) {
      const empty = await door(w, env, op, { case: CASE }, replying(() => Response.json({ ok: true, result })));
      assert.deepEqual([empty.status, /** @type {RefusalRead} */ (await empty.json()).reason], [502, "STORE_DID_NOT_ANSWER"], `${op} ${JSON.stringify(result)}`);
    }
  }
  /* a feed answer carrying no feed is a silence too, never an empty feed */
  const noFeed = await door(w, env, "docketfeed", { case: CASE }, replying(() => Response.json({ ok: true, result: { ok: true, case: CASE } })));
  assert.equal(noFeed.status, 502);
});

test("R16 R10 the docket reads write nothing, and reach the docket only through its public answers", async () => {
  const { w, docket, env } = twoEditions();
  docket.place(CASE, { seq: 1, date: D1, kind: "withdrawal", shelf: "listed", edition: 1, reason: "r", digest: DIGEST(1) });
  const before = JSON.stringify(w.snapshot());
  const held = JSON.stringify([...docket.held]);
  await w.read("docketpublic", { case: CASE });
  await w.read("docketfeed", { case: CASE });
  w.read("publishedcase", { id: CASE, edition: 1 });
  await doorOp(w, env, "docketpublic", { case: CASE });
  await doorOp(w, env, "docketfeed", { case: CASE });
  await doorOp(w, env, "docketfeed", { case: "CASE-2099-0404" });
  assert.equal(JSON.stringify(w.snapshot()), before, "no read writes the record");
  assert.equal(JSON.stringify([...docket.held]), held, "nor the docket");
  assert.deepEqual([...new Set(docket.calls.map(([m]) => m))].sort(), ["docketFeed", "docketPublic", "lastEntryOf", "withdrawalOf"],
                   "only the docket's public answers are read (its R12, R14, R15)");
});

/* R25 (DEC-101 (3); N534): a citing copy's daily read of the docket without its captures' bytes. */
/** @param {number} n */
const CAP = (n) => ({ sha256: String(n).repeat(64).slice(0, 64) });
function withCaptures() {
  const t = twoEditions();
  t.docket.place(CASE, { seq: 1, date: D1, kind: "response", shelf: "listed", edition: 1, capture: CAP(7) });
  t.docket.place(CASE, { seq: 2, date: D2, kind: "outcome", shelf: "listed", edition: 2, capture: CAP(8) });
  return t;
}
/** @param {DocketStandIn} docket @param {number} from */
const askedOf = (docket, from) => docket.publicAsked.slice(from);

test("R25 op=docketpublic&captures=omit passes captures: \"omit\" to docket.docketPublic, at the store op and through the door; the answer is the docket's own", async () => {
  const { w, docket, env } = withCaptures();
  const full = answered(await docket.docketPublic({ case: CASE }));
  assert.equal(Object.keys(full.captures).length, 2, "negative control: asked plainly, the docket answers its captures' bytes");
  const omitted = answered(await docket.docketPublic({ case: CASE, captures: "omit" }));
  assert.deepEqual([omitted.captures, omitted.captures_omitted], [{}, true]);
  const expected = { ...omitted, ok: true, case: CASE };
  /* the store op: the docket is handed exactly `{case, captures: "omit"}` */
  let from = docket.publicAsked.length;
  assert.deepEqual(await w.read("docketpublic", { case: CASE, captures: "omit" }), expected);
  assert.deepEqual(askedOf(docket, from), [{ case: CASE, captures: "omit" }]);
  /* through the door: `case` and `captures=omit` reach the store, and nothing else (R10), with no header */
  /** @type {Request[]} */ const asked = [];
  const spy = { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } };
  from = docket.publicAsked.length;
  const r = await door(w, env, "docketpublic", { case: CASE, captures: "omit", other: "x", ...CREDENTIALED }, spy);
  assert.deepEqual([r.status, await r.json()], [200, expected]);
  const sent = new URL(firstAsked(asked).url);
  assert.deepEqual([sent.pathname, [...sent.searchParams]], ["/docketpublic", [["case", CASE], ["captures", "omit"]]]);
  assert.deepEqual([...firstAsked(asked).headers], []);
  assert.deepEqual(askedOf(docket, from), [{ case: CASE, captures: "omit" }]);
  const handedValues = docket.publicAsked.flatMap((a) => Object.values(a));
  for (const v of Object.values(CREDENTIALED)) assert.equal(handedValues.includes(v), false, `${v} reached the docket`);
});

test("R25 any other value of captures, or none, passes nothing: the docket is asked with the case alone and answers its captures' bytes", async () => {
  const { w, docket, env } = withCaptures();
  const expected = { ...answered(await docket.docketPublic({ case: CASE })), ok: true, case: CASE };
  assert.equal(Object.keys(expected.captures).length, 2);
  for (const q of [{}, { captures: "" }, { captures: "OMIT" }, { captures: "Omit" }, { captures: " omit" }, { captures: "omit " },
                   { captures: "omitted" }, { captures: "none" }, { captures: "true" }, { captures: "1" }, { captures: "keep" },
                   { captures: "include" }, { captures: "\"omit\"" }]) {
    const label = JSON.stringify(q);
    let from = docket.publicAsked.length;
    const s = await w.read("docketpublic", { case: CASE, ...q });
    assert.deepEqual(s, expected, `store ${label}`);
    assert.equal("captures_omitted" in s, false, label);
    const handed = askedOf(docket, from);
    assert.deepEqual(handed, [{ case: CASE }], `store ${label}: the case alone`);
    /* as `Object.keys` of nothing: a TypeError where the docket was handed nothing (the assertion above holds one) */
    const handed0 = handed[0];
    if (!handed0) throw new TypeError("the docket was handed nothing");
    assert.deepEqual(Object.keys(handed0), ["case"], `store ${label}: no captures key at all`);
    /** @type {Request[]} */ const asked = [];
    const spy = { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } };
    from = docket.publicAsked.length;
    const r = await door(w, env, "docketpublic", { case: CASE, ...q }, spy);
    assert.deepEqual([r.status, await r.json()], [200, expected], `door ${label}`);
    assert.deepEqual([...new URL(firstAsked(asked).url).searchParams], [["case", CASE]], `door ${label}: only case is forwarded`);
    assert.deepEqual(askedOf(docket, from), [{ case: CASE }], `door ${label}`);
  }
});

test("R25 R21 everything else is as R21 says: an absent case is NOT_PUBLISHED with the same bytes, no case the argument refusal, the store's refusal relayed; the feed takes no captures", async () => {
  const { w, docket, env } = withCaptures();
  const absent = await door(w, env, "publishedcase", { id: "CASE-2099-0404" });
  const absentBody = await absent.text();
  for (const c of ["CASE-2099-0404", "CASE-2026-0002"]) {
    assert.deepEqual(await w.read("docketpublic", { case: c, captures: "omit" }), w.pr.publishedCase({ id: "CASE-2099-0404" }), c);
    const r = await door(w, env, "docketpublic", { case: c, captures: "omit" });
    assert.deepEqual([r.status, await r.text()], [404, absentBody], c);
  }
  for (const q of [{ captures: "omit" }, { case: "", captures: "omit" }, { case: "  ", captures: "omit" }]) {
    /** @type {Request[]} */ const asked = [];
    const b = await door(w, env, "docketpublic", q, { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } });
    assert.equal(b.status, 400);
    assert.deepEqual((({ reason, argument }) => [reason, argument])(/** @type {RefusalRead} */ (await b.json())), ["REQUIRED_ARGUMENT_MISSING", "case"]);
    assert.equal(asked.length, 0, "the store is never asked");
  }
  const refused = await door(w, env, "docketpublic", { case: CASE, captures: "omit" },
    replying(() => Response.json({ ok: false, reason: "STORE_BUSY", detail: "the store refused" }, { status: 429 })));
  assert.deepEqual([refused.status, /** @type {RefusalRead} */ (await refused.json()).reason], [429, "STORE_BUSY"]);
  const silent = await door(w, env, "docketpublic", { case: CASE, captures: "omit" },
    replying(() => Response.json({ ok: true, result: null })));
  assert.deepEqual([silent.status, /** @type {RefusalRead} */ (await silent.json()).reason], [502, "STORE_DID_NOT_ANSWER"]);
  /* the feed is R21's alone: `captures` is not forwarded to it, and its bytes are unchanged */
  const feed = await docket.docketFeed({ case: CASE });
  /** @type {Request[]} */ const asked = [];
  const f = await door(w, env, "docketfeed", { case: CASE, captures: "omit" },
                       { async fetch(/** @type {Request} */ req) { asked.push(req); return stubOf(w).fetch(req); } });
  assert.deepEqual([f.status, await f.text()], [200, feed]);
  assert.deepEqual([...new URL(firstAsked(asked).url).searchParams], [["case", CASE]]);
  /* and the reads write nothing (R16) */
  const before = JSON.stringify(w.snapshot());
  await w.read("docketpublic", { case: CASE, captures: "omit" });
  await doorOp(w, env, "docketpublic", { case: CASE, captures: "omit" });
  assert.equal(JSON.stringify(w.snapshot()), before);
});
