/* publication — the door's half of `op=caseflags` (`case-tensions` R3, was this module's R6) and `op=casedocument` (R1, R29), moved from `src/index.mjs`
   (`door.mjs`, the legacy-index map's §4.4 move, K649 (7)). The door's helpers are handed in as `control-plane` R23 and
   R25 state them; the store is this module's own op map over a real world, in the envelope the plane reads; the
   reader's resolution is the door's (a stand-in answering the viewer the door would stamp). Driven at the interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { planeWorld as world, V, SIG } from "./fixture.mjs";
import { publicationOps } from "../../../src/publication/index.mjs";
import { caseTensionsOf, caseTensionsOps } from "../../../src/case-tensions/index.mjs";
import * as DOOR from "../../../src/publication/door.mjs";
const { publicationDoorOp, PUBLICATION_DOOR_OPS } = DOOR;
import { NS_RATIFY, caseRatifyStatement } from "../../../src/sshsig.mjs";

/** @import { Publication, PublicationHost } from "../../../src/publication/index.mjs" */
/** @import { DoorStub, DoorStoreAnswer, DoorResult, DoorBody } from "../../../src/publication/door.mjs" */
/** The store's answer as this test's `doAnswer` reads it: the door's kind, with the store's own reply kept for a refusal.
 *  @typedef {DoorStoreAnswer & {readonly reply?: {status: number, body: object}}} StoreAnswer */
/** The door's own reply (R2), its JSON object read member by member. @typedef {{readonly [field: string]: unknown}} DoorReply */
/** What `door` answers. @typedef {{status: number, body: DoorReply, asked: number}} DoorAnswer */

/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** The number of `flags` a caseflags result lists, read from the door's reply; else undefined. @param {unknown} v */
const flagCount = (v) => (typeof v === "object" && v !== null && "flags" in v && isList(v.flags) ? v.flags.length : undefined);
/** A caseflags result's `outstanding`, read from the door's reply; else undefined. @param {unknown} v */
const outstandingOf = (v) => (typeof v === "object" && v !== null && "outstanding" in v ? v.outstanding : undefined);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {Promise<Response>} res @returns {Promise<StoreAnswer>} */
async function doAnswer(res) {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let read = null;
  try { r = await res; read = await r.json(); } catch { read = null; }
  /* no `result` member where there is none: the door reads a missing one as `undefined`, as it read `result: undefined` */
  if (!read || typeof read !== "object" || Array.isArray(read)) return { answered: false };
  /* the store's own reply (R2): this module's op map, in the envelope the plane reads */
  const out = /** @type {{ok?: unknown, result?: DoorResult | null, reason?: unknown, correlation?: unknown}} */ (read);
  const reply = { status: r !== null && typeof r.status === "number" ? r.status : 200, body: read };
  if (out.ok === true) return { answered: true, ...(out.result !== undefined ? { result: out.result } : {}), reply };
  if (out.ok === false && reply.status < 500) return { answered: false, refused: true, reply };
  const correlation = out.reason === "STORE_INTERNAL_ERROR" && typeof out.correlation === "string" && UUID.test(out.correlation)
    ? out.correlation : undefined;
  return correlation ? { answered: false, correlation } : { answered: false };
}
/** @param {StoreAnswer} out */
const storeRefusal = (out) => { const { reply } = out; assert.ok(reply, "a refusal carries the store's reply"); return json(reply.body, reply.status); };
/** @param {string} op @param {unknown} [correlation] */
const storeSilent = (op, correlation = undefined) =>
  json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op, detail: "the store did not answer", correlation }, 502);
/** @param {string} v */
const sha256Hex = async (v) => createHash("sha256").update(String(v)).digest("hex");

/* The record store's Durable Object: the plane's op map over the world (case-tensions' ops spread beside this module's,
   as the plane's since T33-90, N597), handed the request's JSON body as store-door's frame hands it; every request it saw
   is kept (`seen` its address, `bodies` its body's text, or null). */
