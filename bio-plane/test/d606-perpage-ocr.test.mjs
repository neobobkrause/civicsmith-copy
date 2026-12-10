/* D-606 — A SCANNED DOCUMENT IS READ PAST ITS FIRST PAGE: THE PLANE ASKS THE OCR MEMBER ONCE PER DEFERRED PAGE.
 *
 * The member transcribes ONE page per invocation and names the rest in `deferred` (`ocr-worker/src/contract.mjs`
 * `chooseChunk`); `tier3Extend` called it once and never read `deferred`, so a scan was read to its first image-only
 * page (M-165: 174 of 190 selected pages unread on FW-20's walk). Two halves, and each is tested through `op=acquire`:
 *
 *  §1 THE REAL PATH — the real plane, the COMMITTED OCR member (bundle + wasm + model, `memberworker.mjs`), and D-460's
 *     committed two-page fixture (`test/fixtures/d460/`): both pages are pixels only, and ONLY page 1 is an agenda.
 *     Read to page 0 alone it is `generic`; read whole it is `meeting_agenda`. `agenda-p1.pdf` (the same two images,
 *     swapped) is the over-strictness arm: it read `meeting_agenda` before the loop and must still.
 *
 *  §2 THE BUDGET AND THE FAILURE MODES — a STUB member honouring the same one-page contract, over synthetic N-page
 *     scans, so each rule is one assertion: the loop stops at OCR_INVOCATIONS_PER_REQUEST (24; Cloudflare's stated
 *     32-invocation limit — THEIR claim — less a reserve) and says so; a call that THROWS ends the loop and never the
 *     acquire; a refused page keeps its marker and the pages after it are still asked; a page answered by a different
 *     engine build is not merged; a page answered to the wrong call is dropped.
 *
 * RESTATED 2026-10-24 (fix round 9, job 40; B48, K4909): the INLINE pass (`op=acquire`'s reading, `captureupload`, the press) makes no OCR call (reading-pipeline R55,
 * `read(..., {ocrInvocations: 0})`; extraction R103, job 28): every page is stated `ocr_left` and owed to the ledger. So the arms below that read pages
 * "through the op" were stale. They now assert, at `op=acquire`, that the OCR member is NOT called and the pages are owed and registered (`ocr_left`, never
 * transcribed in the request); and the PER-PAGE LOOP they proved (one call per deferred page, the budget of 24, the throw, the refusal, the other build, the
 * stray page) is proved on the ledger's pass: `read` of the acquired document with the member bound, default `ocrInvocations`, exactly as the ledger's
 * continuation tick calls it. What §1 proved with the committed member over D-460's fixture (agenda-p2 reads meeting_agenda) is
 * `test/m/reading-pipeline/convert-ocr.test.mjs` "R4 R6 (d606 §1)" (the same committed member, the same fixture, bound as OCR_WORKER).
 *
 * NEGATIVE CONTROL: RUN 2026-09-25, one arm, declared before arming. (1) STOP READING `deferred` — in
 * `askMemberPerPage` (then in the plane's `index.mjs`; now `bio-plane/src/reading-pipeline/index.mjs`) `const deferred = (first && Array.isArray(first.deferred) ? … : [])`
 * becomes `const deferred = ([])` (1 match, armed). DECLARED: MUST fail "agenda-p2 reads meeting_agenda through the op"
 * with the fixture reading `generic`, 1 transcribed / 1 unread (M-165's `shipped` row), and every §2/§3 arm that needs a
 * second call; MUST NOT fail "over-strictness: agenda-p1 … still reads meeting_agenda" (its agenda is page 0), the
 * throw arm's "does not fail the acquire", nor "the first call asked for all 30 pages". ACTUAL: 8 passed / 20 failed —
 * agenda-p2 got `generic` and [1,1] by name; agenda-p1 still `meeting_agenda` (its page-count arm failed, [1,1], as it
 * must); the three MUST-NOTs held -> 8/20. BASELINE 28/0. Restored by `cp` from a pristine copy: sha256 dc43a18e…249a before and
 * after, `cmp` identical, 895,450 B; re-run 28/0. Figures in `docs/development/measurements/M-175.md`.
 */
