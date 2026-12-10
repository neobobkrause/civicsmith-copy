/* capture: the op handlers at the module's interface (ops.mjs): op=capture (R21), op=links (R27, R29, with the
   control plane's viewer stamp) and op=acquire's forward (R73, acquisition R8, K72 (8), N103). The control plane's
   envelope helpers are stand-ins; the Durable Object stub answers through the module's own routes. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, sha, receipt, register, network } from "./fixture.mjs";
import { captureOps } from "../../../src/capture/index.mjs";
import { captureObjectOp, linksOp, acquireOp, withReading, captureOp } from "../../../src/capture/ops.mjs";
import { ACQUIRE_GRADE_NOTE } from "../../../src/capture/index.mjs";
/** @import { Capture, OpsFields } from "../../../src/capture/index.mjs" */
/** @import { Answered, JsonFn, StoreSilentFn, StoreRefusalFn, StorageAbsentFn, RequiredArgumentFn, DoAnswerFn, Stub, Ledger, Bounds, Handlers, ReadResult } from "../../../src/capture/ops.mjs" */
/** What `captureObjectOp` is handed. @typedef {{json: JsonFn, storageAbsent: StorageAbsentFn, requiredArgument: RequiredArgumentFn, key: (sha: string) => string, storeName: string, cls: string, ledger?: Ledger | null, bounds?: Bounds | null}} ObjectHelpers */
/** What `acquireOp` is handed. @typedef {{json: JsonFn, storeSilent: StoreSilentFn, storeRefusal?: StoreRefusalFn | undefined, storageAbsent: StorageAbsentFn, doAnswer: DoAnswerFn, cls: string, member?: boolean | undefined, sessMember?: string | undefined, storeName: string, trace?: string | null | undefined, viewer?: string | null | undefined}} AcquireHelpers */
/** The Durable Object stub as the tests call it too: with a Request as well as an address.
 *  @typedef {{fetch: (req: string | Request, init?: {method?: string, headers?: {[k: string]: string}, body?: string}) => Promise<Response>}} TestStub */

/** @param {unknown} o @param {number} [status] @returns {Response} */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {string} op @param {string} argument @param {string} shape @param {string} error */
const requiredArgument = (op, argument, shape, error) => ({ reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error });
/** @param {string} op @param {string} error */
const storageAbsent = (op, error) => json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op, error }, 503);
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502);
/* The control plane's envelope reader (index.mjs `doAnswer`), as it is handed to the ops (N247). */
/** @param {Promise<Response>} res @returns {Promise<Answered>} */
const doAnswer = async (res) => {
  /** @type {unknown} */
  let out = null;
  try {
    out = await (await res).json();
  } catch {
    out = null;
  }
  if (typeof out === "object" && out !== null && "ok" in out && out.ok === true) {
    /* the envelope this module's own Durable Object answered (`stubOf` below): decoded here, as the control plane's reader decodes it */
    const result = /** @type {{status?: number, body?: unknown} & {[k: string]: unknown} | undefined} */ ("result" in out ? out.result : undefined);
    if (result === undefined) return { answered: true };
    return { answered: true, result };
  }
  return { answered: false }; };
/** @param {Capture} c @returns {TestStub} */
const stubOf = (c) => ({ async fetch(req, init) {
  /* an address and its init are read as a Request made of them reads (no body: none) */
  const url = new URL(typeof req === "string" ? req : req.url);
  const method = typeof req === "string" ? (init?.method ?? "GET") : req.method;
  const text = typeof req === "string" ? (init?.body ?? "") : await req.text();
  /* the body this module's own op handlers sent to their own Durable Object: decoded as its routes read it */
  const body = method === "POST" ? /** @type {OpsFields | null} */ (JSON.parse(text || "null")) : null;
  const ops = captureOps(c, url, body, c.env);
  const name = url.pathname.slice(1);
  /** @type {unknown} */
  let result;
  if (name === "linksto") result = ops.linksto();
  else if (name === "navchanges") result = ops.navchanges();
  else if (name === "resolvelinks") result = ops.resolvelinks();
  else if (name === "archivelookup") result = ops.archivelookup();
  else if (name === "acquire") result = ops.acquire();
  else throw new TypeError(`no op ${name} in this stub`);
  return json({ ok: true, result: await result });
} });
/** @type {Stub} */
const silent = { async fetch() { return json({ ok: false }, 500); } };

