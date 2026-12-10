/* CAP-13 — the reuse floor counts PAGES, not primary captures.
 *
 * `CAPTURE-SCALING.md` §Job one, reuse condition 3: stored bytes stand in for a
 * fetch only when at least two DOCUMENTS on the host have referenced the asset,
 * "because an asset only one page references is that page's own". The plane
 * counted `COUNT(DISTINCT primary_sha)` over `site_asset_refs` (`siteAssets`,
 * `siteChrome` in `store.mjs`), and `primary_sha` is the content hash of the
 * captured primary. So one page whose bytes changed between two captures was
 * two "documents": it met the floor ALONE, and every re-capture of a changed page
 * wrote an inflated "across N documents on this host" into the capture manifest
 * (content-addressed bytes nothing corrects).
 *
 * THE PAGE IDENTITY CHOSEN: the primary's DOCUMENT ADDRESS, i.e.
 * `captured_locators.address_norm` for `capture_sha = primary_sha`. It is the
 * identity the record already keys a document on (D-96/D-99: an archive capture
 * and a direct one of the same document land on the SAME locator row; a Drive
 * export files under the Drive link), and D-58 writes it for every capture. A
 * primary with NO locator row (a capture from before D-58, or one whose locator
 * write failed inside its swallowing `try`) cannot say which page it was, so it
 * is counted apart as `documents_undetermined` and never guessed into either
 * bucket: the floor is met only by determined pages, and a floor that the
 * undetermined remainder COULD meet is refused by its own name
 * (`shared_across_documents_undetermined`) rather than as "not yet shared".
 *
 * Everything asserted about reuse goes THROUGH THE OP (`op=acquire` with
 * `subresources: true`), reading the response the caller gets: which parts were
 * reused, the manifest's `not_reused` reasons, and `reused_seen_in_documents`.
 * The legacy fixture (arm C) seeds a ref row with no locator through the store
 * route, because no op can manufacture the pre-D-58 state; `siteChrome` (arm D)
 * is read through its store route because no op exposes it (`sitechrome` occurs
 * in no OPS row).
 *
 * HOW A LIAR PASSES A WEAKER CHECK, AND WHAT CLOSES IT: a BYTE-IDENTICAL
 * re-capture never moved the count (same primary sha, one ref row), so a suite
 * re-capturing unchanged bytes passes on the defect. Every re-capture here
 * CHANGES the page's bytes, and arm A asserts the primary shas differ before it
 * believes anything about the count. And a suite that only asserts "not reused"
 * passes if reuse is simply broken: arm B asserts two DIFFERENT pages DO reach
 * reuse, with N equal to the page count.
 *
 * NEGATIVE CONTROL: ARM 1, store.mjs (now src/capture/index.mjs) `siteAssets` counts `COUNT(DISTINCT r.primary_sha)` again in place of
 * `COUNT(DISTINCT cl.address_norm)` -> "A3 one page captured twice with changed bytes is NOT reused on its third
 * capture" FAILS by name, with A4, B5 and C1-C7 (12 pass / 10 fail; A0-A2 and B1-B4 hold, as declared). ARM 2,
 * `siteChrome`'s host total counts primary shas again -> D1 and D5 fail (20/2). ARM 3, `reuseDecision` names the
 * undetermined remainder `not_yet_shared_across_documents` -> C5 alone fails (21/1). Each arm alone, restored by cp
 * from a per-arm pristine copy, verified by sha256 and cmp -> 22/22 pass. RUN 2026-09-23 CAP-13 worker.
 */
import "./stdio.mjs";                 /* D-282: a suite's own exit must not discard the suite's own output */
import "./sandbox.mjs"; /* D-186: owns $TMPDIR for this process and removes it on exit */
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { normalizeAddress } from "../src/subresources.mjs";
/** @import { Request as MiniflareRequest } from "miniflare" */

/* ------------------------------------------------------------------ reading what the op answers
 *
 * The op's answers and the store's are this module's own (R2): read member by member, as the plain reads they replace
 * read them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = isMembers(at) ? at[k] : undefined;
  }
  return at;
};
/** `v?.a`: undefined from null or undefined, else `v.a` as `get` reads it. @param {unknown} v @param {string} member
 *  @returns {unknown} */
const maybe = (v, member) => (v === null || v === undefined ? undefined : get(v, member));
/** A list an answer holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `find` or `filter` on; anything else throws a TypeError, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => {
  if (!isList(v)) throw new TypeError(`${what} is not a list`);
  return v;
};

/* The few members of Miniflare this suite uses past the op (the tool's description of `miniflare` leaves the
   namespace's kind unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's
   fetch, whose answer's JSON is read here. */