import "./stdio.mjs";                 /* D-282 */
import "./sandbox.mjs";               /* D-186 */
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { ocrWorkerDef } from "../../ocr-worker/test/memberworker.mjs";
import { memberWorker } from "../../ocr-worker/test/fixtures.mjs";
import { read } from "../src/reading-pipeline/index.mjs";
/** @import { HeadersInit } from "miniflare" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the Miniflare that ocr-worker's
   fixture takes, which it states from its own copy of miniflare (waits on ocr-worker); the evidence store `read` is
   handed, whose kind reading-pipeline does not yet state (its default, null, stands for it; waits on reading-pipeline). */
/** @param {*} v @returns {*} */
const unstated = (v) => v;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!hasMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Whether a member can be read of a value: of any but undefined and null. @param {unknown} v @returns {v is Members} */
function hasMembers(v) { return v !== undefined && v !== null; }
/** Miniflare, held as the two members asked past the op, which miniflare's types give only as `Request_2<any>`: its R2
 *  binding, to which a capture's bytes are put, and a worker by its name, handed on as it came.
 *  @typedef {{getR2Bucket(binding: string, worker: string): Promise<{put(key: string, bytes: Uint8Array): Promise<unknown>}>,
 *  getWorker(name: string): Promise<unknown>}} Bindings */
/** @param {unknown} v @returns {v is Bindings} */
const isBindings = (v) => hasMembers(v) && typeof v.getR2Bucket === "function" && typeof v.getWorker === "function";
/** The Miniflare made, as `Bindings`: one without the members throws a TypeError, as calling them did.
 *  @param {unknown} made @returns {Bindings} */
const bindingsOf = (made) => { if (!isBindings(made)) throw new TypeError("mf.getR2Bucket is not a function"); return made; };
/** A member read through `?.`: of undefined or null it is undefined. @param {unknown} v @param {string} k @returns {unknown} */
const opt = (v, k) => (v === undefined || v === null ? undefined : field(v, k));
/** A value the test's own steps guarantee present: absent, it throws a `TypeError`.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`${what} is undefined`); return v; };
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A list as the code reads it: a value that is none throws a `TypeError`. @param {unknown} v @param {string} what
 *  @returns {readonly unknown[]} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not an array`); return v; };

const SRC = fileURLToPath(new URL("../src/plane/index.mjs", import.meta.url));
/* D-460's two committed fixtures, each path written out */
const P2 = new Uint8Array(readFileSync(fileURLToPath(new URL("./fixtures/d460/agenda-p2.pdf", import.meta.url))));
const P1 = new Uint8Array(readFileSync(fileURLToPath(new URL("./fixtures/d460/agenda-p1.pdf", import.meta.url))));

let pass = 0, fail = 0, footReached = false;
process.on("exit", () => {
  if (!footReached) console.log(`\nd606-perpage-ocr: ${pass} passed, ${fail + 1} failed — SUITE ENDED BEFORE ITS OWN FOOT`);
});
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${JSON.stringify(got)}`}`);
  ok ? pass++ : fail++;
};
/** @param {RegExp} re @param {unknown} s */
const num = (re, s) => { const m = re.exec(String(s || "")); return m ? +String(m[1]) : 0; };
/** @param {unknown} rd */
const filledOf = (rd) => num(/(\d+) scanned page\(s\) were transcribed/, rd && field(rd, "basis"));
/** @param {unknown} rd */
const unreadOf = (rd) => num(/(\d+) page\(s\) with no text layer were not transcribed/, rd && field(rd, "basis"));