/** @param {{host: PublicationHost, p: Publication}} w */
function stubOf(w) {
  /** @type {URL[]} */
  const seen = [];
  /** @type {(string | null)[]} */
  const bodies = [];
  return { seen, bodies, async fetch(/** @type {string | Request} */ req,
    /** @type {{method: string, headers: {[name: string]: string}, body: string} | undefined} */ init) {
    const r = typeof req === "string" ? new Request(req, init) : req;
    const url = new URL(r.url);
    seen.push(url);
    const raw = r.body ? await r.text() : "";
    bodies.push(raw || null);
    /** @type {unknown} */
    const body = raw ? JSON.parse(raw) : null;
    /** @type {{[op: string]: () => unknown}} */
    const ops = { ...caseTensionsOps(caseTensionsOf(w.host), url, body), ...publicationOps(w.p, url, body) };
    const op = url.pathname.slice(1);
    const run = ops[op];
    if (!run) return Response.json({ ok: false, error: `unknown op: ${op}` }, { status: 400 });
    return Response.json({ ok: true, result: await run() });
  } };
}
/* The door: `viewer` is what its reader resolution stamps from the presented credential (null: the reader is silent). */
/** @param {string} op @param {{[key: string]: unknown}} q @param {DoorStub} stub
 *  @param {{viewer?: string, silent?: boolean, body?: unknown}} [options] @returns {Promise<DoorAnswer | null>} */
async function doorOrNull(op, q, stub, { viewer = "", silent = false, body = undefined } = {}) {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  let asked = 0;
  const readerOf = async () => { asked++; return silent ? { silent: "session", correlation: undefined, viewer: "" } : { viewer }; };
  /* the request's body as the control plane hands it, the door's own channel (R2): a test hands malformed ones on purpose */
  const given = /** @type {DoorBody} */ (body);
  const r = await publicationDoorOp(op, url, stub, { json, storeSilent, storeRefusal, doAnswer, sha256Hex, NS_RATIFY,
                                                    caseRatifyStatement, readerOf, ...(body !== undefined ? { body: given } : {}) });
  return r ? { status: r.status, body: /** @type {DoorReply} the door's own reply (R2) */ (await r.json()), asked } : null;
}
/** The door's answer to one of its own ops. @param {string} op @param {{[key: string]: unknown}} q @param {DoorStub} stub
 *  @param {{viewer?: string, silent?: boolean, body?: unknown}} [options] @returns {Promise<DoorAnswer>} */
async function door(op, q, stub, options = {}) {
  const r = await doorOrNull(op, q, stub, options);
  assert.ok(r, `the door answers op=${op}`);
  return r;
}
/** @param {() => Response} res @returns {DoorStub} */
const replying = (res) => ({ async fetch() { return res(); } });

const F = "INQ-2026-0001";
function prepared() {
  const w = world();
  w.member("olive"); w.member("bo");
  const proj = w.project("Parks", "olive");
  w.inquiry(F);
  const pin = w.head(F);
  w.prepare("CASE-2026-0001", 1, { project: proj, roles: [{ target: F, version_sha: pin }] });
  return { w, proj, pin };
}

test("case-tensions R3 (was R6) the door's caseflags forwards only case, target, outstanding and limit, and answers the store's read wrapped as `result`, asking no reader", async () => {
  const { w, proj, pin } = prepared();
  w.signCase("CASE-2026-0001", 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  w.inquiry(F, { question: "Revised?" });
  const stub = stubOf(w);
  const r = await door("caseflags", { case: " CASE-2026-0001 ", target: F, outstanding: "1", limit: 3, viewer: "member:x", junk: 1 }, stub);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { ok: true, result: w.p.caseTensionsModule.caseFlags({ caseId: "CASE-2026-0001", target: F, outstandingOnly: true, limit: 3 }) });
  assert.equal(flagCount(r.body.result), 1);
  assert.deepEqual(Array.from(stub.seen[0]?.searchParams ?? [], ([key]) => key).sort(), ["case", "limit", "outstanding", "target"]);
  assert.equal(r.asked, 0, "every fact in the answer is already public: no reader is resolved");
  const all = await door("caseflags", {}, stubOf(w));
  assert.deepEqual(all.body.result, w.p.caseTensionsModule.caseFlags({}));
  assert.equal(outstandingOf((await door("caseflags", { outstanding: "yes" }, stubOf(w))).body.result), 1);
});

