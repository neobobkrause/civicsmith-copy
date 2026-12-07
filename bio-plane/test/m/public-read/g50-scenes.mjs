/* public-read — G50's three scenes (fix round 6), built the way `make-g50-goldens.mjs` built them at the G50 base, so the
   tests can build them again with the code as it now stands and compare with `g50-old-goldens.json`: the one-capture case of
   `obscured.test.mjs`, g1 (a `ref` with a copy beside an included document) and g2 (a `ref` with an included and an excluded
   row). `buildScene(name)` answers the world, the manifest and its parts, the complete edition, and the files a court order
   sealing the included document's path withholds. Not a test. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { world, stubOf, bucket, NOW, okOf, resultOf } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { caseFilePath } from "../../../src/case-grammar/index.mjs";
import { readContainer, readPart } from "../../../src/ooxml.mjs";
/** @import { Bucket, MaterialRow, Query } from "./fixture.mjs" */

/**
 * One part of a scene's case file: its index, its SHA-256 and its bytes in base64.
 * @typedef {{index: number, sha256: string, bytes_b64: string}} ScenePart
 */
/**
 * A case file manifest as this module serves it (`publishedbytes` of its hash), read for what a scene reads of it.
 * @typedef {{format: string, parts: {index: number}[], files: {path: string, kind: string, sha256: string}[]}} SceneManifest
 */
/** A scene's case file as it was stored at the G50 base (its golden): its manifest, the manifest's hash and its parts.
 *  @typedef {{manifest: unknown, manifest_sha: string, parts: ScenePart[]}} StoredScene */
/**
 * How a scene is built: extra bytes put in the bucket, the refs registered with the obscured copy, the project id drawn,
 * and the stored case file to serve instead of assembling one.
 * @typedef {Object} SceneOpts
 * @property {Uint8Array[]} [extraBytes]
 * @property {string[]} [copies]
 * @property {number | null} [projectDraw]
 * @property {StoredScene | null} [stored]
 */
/** The scene's names. @typedef {"one_capture" | "g1" | "g2"} SceneName */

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

/* The one thing the fixture draws at random is the project's four-digit id; the goldens recorded the id each scene drew
   (`projectDraw`), so the case document, and every hash under it, is built again byte for byte. */
/** @template T @param {number} draw @param {() => T} run @returns {T} */
function withDraw(draw, run) {
  const real = Object.getOwnPropertyDescriptor(globalThis.crypto, "getRandomValues");
  /** @param {unknown} a */
  const fake = (a) => { if (a instanceof Uint16Array && a.length === 1) { a[0] = draw; return a; } return globalThis.crypto.constructor.prototype.getRandomValues.call(globalThis.crypto, a); };
  Object.defineProperty(globalThis.crypto, "getRandomValues", { value: fake, configurable: true, writable: true });
  try { return run(); } finally { if (real) Object.defineProperty(globalThis.crypto, "getRandomValues", real); else delete globalThis.crypto.getRandomValues; }
}

/** A scene: `name` names it in a failure; `materials` gives its rows from the captures of the photo and the document.
 *  @param {string} name @param {(caps: {original: string, docSha: string}) => MaterialRow[]} materials @param {SceneOpts} [opts] */
export async function build(name, materials, { extraBytes = [], copies = [], projectDraw = null, stored = null } = {}) {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC); w.doc(PHOTO);
  const original = capOf(w, PHOTO), docSha = capOf(w, DOC);
  const rows = materials({ original, docSha });
  if (w.p.caseCarriage && typeof w.p.caseCarriage.marksLapsed === "function") w.p.caseCarriage.marksLapsed = () => [];
  w.member("olive");
  const proj = projectDraw == null ? w.project("Parks", "olive") : withDraw(projectDraw, () => w.project("Parks", "olive"));
  w.inquiry(F, { legs: [...new Set(rows.map((m) => m.ref))].map((t) => ({ target: t })) });
  const pin = w.head(F);
  w.prepare(CASE, 1, { format: "bio-case-document/7", project: proj, roles: [{ target: F, version_sha: pin }], materials: rows });
  const signed = w.signCase(CASE, 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  assert.equal(signed.ok, true, JSON.stringify(signed).slice(0, 400));
  assert.equal(w.signFinding(F).ok, true);
  env.PUBLISHED.m.set(`bio/published/${pin}`, enc(w.text(F)));
  for (const b of extraBytes) env.PUBLISHED.m.set(`bio/published/${hex(b)}`, b);
  for (const ref of copies) registerCopy(w, env, ref);
  let out;
  if (stored) {
    /* the case file as it was stored at the G50 base: its files in the published bucket, its manifest recorded as it was */
    const mb = enc(JSON.stringify(stored.manifest, null, 1));
    assert.equal(hex(mb), stored.manifest_sha);
    for (const p of stored.parts) {
      const zip = Buffer.from(p.bytes_b64, "base64"), zc = readContainer(zip);
      /* a refusal holds no entries, and a refused part no bytes: each a TypeError where it was read */
      if (!zc.ok) throw new TypeError(`the stored part ${p.index} is no container: ${zc.why}`);
      for (const e of zc.entries) if (e.name !== "manifest.json") {
        const part = await readPart(zip, zc, e.name);
        if (!part.ok) throw new TypeError(`the stored part ${p.index} holds no bytes for ${e.name}`);
        const b = part.bytes; env.PUBLISHED.m.set(`bio/published/${hex(b)}`, b);
      }
    }
    env.PUBLISHED.m.set(`bio/published/${stored.manifest_sha}`, mb);
    const r = w.p.recordCaseManifest({ caseId: CASE, edition: 1, manifest: stored.manifest, manifestSha: stored.manifest_sha, bytes: mb.length });
    assert.equal(r.ok, true, JSON.stringify(r));
    out = { manifest_sha: stored.manifest_sha };
  } else {
    out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio",
                                        cs: w.p.caseEditionState(CASE, 1, "parks-group"), via: "test" });
  }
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
  return { w, env, rows: rows.map((m) => ({ ref: m.ref, sha: m.sha, included: m.included, obscured: m.obscured ?? null })),
           manifest_sha: outSha, manifest, parts, complete_edition, order_on: sealed, withheld };
}


/** Each scene by its name, built with `o` over its own options. */
export const SCENES = {
  /** @param {SceneOpts} o */
  one_capture: (o) => build("one", ({ original, docSha }) => [docRow(DOC, docSha), copyRow(PHOTO, original)], { copies: [PHOTO], projectDraw: 9558, ...o }),
  /** @param {SceneOpts} o */
  g1: (o) => build("g1", ({ original, docSha }) => [docRow(DOC, docSha), copyRow(PHOTO, original), docRow(PHOTO, SECOND_SHA)],
                   { extraBytes: [SECOND], copies: [PHOTO], projectDraw: 5091, ...o }),
  /** @param {SceneOpts} o */
  g2: (o) => build("g2", ({ docSha }) => [docRow(DOC, docSha), docRow(DOC, OTHER_SHA, { included: false, rests_under: "supporting" })], { projectDraw: 5673, ...o }),
};
/** The scene built again with the code as it now stands; with `stored` (the golden of the same scene), instead its case
 *  file as stored at the G50 base is recorded and served. @param {SceneName} name @param {StoredScene | null} [stored] */
export const buildScene = (name, stored = null) => SCENES[name]({ stored });