/* N image-only pages, each a 16x16 grey8 Flate image and nothing else: tier 1 marks every page `no_text_layer`. */
/** @param {number} n */
function scanPdf(n) {
  /** @type {{num: number, body?: string, head?: string, stream?: Buffer}[]} */
  const objs = [{ num: 1, body: "<< /Type /Catalog /Pages 2 0 R >>" },
    { num: 2, body: `<< /Type /Pages /Kids [${Array.from({ length: n }, (_, i) => `${3 + i * 3} 0 R`).join(" ")}] /Count ${n} >>` }];
  const img = deflateSync(Buffer.alloc(256, 0x80));
  const content = Buffer.from("q 612 0 0 792 0 0 cm /Im0 Do Q", "latin1");
  for (let i = 0; i < n; i++) {
    const p = 3 + i * 3;
    objs.push({ num: p, body: `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>` });
    objs.push({ num: p + 1, head: `<< /Length ${content.length} >>`, stream: content });
    objs.push({ num: p + 2, head: `<< /Type /XObject /Subtype /Image /Width 16 /Height 16 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.length} >>`, stream: img });
  }
  const chunks = [Buffer.from("%PDF-1.7\n", "latin1")];
  for (const o of objs) {
    chunks.push(Buffer.from(`${o.num} 0 obj\n`, "latin1"));
    if (o.stream) chunks.push(Buffer.from(String(o.head) + "\nstream\n", "latin1"), o.stream, Buffer.from("\nendstream\n", "latin1"));
    else chunks.push(Buffer.from(String(o.body) + "\n", "latin1"));
    chunks.push(Buffer.from("endobj\n", "latin1"));
  }
  chunks.push(Buffer.from("%%EOF\n", "latin1"));
  return new Uint8Array(Buffer.concat(chunks));
}

/* the documents served, by path */
const DOCS = new Map([["/p2.pdf", P2], ["/p1.pdf", P1], ["/scan30.pdf", scanPdf(30)], ["/scan6.pdf", scanPdf(6)]]);
/** @param {{readonly url: string}} request the request Miniflare hands the outbound service, read for its address */
const serve = (request) => {
  const b = DOCS.get(new URL(request.url).pathname);
  return b ? new Response(b, { headers: { "content-type": "application/pdf" } }) : new Response("unscripted", { status: 500 });
};
/** @param {string} ocr */
const planeDef = (ocr) => ({
  name: "plane", modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], serviceBindings: { OCR_WORKER: ocr },
  bindings: { ADMIN_TOKEN: "adm-606", MEMBER_TOKEN: "mem-606", PROBE_TOKEN: "prb-606", VERSION: "test",
              GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: serve,
});
/* A member's own session (the shared member key is retired, MEMBER_TOKEN_RETIRED): enrolled by the administrator and
   signed in with the member's password; every credential travels in the Authorization header, never the address
   (CREDENTIAL_IN_ADDRESS). One per plane, kept for its later calls. */