test("R1 the door relays the store's refusal with its status and sentence, and a reply that is no answer as STORE_DID_NOT_ANSWER, with its correlation id", async () => {
  /* the store's own replies as its dispatcher gives them (STORE_INTERNAL_ERROR with its correlation id) */
  // fixtures-contract: store-door store-replies
  const refused = () => Response.json({ ok: false, reason: "BAD_JSON", detail: "no" }, { status: 400 });
  const corr = "0f0e0d0c-0b0a-4908-8706-050403020100";
  const internal = () => Response.json({ ok: false, reason: "STORE_INTERNAL_ERROR", correlation: corr }, { status: 500 });
  /** @type {[string, {[key: string]: unknown}][]} */
  const ops = [["caseflags", {}], ["casedocument", { case: "C", edition: 1 }]];
  for (const [op, q] of ops) {
    const a = await door(op, q, replying(refused));
    assert.deepEqual([a.status, a.body], [400, { ok: false, reason: "BAD_JSON", detail: "no" }]);
    const b = await door(op, q, replying(internal));
    assert.deepEqual([b.status, b.body.reason, b.body.op, b.body.correlation], [502, "STORE_DID_NOT_ANSWER", op, corr]);
    const c = await door(op, q, replying(() => new Response("not json", { status: 200 })));
    assert.deepEqual([c.status, c.body.reason, "correlation" in c.body], [502, "STORE_DID_NOT_ANSWER", false]);
  }
  assert.equal(await doorOrNull("verify", {}, replying(refused)), null, "any other op is not this module's: null, the door goes on");
  assert.deepEqual([...PUBLICATION_DOOR_OPS], ["caseflags", "casedocument"]);
});

test("R1 the door's casedocument needs case and edition; the viewer is the door's stamp, never the query's; the answer carries the statement a member signs", async () => {
  const { w, proj } = prepared();
  for (const q of [{}, { case: "CASE-2026-0001" }, { edition: 1 }]) {
    const m = await door("casedocument", q, stubOf(w), { viewer: V("olive") });
    assert.deepEqual([m.status, m.body.reason, m.asked], [400, "MALFORMED", 0]);
    assert.match(String(m.body.detail), /casedocument requires case=<CASE-YYYY-NNNN> and edition=<n>/);
  }
  /* the owner, stamped by the reader: the unsigned document, and what to sign over its bytes */
  const stub = stubOf(w);
  const own = await door("casedocument", { case: "CASE-2026-0001", edition: 1, viewer: V("bo") }, stub, { viewer: V("olive") });
  assert.equal(own.status, 200);
  const doc = w.p.caseDocument("CASE-2026-0001", 1, V("olive"));
  assert.ok("doc_sha" in doc, "the owner reads the document");
  assert.deepEqual(own.body, { ...{ ok: true }, ...doc, sign: { namespace: NS_RATIFY,
    statement: new TextDecoder().decode(caseRatifyStatement("CASE-2026-0001", 1, doc.doc_sha)) } });
  assert.equal(stub.seen[0]?.searchParams.get("viewer"), V("olive"), "the stamp crosses, the caller's `viewer` never does");
  assert.deepEqual([stub.seen[0]?.searchParams.has("secretSha"), stub.bodies[0]], [false, null], "no secret presented: none sent");
  /* a reader that cannot be resolved is a silence, never an answer about the document */
  const quiet = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(w), { silent: true });
  assert.deepEqual([quiet.status, quiet.body.reason, quiet.body.op], [502, "STORE_DID_NOT_ANSWER", "session"]);
  /* signed: anybody reads it, with its signature */
  w.signCase("CASE-2026-0001", 1, { project: proj, roster: [{ bundle_id: F, version_sha: w.head(F) }] });
  const any = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(w), { viewer: "" });
  assert.deepEqual([any.status, any.body.ratified, any.body.sig_armored], [200, true, SIG(1)]);
});

test("R29 R1 through the door, an unsigned document answers an outsider at 404 byte for byte as a case never authored", async () => {
  const { w } = prepared();
  const fresh = world();
  for (const viewer of [V("bo"), "", "garbage", "member:"]) {
    const a = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(w), { viewer });
    const b = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(fresh), { viewer });
    assert.deepEqual([a.status, a.body], [404, b.body], `viewer ${viewer}`);
    assert.equal(a.body.reason, "NO_CASE_DOCUMENT");
  }
});

