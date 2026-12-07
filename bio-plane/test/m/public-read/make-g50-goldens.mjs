/* public-read — G50's R-OLD goldens (fix round 6; `build/plan/fix-round-6-T51.md`, G50 (4)). A ONE-OFF script, not a test and
   never run by the suite: it was run once, at the G50 base `124e62bfa8` (the tranche tip before any G50 job merged), by the code
   as it then stood, and it wrote `g50-old-goldens.json` beside it. The JSON is the record; the new code is compared against it
   by `g50-copies.test.mjs` and is never used to make it.

     node --import ./bio-plane/test/platform-sqlite.mjs bio-plane/test/m/public-read/make-g50-goldens.mjs

   Three `/3` case files, each built by the Worker's assembly over the plane's fixtures, from the member's rows:
     one  the one-capture case of `obscured.test.mjs` (a photo carried as its copy beside an included document);
     g1   a `ref` with a copy beside an included document (one `ref`, two rows);
     g2   a `ref` with an included and an excluded row (one `ref`, two rows).
   For each: the stored manifest, every part's bytes, the complete edition, and the files a court order sealing the included
   document's path withholds (today's prefix rule: `publishedcase` marks them `withheld`). */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { world, stubOf, bucket, V, NOW, okOf, resultOf } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { caseFilePath } from "../../../src/case-grammar/index.mjs";
/** @import { Bucket, MaterialRow, Query } from "./fixture.mjs" */
/** @import { SceneManifest, ScenePart } from "./g50-scenes.mjs" */

/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
bindPublishedPlane({
  json, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
  doAnswer: /** @param {Promise<Response> | Response} res */ async (res) => {
                             /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
                             return okOf(out) === true ? { answered: true, result: resultOf(out) } : { answered: false }; },
  /** @param {string} op */
  storeSilent: (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  /** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */
  requiredArgument: (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
});
/** @param w the world @param {{PUBLISHED: Bucket}} env @param {string} op @param {Query} q */
const call = async (w, env, op, q) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publishedRoutes({ op, url, env, stub: stubOf(w) });
};
/** @param {Response} r */
const bytesOf = async (r) => new Uint8Array(await r.arrayBuffer());
/** @param {Uint8Array} b */
const dec = (b) => new TextDecoder().decode(b);
/** @param {string} s */
const enc = (s) => new TextEncoder().encode(s);
/** @param {Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");

const CASE = "CASE-2026-0001", F = "INQ-2026-0001";
const PHOTO = "INFO-2026-0020-photo", DOC = "INFO-2026-0001-minutes";
const LABEL = "Faces and plates obscured for publication; the team holds the original";
const COPY = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...enc("the photo, its marked areas covered"), 0xff, 0xd9]);
const COPY_SHA = hex(COPY);
const SECOND = enc("a second capture of the same source, held whole");
const SECOND_SHA = hex(SECOND);
const OTHER_SHA = hex(enc("a capture the team lists and does not include"));

/** @param {string} ref @param {string} s @param {{included?: boolean, rests_under?: string, obscured?: {copy: string, label: string}}} [extra]
 *  @returns {MaterialRow} */
const docRow = (ref, s, extra = {}) => ({ ref, kind: "document", sha: s, text_sha: null, origin: null, archived_copy: null,
                                          included: true, rests_under: "load_bearing", ...extra });
/** @param {string} ref @param {string} original @param {string} [copy] */
const copyRow = (ref, original, copy = COPY_SHA) => docRow(ref, original, { included: false, obscured: { copy, label: LABEL } });
/** @param w the world @param {string} id */
const capOf = (w, id) => w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, id).capture_sha;

/** @param w the world @param {{PUBLISHED: Bucket}} env @param {string} ref @param {Uint8Array} [bytes] */
function registerCopy(w, env, ref, bytes = COPY) {
  const s = hex(bytes);
  w.st.sql.exec(`INSERT INTO published_shas (sha256,bundle_id,path,kind,bytes,published) VALUES (?,?,?,?,?,?)
                 ON CONFLICT(sha256,bundle_id,path) DO NOTHING`, s, ref, `materials/${s}`, "obscured", bytes.length, NOW);
  env.PUBLISHED.m.set(`bio/published/${s}`, bytes);
}

/** @param {string} name @param {(caps: {original: string, docSha: string}) => MaterialRow[]} materials
 *  @param {{extraBytes?: Uint8Array[], copies?: string[]}} [opts] */