test("R21: op=capture puts by digest, refuses a body hashing to anything else naming both, never rewrites, gets with 206 and a sanitised name, and answers storage absent", async () => {
  const b = bucket();
  const env = { CAPTURES: b };
  /** @param {string} s */
  const key = (s) => `bio/captures/${s}`;
  /** @type {ObjectHelpers} */
  const h = { json, storageAbsent, requiredArgument, key, storeName: "bio", cls: "member" };
  /** @param {string} method @param {string} qs @param {string | null} [body] @param {{[name: string]: string}} [headers] */
  const call = (method, qs, body, headers = {}) => captureObjectOp(body ? new Request(`https://p/?op=capture&${qs}`, { method, headers, body })
                                                                        : new Request(`https://p/?op=capture&${qs}`, { method, headers }),
                                                                   new URL(`https://p/?op=capture&${qs}`), env, h);
  const bytes = "evidence bytes", d = sha(bytes);
  const bad = await (await call("PUT", "sha256=nothex")).json();
  assert.ok(typeof bad === "object" && bad !== null && "reason" in bad);
  assert.equal(bad.reason, "REQUIRED_ARGUMENT_MISSING");
  const upper = await (await call("PUT", `sha256=${d.toUpperCase()}`, bytes)).json();
  assert.ok(typeof upper === "object" && upper !== null && "ok" in upper);
  assert.equal(upper.ok, true, "the parameter is read lowercased");
  b.held.clear();
  const wrong = await call("PUT", `sha256=${sha("other")}`, bytes);
  const w = await wrong.json();
  assert.ok(typeof w === "object" && w !== null && "reason" in w && "expected" in w && "got" in w);
  assert.deepEqual([wrong.status, w.reason, w.expected, w.got], [400, "INTEGRITY", sha("other"), d]);
  const first = await (await call("PUT", `sha256=${d}`, bytes)).json();
  assert.ok(typeof first === "object" && first !== null && "ok" in first && "existed" in first && "bytes" in first);
  assert.deepEqual([first.ok, first.existed, first.bytes], [true, false, bytes.length]);
  const put = b.calls.find((c) => c[0] === "put" && c[1] === key(d));
  assert.ok(put !== undefined);
  const putOptions = put[2];
  assert.ok(typeof putOptions === "object" && putOptions !== null && "sha256" in putOptions);
  assert.ok(putOptions.sha256, "stored with its checksum");
  const puts = b.calls.filter((c) => c[0] === "put").length;
  const again = await (await call("POST", `sha256=${d}`, bytes)).json();
  assert.ok(typeof again === "object" && again !== null && "existed" in again);
  assert.deepEqual([again.existed, b.calls.filter((c) => c[0] === "put").length], [true, puts], "not rewritten");
  const got = await call("GET", `sha256=${d}&dl=re port<>.pdf`);
  assert.equal(got.status, 200); assert.equal(got.headers.get("x-capture-sha256"), d);
  assert.equal(got.headers.get("content-disposition"), 'attachment; filename="re port.pdf"');
  assert.equal(await got.text(), bytes);
  assert.equal((await call("GET", `sha256=${d}`, null, { range: "bytes=0-3" })).status, 206);
  const nf = await call("GET", `sha256=${sha("none")}`);
  const nfBody = await nf.json();
  assert.ok(typeof nfBody === "object" && nfBody !== null && "reason" in nfBody);
  assert.deepEqual([nf.status, nfBody.reason], [404, "EVIDENCE_NOT_HELD"]);
  const absent = await captureObjectOp(new Request("https://p/?op=capture"), new URL(`https://p/?op=capture&sha256=${d}`), {}, h);
  const absentBody = await absent.json();
  assert.ok(typeof absentBody === "object" && absentBody !== null && "reason" in absentBody);
  assert.deepEqual([absent.status, absentBody.reason], [503, "EVIDENCE_STORAGE_NOT_CONFIGURED"]);
});