/** @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{method: string, headers: {[name: string]: string}, body: string}} StubInit */
/** @typedef {{fetch(url: string, init: StubInit | {}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => isMembers(v) && typeof v.get === "function" && typeof v.idFromName === "function";
/** Miniflare, held as the one member asked for a namespace: its answer is read as unknown and guarded above.
 *  @typedef {{getDurableObjectNamespace(binding: string): Promise<unknown>}} Spaces */
/** @param {unknown} v @returns {v is Spaces} */
const isSpaces = (v) => isMembers(v) && typeof v.getDurableObjectNamespace === "function";
/** The Miniflare made, as `Spaces`: one without the member throws a TypeError, as calling it did.
 *  @param {unknown} made @returns {Spaces} */
const spacesOf = (made) => { if (!isSpaces(made)) throw new TypeError("mf.getDurableObjectNamespace is not a function"); return made; };

const SRC = fileURLToPath(new URL("../src/plane/index.mjs", import.meta.url));
/** @param {string} s */
const sha = (s) => createHash("sha256").update(Buffer.from(s)).digest("hex");

let pass = 0, fail = 0;
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${JSON.stringify(got)}`}`);
  ok ? pass++ : fail++;
};

const HOST = "cap13.oaklandca.gov";
const ORIGIN = `https://${HOST}`;
/* What the source serves. Pages are mutable so a re-capture can CHANGE them. */
/** @type {Map<string, string>} */
const PAGES = new Map([]);
const STYLES = new Map([
  ["/one.css", ".one { color: red }"],
  ["/shared.css", ".shared { color: blue }"],
  ["/legacy.css", ".legacy { color: green }"],
]);
/** A style the source serves; one it does not serve throws a TypeError, as reading its length did.
 *  @param {string} path @returns {string} */
const styleOf = (path) => {
  const s = STYLES.get(path);
  if (s === undefined) throw new TypeError("Cannot read properties of undefined (reading 'length')");
  return s;
};
/** @type {string[]} */
const FETCHED = [];
/** @param {string} css @param {string} body */
const page = (css, body) =>
  `<html><head><link rel="stylesheet" href="${css}"></head><body><p>${body}</p></body></html>`;

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: "adm-c13", MEMBER_TOKEN: "mem-c13", PROBE_TOKEN: "prb-c13", VERSION: "test",
              /* D-95: pacing has its own suite. */
              GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  /** @param {MiniflareRequest<{}>} request */
  outboundService(request) {
    const u = new URL(request.url);
    FETCHED.push(u.pathname);
    if (u.hostname !== HOST) return new Response("off-limits", { status: 500 });
    if (PAGES.has(u.pathname)) return new Response(PAGES.get(u.pathname), { headers: { "content-type": "text/html" } });
    if (STYLES.has(u.pathname)) return new Response(STYLES.get(u.pathname), { headers: { "content-type": "text/css" } });
    return new Response("nope", { status: 404 });
  },
});
/* A member's own session (the shared member key is retired, MEMBER_TOKEN_RETIRED): enrolled by the administrator and
   signed in with the member's password; every credential travels in the Authorization header, never the address
   (CREDENTIAL_IN_ADDRESS). */
