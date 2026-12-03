/* capture through the whole plane (the Worker's entry under Miniflare, as `wrangler.jsonc` runs it): the four ops whose
   dispatch moved out of `src/index.mjs` into capture's `captureOp` (the legacy-index map's §4.4 plain move, K649 (7))
   are reached at the door exactly as before, behind the token, `acquire` read by extraction's reader and carrying the
   grade note. `knock` is `doorbell`'s (T42, K2607), its door test doorbell's; capture's copy is deleted (T43, N849). The
   network is scripted. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { Miniflare } from "miniflare";
import { ACQUIRE_GRADE_NOTE } from "../../../src/capture/index.mjs";

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const T = { admin: "cap-adm", member: "cap-mem" };
/** @param {string} s */
const sha = (s) => createHash("sha256").update(Buffer.from(s)).digest("hex");
/** @type {Miniflare | undefined} */
let mf;
/** The plane, once `before` made it; none fails the test, as calling it would throw. */
const planeOf = () => mf ?? assert.fail("the plane is not made");
/** A request's parts as these tests send them. @typedef {{method?: string, body?: string | Uint8Array, headers?: {[name: string]: string}}} Init */
/** What `v.<path…>` reads, as a plain read gives it; reading through null or undefined fails the test, as the plain read throws.
 *  @param {unknown} v @param {...string} path @returns {unknown} */
const pick = (v, ...path) => path.reduce((/** @type {unknown} */ o, k) => {
  if (o === null || o === undefined) return assert.fail(`cannot read ${k} of ${String(o)}`);
  return Reflect.get(Object(o), k);
}, v);

before(async () => {
  mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } },
    r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: T.admin, MEMBER_TOKEN: T.member, VERSION: "test" },
    outboundService(/** @type {Request} */ req) {
      if (new URL(req.url).hostname === "docs.example.org")
        return new Response("the minutes of the meeting", { headers: { "content-type": "text/plain" } });
      return new Response("unscripted", { status: 500 });
    },
  });
});
after(async () => { if (mf) await mf.dispose(); });

/** @param {string} q @param {Init} [init] */
const send = async (q, init) => {
  const res = await planeOf().dispatchFetch(`http://x/api/?${q}`, init);
  const text = await res.text();
  /** @type {unknown} */
  let body = null; try { body = JSON.parse(text); } catch { body = null; }
  return { status: res.status, body, text };
};
/* A member's own session (the shared member key is retired, MEMBER_TOKEN_RETIRED): enrolled by the administrator and
   signed in with the member's password. Every credential travels in the Authorization header, never the address
   (CREDENTIAL_IN_ADDRESS). */
/** @type {unknown} */
let session = null;
/** @param {unknown} token @param {Init} [init] @returns {Init} */
const bearer = (token, init = {}) => ({ ...init, headers: { ...(init.headers || {}), authorization: `Bearer ${token}` } });
const signedIn = async () => {
  if (session) return session;
  /** @param {string} q @param {unknown} token @param {unknown} body */
  const post = async (q, token, body) => (await send(q, bearer(token, { method: "POST", body: JSON.stringify(body) }))).body;
  const add = await post("op=memberadd", T.admin, { memberId: "m1", cover: "cover for m1", role: "member", capabilities: ["contribute"] });
  /** @param {unknown} j */
  const unwrap = (j) => (j && typeof j === "object" && "result" in j ? j.result : j);
  const invite = unwrap(add) && pick(unwrap(add), "invite");
  if (!invite) throw new Error(`memberadd: ${JSON.stringify(add)}`);
  const en = unwrap((await send("op=enroll", { method: "POST", body: JSON.stringify({ invite, handle: "m1", password: "m1-passphrase-capture" }) })).body);
  if (!en || !pick(en, "ok")) throw new Error(`enroll: ${JSON.stringify(en)}`);
  const lg = unwrap((await send("op=login", { method: "POST", body: JSON.stringify({ handle: "m1", password: "m1-passphrase-capture" }) })).body);
  if (!lg || !pick(lg, "token")) throw new Error(`login: ${JSON.stringify(lg)}`);
  return (session = pick(lg, "token"));
};
/** @param {string} q @param {Init} [init] */
const member = async (q, init = {}) => {
  const res = await planeOf().dispatchFetch(`http://x/api/?${q}`, bearer(await signedIn(), init));
  const text = await res.text();
  /** @type {unknown} */
  let body = null; try { body = JSON.parse(text); } catch { body = null; }
  return { status: res.status, body, text };
};

test("R21 R27 R73 (K649 (7)): op=capture, op=links, op=archivelookup and op=acquire are reached behind the token through captureOp; acquire is read by extraction and carries the grade note", async () => {
  const bytes = "evidence held by digest", d = sha(bytes);
  const put = await member(`op=capture&sha256=${d}`, { method: "PUT", body: bytes });
  assert.deepEqual([put.status, pick(put.body, "ok"), pick(put.body, "existed")], [200, true, false], put.text);
  /* capture's own read (R21) answers the binding classes; a member session's GET of bytes is file-safety's opening
     (control-plane R62, file-safety R8), so the read here is the administrator's */
  const got = await send(`op=capture&sha256=${d}`, bearer(T.admin));
  assert.deepEqual([got.status, got.text], [200, bytes]);
  const none = await send(`op=capture&sha256=${sha("never")}`, bearer(T.admin));
  assert.deepEqual([none.status, pick(none.body, "reason")], [404, "EVIDENCE_NOT_HELD"]);
  const links = await member(`op=links&address=${encodeURIComponent("https://t.example/u")}`);
  assert.deepEqual([links.status, pick(links.body, "ok"), pick(links.body, "count")], [200, true, 0], links.text);
  const al = await member(`op=archivelookup`, { method: "POST", body: JSON.stringify({ address: "https://t.example/d" }) });
  assert.ok(al.body && al.status !== 404 && pick(al.body, "reason") !== "STORE_DID_NOT_ANSWER", al.text);
  const acq = await member(`op=acquire`, { method: "POST", body: JSON.stringify({ locator: "https://docs.example.org/minutes.txt" }) });
  assert.equal(acq.status, 200, acq.text);
  assert.equal(pick(acq.body, "note"), ACQUIRE_GRADE_NOTE);
  assert.equal(pick(acq.body, "document", "capture", "sha256"), sha("the minutes of the meeting"));
  assert.ok("reading" in Object(pick(acq.body, "document")), "extraction's reader was handed the filed document");
  /* the door still refuses before capture is reached */
  const anon = await send("op=capture&sha256=" + d);
  assert.ok(anon.status === 401 || anon.status === 403, `no token: ${anon.status}`);
});