test("R27 R29: op=links answers what points at an address, a capture's links, and a host's navigation changes, each through the caller's viewer; silence is never an empty answer", async () => {
  const { c, s } = fresh();
  s.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('dave', 'd', 'member', 'active', 'x', 'x')`);
  register(s, "a".repeat(64), "PROJ-1", { type: "project" });
  c.recordLinks({ sourceCapture: "a".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  c.recordLinks({ sourceCapture: "b".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  const st = stubOf(c);
  /** @param {string} qs @param {string} viewer */
  const op = async (qs, viewer) => { const r = await linksOp(new URL(`https://p/?op=links&${qs}`), st, { json, storeSilent, doAnswer, viewer }); return { status: r.status, body: await r.json() }; };
  const byAddress = (await op("address=HTTPS://T.EXAMPLE/u", "class:admin")).body;
  assert.ok(typeof byAddress === "object" && byAddress !== null && "count" in byAddress);
  assert.equal(byAddress.count, 2, "the address is normalised");
  const byDave = (await op("address=https://t.example/u", "member:dave")).body;
  assert.ok(typeof byDave === "object" && byDave !== null && "count" in byDave);
  assert.equal(byDave.count, 1);
  const linksA = (await op(`capture=${"a".repeat(64)}`, "member:dave")).body;
  assert.ok(typeof linksA === "object" && linksA !== null && "resolved" in linksA);
  assert.equal(linksA.resolved, 0);
  const linksB = (await op(`capture=${"b".repeat(64)}`, "member:dave")).body;
  assert.ok(typeof linksB === "object" && linksB !== null && "resolved" in linksB);
  assert.equal(linksB.resolved, 1);
  receipt(s, { address: "https://h.example/p", capture: "c".repeat(64), first: "2026-01-01T00:00:00Z" });
  c.recordLinks({ sourceCapture: "c".repeat(64), capturedAt: "2026-01-01T00:00:00Z",
                  links: [{ ref: "n", address: "https://h.example/n", address_norm: "https://h.example/n", chrome: true, chrome_basis: "<nav>" }] });
  const nav = (await op("host=h.example", "member:dave")).body;
  assert.ok(typeof nav === "object" && nav !== null && "observations" in nav);
  assert.equal(nav.observations, 1);
  const need = await op("", "member:dave");
  const needBody = need.body;
  assert.ok(typeof needBody === "object" && needBody !== null && "reason" in needBody);
  assert.deepEqual([need.status, needBody.reason], [400, "NEED_CAPTURE_OR_ADDRESS"]);
  const sil = await linksOp(new URL("https://p/?op=links&address=https://t.example/u"), silent, { json, storeSilent, doAnswer, viewer: "class:admin" });
  assert.equal(sil.status, 502);
});