const SESSIONS = new WeakMap(/** @type {[Miniflare, HeadersInit][]} none yet */ ([]));
/** @param {Miniflare} mf */
const signIn = async (mf) => {
  /* a plane's session, once made (each held is a headers object, never undefined) */
  const held = SESSIONS.get(mf);
  if (held !== undefined) return held;
  /** @param {string} q @param {unknown} body @param {unknown} [token] @returns {Promise<unknown>} */
  const post = async (q, body, token) => {
    /* with a credential, its header; with none, no header */
    const j = await (token
      ? await mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", body: JSON.stringify(body), headers: { authorization: `Bearer ${token}` } })
      : await mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", body: JSON.stringify(body), headers: {} })).json();
    return j && typeof j === "object" && "result" in j ? j.result : j;
  };
  const add = await post("op=memberadd", { memberId: "m1", cover: "cover for m1", role: "member", capabilities: ["contribute"] }, "adm-606");
  if (!add || !field(add, "invite")) throw new Error(`memberadd: ${JSON.stringify(add)}`);
  const en = await post("op=enroll", { invite: field(add, "invite"), handle: "m1", password: "m1-passphrase-606" });
  if (!en || !field(en, "ok")) throw new Error(`enroll: ${JSON.stringify(en)}`);
  const lg = await post("op=login", { handle: "m1", password: "m1-passphrase-606" });
  if (!lg || !field(lg, "token")) throw new Error(`login: ${JSON.stringify(lg)}`);
  /** @type {HeadersInit} */
  const h = { authorization: `Bearer ${field(lg, "token")}` };
  SESSIONS.set(mf, h);
  return h;
};
/** @param {Miniflare} mf @param {string} path @returns {Promise<unknown>} */
const acquire = async (mf, path) => (await (await mf.dispatchFetch("http://x/api/?op=acquire", { method: "POST", headers: await signIn(mf),
  body: JSON.stringify({ locator: "https://oakland.legistar.com" + path, authority: "City Clerk" }) })).json());

try {
  console.log("--- 1 · the real member over D-460's committed two-page fixture ---");
  {
    const mf = new Miniflare({ workers: [planeDef("ocr-worker"), ocrWorkerDef()] });
    try {
      const r2 = await acquire(mf, "/p2.pdf");
      const rd = opt(field(r2, "document"), "reading") || {};
      t("agenda-p2 (the agenda on page 1 only) is acquired", field(r2, "ok"), true);
      t("agenda-p2: the inline pass asked the member for no page: none transcribed, both pages owed (`ocr_left`), still a candidate", [filledOf(rd), field(rd, "ocr_left") && field(rd, "ocr_left", "pages"), field(rd, "tier3_candidate")], [0, 2, true]);
      const r1 = await acquire(mf, "/p1.pdf");
      const rd1 = opt(field(r1, "document"), "reading") || {};
      t("agenda-p1: likewise none transcribed in the request, both pages owed", [filledOf(rd1), field(rd1, "ocr_left") && field(rd1, "ocr_left", "pages")], [0, 2]);
    } finally { await mf.dispose(); }
  }

  /* the inline pass (`op=acquire`) asks the member nothing; the ledger's pass is `read` of the acquired document with the member bound */
  /** @param {string} mode @param {string} path */
  const viaMember = async (mode, path) => {
    /* the member is ocr-worker's published fixture `memberWorker`: the real member behind a front that logs the pages asked and applies the one named deviation */
    const fx = await memberWorker({ mode, name: "ocr-stub", store: "bio" });
    const mf = new Miniflare({ workers: [planeDef("ocr-stub"), ...fx.workers] });
    try {
      await fx.prepare(unstated(mf));
      const r = await acquire(mf, path);
      /* the real member reads the one-page picture the fixture publishes, as the capture's page asked */
      await (await bindingsOf(mf).getR2Bucket("CAPTURES", fx.realName)).put(`bio/captures/${field(r, "document", "capture", "sha256")}`, fx.readable.bytes);
      const logOf = () => fx.log(unstated(mf));
      const inline = await logOf();
      const bytes = DOCS.get(path);
      /** @param {unknown} _d @param {{range?: {offset: number, length: number}} | null | undefined} o */
      const get = async (_d, o) => { const held = must(bytes, path), at = o && o.range ? o.range.offset : 0, end = o && o.range ? Math.min(held.length, at + o.range.length) : held.length;
        return { size: held.length, arrayBuffer: async () => held.buffer.slice(held.byteOffset + at, held.byteOffset + end) }; };
      const evidence = { head: async () => ({ size: must(bytes, path).length }), get };
      /** @type {unknown} reading-pipeline's answer, whose kind it does not yet state */
      /* the document is the plane's own answer, handed back to reading-pipeline as it came: reading-pipeline states its
         `ReadDocument` and offers no reader of one, so the answer's kind is left unstated, as is the Miniflare worker handed as
         its `MemberBinding`; both wait on reading-pipeline */
      const out = await read(unstated(field(r, "document")), { evidence: unstated(evidence), env: { OCR_WORKER: unstated(await bindingsOf(mf).getWorker("ocr-stub")) }, storeName: "bio" });
      const log = await logOf();
      return { r, rd: field(out, "reading") || {}, log, doc: field(out, "reading"), inline, inlineRd: opt(field(r, "document"), "reading") || {} };
    } finally { await mf.dispose(); }
  };

  console.log("\n--- 2 · the budget: a 30-page scan, one call per page, at most 24 calls ---");
  {
    const { r, rd, log, inline, inlineRd } = await viaMember("chunk", "/scan30.pdf");
    t("the acquire succeeds", field(r, "ok"), true);
    t("the inline pass (op=acquire) made NO call to the member; its 30 pages are owed (`ocr_left`) and none transcribed", [inline.length, field(inlineRd, "ocr_left") && field(inlineRd, "ocr_left", "pages"), filledOf(inlineRd)], [0, 30, 0]);
    t("the first call asked for all 30 pages", (log[0] || []).length, 30);
    t("every later call asked for exactly ONE page, in order", log.slice(1).map((l) => l.length === 1 ? l[0] : l),
      Array.from({ length: 23 }, (_, i) => i + 1));
    t("24 invocations in all — the budget, not the page count", log.length, 24);
    t("24 pages transcribed, 6 stay unread", [filledOf(rd), unreadOf(rd)], [24, 6]);
    /* RE-PINNED 2026-09-27 (T5-12, legacy-tests; extraction R5, "the note says which"): the loop's note now NAMES
       the pages it did not merge, numbered from 1 (`describePages`): the tail of 0-based pages 24..29 is "pages 25-30",
       where the old sentence gave only its first page, 0-based ("from page 24"). */
    t("the basis says the tail was NOT ASKED, from which page, and whose limit", /6 of them \(pages 25-30\) were not asked for in this request.*32 Worker invocations per request — their claim/.test(String(field(rd, "basis") || "")), true);
    t("and the capture stays a tier-3 candidate", field(rd, "tier3_candidate"), true);
  }
  {
    const { rd, log } = await viaMember("chunk", "/scan6.pdf");
    t("under the budget every page is read: 6 calls, 6 transcribed, 0 unread", [log.length, filledOf(rd), unreadOf(rd)], [6, 6, 0]);
    t("and nothing is said about a budget it did not meet", /not asked for/.test(String(field(rd, "basis") || "")), false);
    t("a fully read scan no longer wants OCR", field(rd, "tier3_candidate") ?? false, false);
  }

  console.log("\n--- 3 · failure modes: a throw, a refusal, a different build, a stray page ---");
  {
    const { r, rd, log } = await viaMember("throw", "/scan6.pdf");
    t("a binding call that THROWS does not fail the acquire", [field(r, "ok"), !!field(r, "document")], [true, true]);
    t("the pages before it are kept (0,1,2) and the rest stay unread", [filledOf(rd), unreadOf(rd)], [3, 3]);
    t("the loop stopped at the throw", log.length, 4);
    /* RE-PINNED 2026-09-27 (T5-12, legacy-tests; extraction R5): the call for 0-based page 3 is "page 4", numbered from
       1, and the pages from it on are now named ("pages 4-6"). */
    t("the basis names the page whose call failed", /the call for page 4 failed, so 3 page\(s\) from it on \(pages 4-6\) were not transcribed/.test(String(field(rd, "basis") || "")), true);
  }
  {
    const { rd, log } = await viaMember("refuse", "/scan6.pdf");
    t("a refused FIRST page no longer ends the document: every page is still asked", log.length, 6);
    t("the refused pages (0 and 2) keep their markers; the other four are read", [filledOf(rd), unreadOf(rd)], [4, 2]);
    t("the basis counts the declined pages", /declined 2 page\(s\)/.test(String(field(rd, "basis") || "")), true);
  }
  {
    const { rd, doc } = await viaMember("version", "/scan6.pdf");
    t("a page answered by a different engine build is not merged", [filledOf(rd), unreadOf(rd)], [5, 1]);
    /* RE-PINNED 2026-09-27 (T5-12, legacy-tests; extraction R5): the page is now named (0-based 4 = "page 5"). */
    t("and the basis says why", /1 page\(s\) \(page 5\) were answered under a different engine build/.test(String(field(rd, "basis") || "")), true);
    const chain = opt(doc, "text_source");
    t("the chain names the ONE build the merged pages came from",
      (isList(chain) ? chain : list(field(rd, "text_source") || [], "text_source")).filter((s) => field(s, "step") === "ocr").map((s) => field(s, "version")), ["0.11.0"]);
  }
  {
    const { rd } = await viaMember("stray", "/scan6.pdf");
    t("a page answered to the wrong call is dropped, and the asked page stays unread", [filledOf(rd), unreadOf(rd)], [5, 1]);
    t("and the basis counts it", /1 page\(s\) the OCR member returned were not the page that call asked for/.test(String(field(rd, "basis") || "")), true);
  }
  footReached = true;
} catch (e) {
  console.log(`  FAIL  the suite threw: ${e && field(e, "stack") || e}`); fail++;
}
console.log(`\nd606-perpage-ocr: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