/* The review provider a later module fills (R23): a live grant for one case edition, revocable. */
/** @param {{p: Publication}} w @param {string} secret @param {number} [edition] */
function granted(w, secret, edition = 1) {
  const grant = { secretSha: createHash("sha256").update(secret).digest("hex"), caseId: "CASE-2026-0001", edition, live: true };
  w.p.registerReviewProvider("review", {
    draftForMember: () => null, draftIdentity: () => null, caseIdentitySentence: () => null, statedEdition: () => null,
    liveGrant: () => null, deadAnswer: () => null,
    grantAdmitsCaseEdition: (/** @type {string} */ s, /** @type {string} */ c, /** @type {number} */ e) => grant.live && s === grant.secretSha && c === grant.caseId && e === grant.edition });
  return grant;
}

test("R1 R73 (reviewcopy's share) a grant secret presented at the door in the request body is hashed there and only its fingerprint crosses: a live holder reads the unsigned edition; revoked or bound to another edition, the stranger's bytes", async () => {
  const secret = "the grant's secret";
  const { w } = prepared();
  const grant = granted(w, secret);
  const fresh = world();
  const stranger = (await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(fresh), { viewer: "" })).body;
  const stub = stubOf(w);
  const held = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stub, { viewer: "", body: { secret } });
  assert.deepEqual([held.status, held.body.ok, held.body.ratified], [200, true, false]);
  assert.equal(held.body.text, w.row(`SELECT text FROM case_documents`)?.text);
  assert.deepEqual(JSON.parse(String(stub.bodies[0])), { secretSha: grant.secretSha }, "the fingerprint, in the body, and never the secret");
  assert.equal(stub.seen[0]?.searchParams.has("secretSha"), false, "never in the store request's address");
  assert.equal(stub.seen[0]?.toString().includes(encodeURIComponent(secret)), false);
  /* a wrong secret, and an empty one */
  for (const s of ["another secret", ""]) {
    const x = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(w), { viewer: "", body: { secret: s } });
    assert.deepEqual([x.status, x.body], [404, stranger], `secret ${JSON.stringify(s)}`);
  }
  /* the edition the grant is bound to only: another edition answers as one never authored */
  w.prepare("CASE-2026-0001", 2, { roles: [{ target: F, version_sha: w.head(F) }] });
  const other = await door("casedocument", { case: "CASE-2026-0001", edition: 2 }, stubOf(w), { viewer: "", body: { secret } });
  const other0 = await door("casedocument", { case: "CASE-2026-0001", edition: 2 }, stubOf(fresh), { viewer: "" });
  assert.deepEqual([other.status, other.body], [404, other0.body]);
  /* revoked: the stranger's bytes */
  grant.live = false;
  const dead = await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(w), { viewer: "", body: { secret } });
  assert.deepEqual([dead.status, dead.body], [404, stranger]);
});