/** @returns {Promise<{authorization: string}>} */
const signIn = async () => {
  /** @param {string} q @param {unknown} body @param {string} [token] @returns {Promise<unknown>} */
  const post = async (q, body, token) => {
    const j = await (await (token
      ? mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", body: JSON.stringify(body), headers: { authorization: `Bearer ${token}` } })
      : mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", body: JSON.stringify(body), headers: {} }))).json();
    return j && typeof j === "object" && "result" in j ? j.result : j;
  };
  const add = await post("op=memberadd", { memberId: "m1", cover: "cover for m1", role: "member", capabilities: ["contribute"] }, "adm-c13");
  if (!add || !get(add, "invite")) throw new Error(`memberadd: ${JSON.stringify(add)}`);
  const en = await post("op=enroll", { invite: get(add, "invite"), handle: "m1", password: "m1-passphrase-c13" });
  if (!en || !get(en, "ok")) throw new Error(`enroll: ${JSON.stringify(en)}`);
  const lg = await post("op=login", { handle: "m1", password: "m1-passphrase-c13" });
  if (!lg || !get(lg, "token")) throw new Error(`login: ${JSON.stringify(lg)}`);
  return { authorization: `Bearer ${get(lg, "token")}` };
};
const MEMBER = await signIn();
/** @param {string} path @returns {Promise<unknown>} */
const acquire = async (path) =>
  (await mf.dispatchFetch("http://x/api/?op=acquire",
    { method: "POST", headers: { authorization: MEMBER.authorization }, body: JSON.stringify({ locator: ORIGIN + path, authority: "City of Oakland", subresources: true }) })).json();
/** @param {string} p */
const cssCount = (p) => FETCHED.filter((x) => x === p).length;
/** @param {unknown} res @param {string} p */
const partFor = (res, p) => list(get(res, "subresources") || [], "res.subresources").find((r) => new URL(String(get(r, "url"))).pathname === p) || null;
/** @param {unknown} res @param {string} p */
const whyNot = (res, p) => list((get(res, "snapshot") && get(res, "snapshot", "reuse") && get(res, "snapshot", "reuse", "not_reused")) || [], "res.snapshot.reuse.not_reused")
  .filter((n) => new URL(String(get(n, "url"))).pathname === p).map((n) => get(n, "why"));

/** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
const ns = await spacesOf(mf).getDurableObjectNamespace("STORE");
if (!isNamespace(ns)) throw new TypeError("ns.idFromName is not a function");
const stub = ns.get(ns.idFromName("bio"));
/** @param {string} path @param {unknown} [body] */
const store = async (path, body) => (await stub.fetch("http://x" + path, body
  ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {})).json();

console.log("\n--- A: one page captured three times, its bytes changing each time ---");
{
  PAGES.set("/a.html", page("/one.css", "version one"));
  const c1 = await acquire("/a.html");
  PAGES.set("/a.html", page("/one.css", "version two"));
  const c2 = await acquire("/a.html");
  PAGES.set("/a.html", page("/one.css", "version three"));
  const before = cssCount("/one.css");
  const c3 = await acquire("/a.html");
  t("A0 every capture succeeded", [get(c1, "ok"), get(c2, "ok"), get(c3, "ok")], [true, true, true]);
  /* The liar's path closed: a byte-identical re-capture never moved the count. */
  t("A1 the three captures are three DIFFERENT primary shas (the bytes changed)",
    new Set([c1, c2, c3].map((c) => get(c, "document", "capture", "sha256"))).size, 3);
  t("A2 the second capture's stylesheet was fetched, not reused", maybe(partFor(c2, "/one.css"), "fetched_this_capture") !== false, true);
  t("A3 one page captured twice with changed bytes is NOT reused on its third capture",
    maybe(partFor(c3, "/one.css"), "fetched_this_capture") !== false && cssCount("/one.css") === before + 1, true);
  t("A4 and the manifest says why: the asset is not yet shared across documents",
    whyNot(c3, "/one.css"), ["not_yet_shared_across_documents"]);
}

console.log("\n--- B: two pages sharing a stylesheet, then a changed re-capture of one of them ---");
{
  PAGES.set("/b1.html", page("/shared.css", "b one"));
  PAGES.set("/b2.html", page("/shared.css", "b two"));
  PAGES.set("/b3.html", page("/shared.css", "b three"));
  await acquire("/b1.html");
  await acquire("/b2.html");
  const before = cssCount("/shared.css");
  const b3 = await acquire("/b3.html");
  const p3 = partFor(b3, "/shared.css");
  t("B1 two different pages make the stylesheet the SITE's: the third page reuses it",
    [maybe(p3, "fetched_this_capture"), cssCount("/shared.css")], [false, before]);
  t("B2 and the manifest's N is the number of PAGES that referenced it", maybe(p3, "reused_seen_in_documents"), 2);
  t("B3 the detail sentence says the same N", /across 2 documents on this host/.test(String(maybe(p3, "detail") || "")), true);
  /* b1 changes twice. Counting captures, the fourth and fifth captures would
     read 4 and then 5; counting pages, both read 3 (b1, b2, b3). */
  PAGES.set("/b1.html", page("/shared.css", "b one, edited"));
  const b1v2 = await acquire("/b1.html");
  PAGES.set("/b1.html", page("/shared.css", "b one, edited again"));
  const b1v3 = await acquire("/b1.html");
  t("B4 a changed re-capture of a page still reuses the shared stylesheet",
    [maybe(partFor(b1v2, "/shared.css"), "fetched_this_capture"), maybe(partFor(b1v3, "/shared.css"), "fetched_this_capture")], [false, false]);
  t("B5 and N stays the PAGE count however often one page is re-captured with new bytes",
    [maybe(partFor(b1v2, "/shared.css"), "reused_seen_in_documents"), maybe(partFor(b1v3, "/shared.css"), "reused_seen_in_documents")], [3, 3]);
}

console.log("\n--- C: a legacy primary with no page on record is UNDETERMINED, never guessed ---");
{
  const L = ORIGIN + "/legacy.css";
  const LN = normalizeAddress(L);
  /* The pre-D-58 shape: a ref row whose primary has no captured_locators row.
     Seeded through the store because no op can manufacture it. Same bytes as
     the source serves, so nothing here reads as a change. */
  const orphan = "0c13".padEnd(64, "0");
  await store("/recordsiteassets", { host: HOST, primarySha: orphan, at: new Date().toISOString().split(".")[0] + "Z",
    observations: [{ address: L, address_norm: LN, sha256: sha(styleOf("/legacy.css")),
                     content_type: "text/css", bytes: styleOf("/legacy.css").length, kind: "stylesheet" }] });
  let k = get(await store("/siteassets", { host: HOST, addresses: [LN] }), "result", "assets", LN);
  t("C1 a primary with no locator counts as NO page and ONE undetermined capture",
    [get(k, "documents"), get(k, "documents_undetermined")], [0, 1]);

  PAGES.set("/c1.html", page("/legacy.css", "c one"));
  const c1 = await acquire("/c1.html");
  t("C2 one located page plus nothing else: not yet shared", whyNot(c1, "/legacy.css"), ["not_yet_shared_across_documents"]);
  k = get(await store("/siteassets", { host: HOST, addresses: [LN] }), "result", "assets", LN);
  t("C3 the located page counts, the orphan stays undetermined", [get(k, "documents"), get(k, "documents_undetermined")], [1, 1]);

  PAGES.set("/c2.html", page("/legacy.css", "c two"));
  const before = cssCount("/legacy.css");
  const c2 = await acquire("/c2.html");
  t("C4 one page and one undetermined capture do NOT meet the two-document floor: fetched",
    [maybe(partFor(c2, "/legacy.css"), "fetched_this_capture") !== false, cssCount("/legacy.css")], [true, before + 1]);
  t("C5 and the refusal NAMES the undetermined remainder rather than calling it unshared",
    whyNot(c2, "/legacy.css"), ["shared_across_documents_undetermined"]);

  PAGES.set("/c3.html", page("/legacy.css", "c three"));
  const c3 = await acquire("/c3.html");
  const p = partFor(c3, "/legacy.css");
  t("C6 two DETERMINED pages meet the floor, and N counts only them",
    [maybe(p, "fetched_this_capture"), maybe(p, "reused_seen_in_documents")], [false, 2]);
  t("C7 the detail sentence states the undetermined capture instead of folding it in",
    /across 2 documents on this host/.test(String(maybe(p, "detail") || "")) && /1 earlier capture whose page the record does not name/.test(String(maybe(p, "detail") || "")), true);
}

console.log("\n--- D: chrome by recurrence counts pages too (store route: no op exposes it) ---");
{
  const cr = get(await store("/sitechrome?host=" + HOST), "result");
  /* Pages on record for this host: a, b1, b2, b3, c1, c2, c3 = 7, over 11
     primary captures (a x3, b1 x3, b2, b3, c1, c2, c3) and one orphan. */
  t("D1 the host's document count is its PAGES, not its captures", get(cr, "documents"), 7);
  t("D2 and the capture with no page on record is reported apart", get(cr, "documents_undetermined"), 1);
  const one = list(get(cr, "assets"), "cr.assets").find((a) => get(a, "address_norm") === normalizeAddress(ORIGIN + "/one.css"));
  t("D3 one page's own stylesheet, captured three times, is ONE document", maybe(one, "documents"), 1);
  t("D4 and is not the site's chrome", maybe(one, "chrome"), false);
  const shared = list(get(cr, "assets"), "cr.assets").find((a) => get(a, "address_norm") === normalizeAddress(ORIGIN + "/shared.css"));
  t("D5 the shared stylesheet is in three of seven pages", [maybe(shared, "documents"), maybe(shared, "share")], [3, 3 / 7]);
}

await mf.dispose();
console.log(`\n${pass} pass, ${fail} fail`);
if (pass === 0) { console.log("no assertion ran: the suite did not reach its body"); process.exit(1); }
process.exit(fail ? 1 : 0);