test("R73 (acquisition R8) N103: op=acquire forwards to the service with the control plane's stamps and answers the filed capture alone: no reading, no reading inputs, no second read of the primary", async () => {
  const b = bucket();
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "i" } });
  const st = stubOf(f.c);
  const env = { CAPTURES: b };
  const net = network({ "https://a.example/t.txt": () => new Response("plain text body", { headers: { "content-type": "text/plain" } }),
                        "https://a.example/u.txt": () => new Response("other text body", { headers: { "content-type": "text/plain" } }) });
  try {
    /** @type {AcquireHelpers} */
    const h = { json, storeSilent, storageAbsent, doAnswer, cls: "member", member: true, sessMember: "m1", storeName: "bio" };
    const get = await acquireOp(new Request("https://p/?op=acquire"), env, st, h);
    assert.ok("response" in get);
    assert.equal(get.response.status, 405);
    const none = await acquireOp(new Request("https://p/", { method: "POST", body: "{}" }), {}, st, h);
    assert.ok("response" in none);
    assert.equal(none.response.status, 503);
    const reads = () => b.calls.filter((c) => c[0] === "get").length;
    const r0 = reads();
    const out = await acquireOp(new Request("https://p/", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }), env, st, h);
    const byOp = reads() - r0;
    assert.deepEqual(Object.keys(out), ["answer"], "the op answers the filed capture and nothing for a reader");
    assert.ok("answer" in out);
    assert.equal(out.answer.ok, true);
    const doc = out.answer.document;
    assert.ok(doc !== undefined && doc.capture !== undefined);
    assert.equal("reading" in doc, false, "the service does not read");
    assert.ok("actor_class" in doc.capture);
    assert.equal(doc.capture.actor_class, "member", "the stamps reached the service");
    assert.equal(doc.capture.sha256, sha("plain text body"));
    /* the service alone, over a capture of the same shape, reads the store exactly as often: the op adds no read */
    const r1 = reads();
    await st.fetch(new Request("http://x/acquire?cls=member&member=1&sessMember=m1&store=bio", { method: "POST", body: JSON.stringify({ locator: "https://a.example/u.txt" }) }));
    assert.equal(byOp, reads() - r1, "no second read of the primary by the op");
    const composed = withReading({ ...out.answer, document: doc }, { reading: { found: false }, textUnits: [{ u: 1 }], textUnitsOverBound: 0 });
    assert.ok("document" in composed);
    const composedDoc = composed.document;
    assert.ok(typeof composedDoc === "object" && composedDoc !== null);
    assert.deepEqual(Object.keys(composedDoc).slice(0, 6), ["file", "locator", "retrieved", "profile", "reading", "text_units"]);
    const refused = await acquireOp(new Request("https://p/", { method: "POST", body: JSON.stringify({ locator: "http://x" }) }), env, st, h);
    assert.ok("response" in refused);
    assert.equal(refused.response.status, 400);
    const sil = await acquireOp(new Request("https://p/", { method: "POST", body: "{}" }), env, silent, h);
    assert.ok("response" in sil);
    assert.equal(sil.response.status, 502);
  } finally { net.restore(); }
});

/* The legacy-index map's §4.4 plain move (K649 (7)): the door hands its op to capture's two dispatchers, which answer
   each of their ops exactly as the handler it names and null for any other, so the door routes on. */