async function build(name, materials, { extraBytes = [], copies = [] } = {}) {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC); w.doc(PHOTO);
  const original = capOf(w, PHOTO), docSha = capOf(w, DOC);
  const rows = materials({ original, docSha });
  if (w.p.caseCarriage && typeof w.p.caseCarriage.marksLapsed === "function") w.p.caseCarriage.marksLapsed = () => [];
  w.member("olive");
  const proj = w.project("Parks", "olive");
  w.inquiry(F, { legs: [...new Set(rows.map((m) => m.ref))].map((t) => ({ target: t })) });
  const pin = w.head(F);
  w.prepare(CASE, 1, { format: "bio-case-document/7", project: proj, roles: [{ target: F, version_sha: pin }], materials: rows });
  const signed = w.signCase(CASE, 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  assert.equal(signed.ok, true, JSON.stringify(signed).slice(0, 400));
  assert.equal(w.signFinding(F).ok, true);
  env.PUBLISHED.m.set(`bio/published/${pin}`, enc(w.text(F)));
  for (const b of extraBytes) env.PUBLISHED.m.set(`bio/published/${hex(b)}`, b);
  for (const ref of copies) registerCopy(w, env, ref);
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio",
                                            cs: w.p.caseEditionState(CASE, 1, "parks-group"), via: "test" });
  const outSha = "manifest_sha" in out ? out.manifest_sha : undefined;
  assert.equal(typeof outSha, "string", `${name}: ${JSON.stringify(out).slice(0, 400)}`);
  /* checked just above; a hash that is no string fails there first */
  if (typeof outSha !== "string") throw new TypeError(`${name}: the case file has no manifest hash`);
  /* this module's own case file manifest, decoded from the bytes it serves (R2) */
  const manifest = /** @type {SceneManifest} */ (JSON.parse(dec(await bytesOf(await call(w, env, "publishedbytes", { sha256: outSha })))));
  /** @type {ScenePart[]} */
  const parts = [];
  for (const p of manifest.parts) {
    const zip = await bytesOf(await call(w, env, "publishedbytes", { sha256: outSha, format: "zip", part: p.index }));
    parts.push({ index: p.index, sha256: hex(zip), bytes_b64: Buffer.from(zip).toString("base64") });
  }
  const ce = manifest.files.find((f) => f.kind === "complete_edition");
  /* reading the hash of no file is a TypeError */
  if (!ce) throw new TypeError("the manifest lists no complete_edition file");
  const complete_edition = dec(await bytesOf(await call(w, env, "publishedbytes", { sha256: ce.sha256 })));
  /* a court order sealing the included document's path: the files `publishedcase` then marks withheld */
  const sealed = [...new Set(rows.filter((m) => m.included === true && m.obscured == null).map((m) => caseFilePath("document", m.ref)))];
  w.stamps.stamp({ case: CASE, editions: [1], entry: { seq: 7 }, effect: "seal", parts: sealed });
  const withheld = w.read("publishedcase", { id: CASE }).files.filter((f) => f.withheld).map((f) => f.path).sort();
  return { rows: rows.map((m) => ({ ref: m.ref, sha: m.sha, included: m.included, obscured: m.obscured ?? null })),
           manifest_sha: outSha, manifest, parts, complete_edition, order_on: sealed, withheld };
}

const golden = {
  note: "recorded at the G50 base 124e62bfa8 by make-g50-goldens.mjs, by the code as it then stood; never regenerate from new code",
  one_capture: await build("one", ({ original, docSha }) => [docRow(DOC, docSha), copyRow(PHOTO, original)], { copies: [PHOTO] }),
  g1: await build("g1", ({ original, docSha }) => [docRow(DOC, docSha), copyRow(PHOTO, original), docRow(PHOTO, SECOND_SHA)],
                  { extraBytes: [SECOND], copies: [PHOTO] }),
  g2: await build("g2", ({ docSha }) => [docRow(DOC, docSha), docRow(DOC, OTHER_SHA, { included: false, rests_under: "supporting" })]),
};
void V;
writeFileSync(fileURLToPath(new URL("./g50-old-goldens.json", import.meta.url)), JSON.stringify(golden, null, 1) + "\n");
/* each scene (the note is text, and carries no manifest) */
console.log("g50-old-goldens.json written:", Object.entries(golden).flatMap(([k, v]) => (typeof v === "object" && v.manifest
  ? [`${k} ${v.manifest.format} ${v.manifest.files.length} files, withheld ${v.withheld.length}`] : [])).join("; "));
