/* How `roster-documents.json` was made (R9): each document fetched from its public URL, its bytes put into
 * the REAL plane (`bio-plane/src/plane/index.mjs`) with the COMMITTED pdf-worker bundle bound as
 * `PDF_WORKER`, both under one miniflare, and read back with `op=pdfstructure` — the plane's own tier 1, and
 * tier 2 through the member where tier 1 got essentially nothing (the recipe of
 * `bio-plane/test/system/pdf-worker-binding.test.mjs`). The `text` kept is the plane's I2 answer whole
 * (`document`, `pages`); nothing here classifies a document. No OCR member is bound: a page the plane
 * cannot read from text is kept as the plane answered it (empty), never transcribed here.
 *
 * usage (from bio-plane/, where miniflare is installed):
 *   node ../roster-reader/test/fixtures/capture.mjs <manifest.json> <pdf-dir> <out.json>
 *   manifest: [{ key, source, fetched, what }]; `<pdf-dir>/<key>` holds the bytes fetched from `source`. */
import { createRequire } from "node:module";
const { Miniflare } = createRequire(new URL("../../../bio-plane/package.json", import.meta.url))("miniflare");
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

/** A value read by member: the manifest's entries and the plane's own answers. @typedef {{readonly [k: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null;
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A member of a value read as unknown: a `TypeError` where the value is null or undefined, as reading a member of it
 *  would throw; undefined where it is no object. @param {unknown} v @param {string} k @returns {unknown} */
const get = (v, k) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${k}')`);
  return isMembers(v) ? v[k] : undefined;
};
/** A value the script cannot go on without; absent, a `TypeError`, as the file call it is handed to would throw.
 *  @param {string | undefined} v @param {string} what @returns {string} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`${what} is missing`); return v; };
/** The manifest's entries, iterated as `for…of` would: anything not iterable throws a `TypeError`.
 *  @param {unknown} v @returns {readonly unknown[]} */
const entries = (v) => { if (v === null || v === undefined || !isList(v)) throw new TypeError("the manifest is not iterable"); return v; };
/** The answer's pages, mapped as `(pages || []).map` would: none where the answer has none; anything else that is no list
 *  throws a `TypeError`, as calling `map` on it would. @param {unknown} pages @returns {readonly unknown[]} */
const pagesOf = (pages) => { if (!pages) return []; if (!isList(pages)) throw new TypeError("pageList.map is not a function"); return pages; };

const [manPath, pdfDir, outPath] = process.argv.slice(2);
/** @type {unknown} the manifest, this script's own input */
const man = JSON.parse(readFileSync(must(manPath, "the manifest's path"), "utf8"));
const PLANE = fileURLToPath(new URL("../../../bio-plane/src/plane/index.mjs", import.meta.url));
const BUNDLE = fileURLToPath(new URL("../../../pdf-worker/dist/pdf-worker.bundled.mjs", import.meta.url));
const MEM = "mem-roster-capture";
const mf = new Miniflare({ workers: [{
  name: "plane", modules: true, modulesRoot: "/", scriptPath: PLANE, script: readFileSync(PLANE, "utf8"),
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { VERSION: "roster-capture", ADMIN_TOKEN: "adm-roster-capture", MEMBER_TOKEN: MEM, PROBE_TOKEN: "prb-roster-capture" },
  serviceBindings: { PDF_WORKER: "pdf-worker" },
}, {
  name: "pdf-worker", modules: true, modulesRoot: "/", scriptPath: BUNDLE, script: readFileSync(BUNDLE, "utf8"),
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"], r2Buckets: ["CAPTURES"], bindings: { VERSION: "roster-capture" },
}] });
/** @type {{[id: string]: {chars: number} & {readonly [k: string]: unknown}}} the documents written, by the manifest's id */
const documents = {};
try {
  for (const m of entries(man)) {
    const bytes = readFileSync(`${pdfDir}/${get(m, "key")}`);
    const sha = createHash("sha256").update(bytes).digest("hex");
    /** @type {unknown} the plane's own answer */
    const put = await (await mf.dispatchFetch(`http://x/api/capture?token=${MEM}&sha256=${sha}`, { method: "PUT", body: bytes })).json();
    if (!get(put, "ok")) throw new Error(`capture refused ${get(m, "key")}: ${JSON.stringify(put).slice(0, 200)}`);
    /** @type {unknown} the plane's own answer */
    const st = await (await mf.dispatchFetch(`http://x/api/pdfstructure?token=${MEM}&sha256=${sha}`)).json();
    const text = get(st, "text") || {};
    const pages = get(text, "pages");
    const pageList = pagesOf(pages);
    const doc = { source: get(m, "source"), sha256: sha, bytes: bytes.length, fetched: get(m, "fetched"), what: get(m, "what"),
      tier: get(st, "tier") ?? null, pages: pages && isList(pages) ? pages.length : null,
      chars: String(get(text, "document") || "").length,
      text: { document: String(get(text, "document") || ""), pages: pageList.map((p) => ({ page: get(p, "page"), text: get(p, "text"), source: get(p, "source") })) } };
    documents[String(get(m, "id"))] = doc;
    console.log(get(m, "id"), get(st, "tier"), doc.chars);
  }
} finally { await mf.dispose(); }
writeFileSync(must(outPath, "the output's path"), JSON.stringify({ note: "", documents }, null, 1) + "\n");