test("R21 R27 R73 (K649 (7)): captureOp answers links, capture, archivelookup and acquire through their handlers with the door's stamps, hands an acquire's filed document to the door's reader and adds the grade note; any other op, knock included (doorbell's, T42), is null", async () => {
  const b = bucket();
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "i" } });
  const st = stubOf(f.c);
  const env = { CAPTURES: b };
  let reached = 0;
  /** @returns {Stub} */
  const store = () => { reached++; return st; };
  /** @type {[string | null | undefined, boolean][]} */
  const read = [];
  /** @type {Handlers} */
  const h = { json, storeSilent, doAnswer, storageAbsent, requiredArgument, cls: "member", member: true, sessMember: "m1", storeName: "bio",
              key: (s) => `bio/captures/${s}`, viewer: "class:admin",
              readAcquired: async (answer, at) => {
                const filed = answer.document;
                assert.ok(filed !== undefined && filed.capture !== undefined);
                read.push([filed.capture.sha256, at === st]); return { body: { ok: true, document: filed, read: true } }; } };
  /** @param {string} qs @param {{method: string, body: string}} [init] */
  const req = (qs, init) => (init === undefined ? new Request(`https://p/?${qs}`) : new Request(`https://p/?${qs}`, { method: init.method, body: init.body }));
  /* not this module's: null, and the store is never reached */
  for (const op of ["knock", "attest", "governorstate", "pdfstructure", "nonsense", ""])
    assert.equal(await captureOp(op, req(`op=${op}`), new URL(`https://p/?op=${op}`), env, store, h), null, op);
  assert.equal(reached, 0);
  /* capture: the object op with the door's key and class */
  const bytes = "held bytes", d = sha(bytes);
  const putRes = await captureOp("capture", req(`op=capture&sha256=${d}`, { method: "PUT", body: bytes }), new URL(`https://p/?op=capture&sha256=${d}`), env, store, h);
  assert.ok(putRes !== null);
  const put = await putRes.json();
  assert.ok(typeof put === "object" && put !== null && "ok" in put && "existed" in put && "store" in put && "tokenClass" in put);
  assert.deepEqual([put.ok, put.existed, put.store, put.tokenClass], [true, false, "bio", "member"]);
  assert.ok(b.held.has(`bio/captures/${d}`), "under the door's key");
  assert.equal(reached, 0, "the object op asks no store");
  /* links: the door's viewer reaches the read */
  f.c.recordLinks({ sourceCapture: "a".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  const linksRes = await captureOp("links", req("op=links&address=https://t.example/u"), new URL("https://p/?op=links&address=https://t.example/u"), env, store, h);
  assert.ok(linksRes !== null);
  const links = await linksRes.json();
  assert.ok(typeof links === "object" && links !== null && "ok" in links && "count" in links);
  assert.deepEqual([links.ok, links.count], [true, 1]);
  /* archivelookup: forwarded to the service */
  const al = await captureOp("archivelookup", req("op=archivelookup", { method: "POST", body: JSON.stringify({ address: "https://t.example/d" }) }),
                             new URL("https://p/?op=archivelookup"), env, store, h);
  assert.ok(al !== null);
  assert.notEqual(al.status, 502, "the store answered");
  /* acquire: filed by the service, read by the door's reader over the same store, the note added */
  const net = network({ "https://a.example/t.txt": () => new Response("plain text body", { headers: { "content-type": "text/plain" } }) });
  try {
    const r = await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }),
                              new URL("https://p/?op=acquire"), env, store, h);
    assert.ok(r !== null);
    const body = await r.json();
    assert.equal(r.status, 200);
    assert.ok(typeof body === "object" && body !== null && "read" in body && "note" in body && "document" in body);
    const readDoc = body.document;
    assert.ok(typeof readDoc === "object" && readDoc !== null && "capture" in readDoc);
    const readCapture = readDoc.capture;
    assert.ok(typeof readCapture === "object" && readCapture !== null && "actor" in readCapture);
    assert.deepEqual([body.read, body.note, readCapture.actor], [true, ACQUIRE_GRADE_NOTE, "m1"]);
    assert.deepEqual(read, [[sha("plain text body"), true]], "the reader was handed the filed capture and the op's store");
    /* a refusal from the service answers as the handler does, and no reader is asked */
    const refused = await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "http://x" }) }),
                                    new URL("https://p/?op=acquire"), env, store, h);
    assert.ok(refused !== null);
    assert.equal(refused.status, 400);
    assert.equal(read.length, 1);
    /* the reader's own refusal is the answer */
    const own = await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }),
                                new URL("https://p/?op=acquire"), env, store, { ...h, readAcquired: async () => ({ response: json({ ok: false, reason: "READ_REFUSED" }, 409) }) });
    assert.ok(own !== null);
    const ownBody = await own.json();
    assert.ok(typeof ownBody === "object" && ownBody !== null && "reason" in ownBody);
    assert.deepEqual([own.status, ownBody.reason], [409, "READ_REFUSED"]);
  } finally { net.restore(); }
});