test("R73 the door reads a review grant's secret only from the request body's `secret` (an object, or a function or Promise answering one), never the address: an address secret is not read, compared or hashed and admits nothing, R1 answering as with no secret; the fingerprint reaches the store in the store request's body, never its address; no answer carries `deprecated` and this module holds no CREDENTIAL_IN_ADDRESS; nothing the door writes holds the secret or its digest", async () => {
  const secret = "the grant's secret", digest = createHash("sha256").update(secret).digest("hex");
  const { w } = prepared();
  const grant = granted(w, secret);
  const fresh = world();
  const stranger = (await door("casedocument", { case: "CASE-2026-0001", edition: 1 }, stubOf(fresh), { viewer: "" })).body;
  const q = { case: "CASE-2026-0001", edition: 1 };
  /** @type {DoorAnswer[]} */
  const answers = [];
  /* every form of the body: read, and only the fingerprint crosses, in the store request's body */
  /** @type {[string, DoorBody][]} */
  const forms = [["object", { secret }], ["function", () => ({ secret })], ["async function", async () => ({ secret })],
                 ["promise", Promise.resolve({ secret })]];
  for (const [label, body] of forms) {
    const stub = stubOf(w);
    const r = await door("casedocument", q, stub, { viewer: "", body });
    answers.push(r);
    assert.deepEqual([r.status, r.body.ok, r.body.ratified, "deprecated" in r.body], [200, true, false, false], label);
    assert.deepEqual(JSON.parse(String(stub.bodies[0])), { secretSha: grant.secretSha }, label);
    assert.equal(stub.seen[0]?.searchParams.has("secretSha"), false, `${label}: no digest in the store request's address`);
    assert.equal(stub.seen[0]?.toString().includes(digest), false, label);
    assert.equal(stub.seen[0]?.toString().includes(encodeURIComponent(secret)), false, `${label}: the secret never crosses`);
  }
  /* the body's secret is the one read: a wrong address secret beside the right body secret changes nothing */
  const both = await door("casedocument", { ...q, secret: "wrong" }, stubOf(w), { viewer: "", body: { secret } });
  assert.deepEqual([both.status, both.body.ok, "deprecated" in both.body], [200, true, false]);
  answers.push(both);
  /* the right secret in the address alone admits nothing: R1's answer with no secret, no fingerprint sent, whatever
     the body carries that is no secret */
  for (const body of [undefined, null, {}, { secret: "" }, { secret: 7 }, "secret", [secret], () => { throw new Error("unread"); },
                      Promise.reject(new Error("unread"))]) {
    const stub = stubOf(w);
    const r = await door("casedocument", { ...q, secret }, stub, { viewer: "", body });
    assert.deepEqual([r.status, r.body], [404, stranger], String(body));
    assert.deepEqual([stub.seen.length, stub.seen[0]?.searchParams.has("secretSha"), stub.seen[0]?.searchParams.has("secret"),
                      stub.bodies[0]], [1, false, false, null], `${String(body)}: the address secret is never passed on`);
    answers.push(r);
  }
  /* the address secret is never hashed: the door's hash is asked of the body's secret only */
  /** @type {string[]} */
  const hashed = [];
  const url = new URL(`https://plane/?op=casedocument&case=CASE-2026-0001&edition=1&secret=${encodeURIComponent(secret)}`);
  await publicationDoorOp("casedocument", url, stubOf(w), { json, storeSilent, storeRefusal, doAnswer, NS_RATIFY, caseRatifyStatement,
    readerOf: async () => ({ viewer: "" }), sha256Hex: async (v) => { hashed.push(v); return sha256Hex(v); } });
  assert.deepEqual(hashed, [], "an address secret is not hashed");
  /* a store refusal is relayed as given, with no deprecation */
  const refused = () => Response.json({ ok: false, reason: "BAD_JSON", detail: "no" }, { status: 400 });
  const relayed = await door("casedocument", { ...q, secret }, replying(refused), { viewer: "" });
  assert.deepEqual([relayed.status, relayed.body], [400, { ok: false, reason: "BAD_JSON", detail: "no" }]);
  answers.push(relayed);
  /* no secret anywhere: R1's answer unchanged, no fingerprint sent */
  const none = await door("casedocument", q, stubOf(w), { viewer: "", body: {} });
  assert.deepEqual([none.status, none.body], [404, stranger]);
  answers.push(none);
  /* this module holds no row and no name for the address refusal: admission's gate refuses it before this door runs */
  assert.equal("CREDENTIAL_IN_ADDRESS" in DOOR, false, "admission's one site (K231), not this module's");
  /* nothing the door answers holds the secret, its digest or a deprecation */
  for (const r of answers) {
    assert.equal(JSON.stringify(r.body).includes(secret), false);
    assert.equal(JSON.stringify(r.body).includes(digest), false);
    assert.equal("deprecated" in r.body, false);
  }
});

test("R73 the store op reads the fingerprint from its request's body alone: a `secretSha` in the store request's address admits nothing", () => {
  const secret = "the grant's secret";
  const { w } = prepared();
  const grant = granted(w, secret);
  const url = new URL("http://do/casedocument?case=CASE-2026-0001&edition=1&viewer=");
  const viaBody = publicationOps(w.p, url, { secretSha: grant.secretSha }).casedocument();
  assert.deepEqual([viaBody.ok, "ratified" in viaBody ? viaBody.ratified : undefined], [true, false], "the body's fingerprint admits the live holder");
  url.searchParams.set("secretSha", grant.secretSha);
  const viaAddress = publicationOps(w.p, url, null).casedocument();
  assert.deepEqual([viaAddress.ok, "reason" in viaAddress ? viaAddress.reason : undefined], [false, "NO_CASE_DOCUMENT"], "the address's admits nothing");
  for (const b of [{}, { secretSha: 7 }, { secretSha: "" }, [grant.secretSha], "x"]) {
    const answer = publicationOps(w.p, url, b).casedocument();
    assert.equal("reason" in answer ? answer.reason : undefined, "NO_CASE_DOCUMENT", JSON.stringify(b));
  }
});
