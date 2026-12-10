/* public-read — a photo carried as its copy (R3, R23; T37; N757; DEC-180 (4); K2206), and from T39 a member document
   carried as its cleaned copy (N806; K2333; at the end of this file). A `/7` case edition's `materials:` row
   states `obscured: {copy, label}` (`case-grammar` R12): the photo travels as a copy with its marked areas covered, the row
   `included: false`, its `sha` the original's. The commit registers the copy under the row's ref as kind `obscured`
   (`publication` R57 through `case-carriage` R1) and `ratification` R39 copies its bytes to the published bucket; this file
   stands in for both, as K2206 asks ("your tests seed the bucket"): the registration row is written as R57 writes it and
   the bytes are put where R39 puts them. The case file is then built by the Worker's assembly and read back as a stranger
   reads it. Each claim has its negative control. */
import { test } from "node:test";
import { word as tableWord } from "../../../src/setup-words/index.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { world, stubOf, bucket, V, NOW, sha } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { ARCHIVE_HOLDS_ORIGINAL, ORIGINAL_NOT_CARRIED } from "../../../src/public-read/casefile.mjs";
import { serialiseContainer } from "../../../src/container.mjs";
import { buildCaseFile } from "../../../src/public-read/casefile.mjs";
import { readContainer, readPart, crc32 } from "../../../src/ooxml.mjs";
import { CASE_FILE_FORMAT, caseFileManifestCheck, caseFilePath, materialsOf } from "../../../src/case-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
/** @import { Bucket } from "./fixture.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** An answer's object, read member by member. @typedef {{readonly [key: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** `v`'s members, as reading one of `v` reads them: a TypeError on null or undefined, none on any other value.
 *  @param {unknown} v @returns {Fields} */
const rec = (v) => {
  if (v === null || v === undefined) throw new TypeError(`cannot read a member of ${v}`);
  return isFields(v) ? v : {};
};
/** `v` as a list; as calling a list's method on anything else, a TypeError. @param {unknown} v @returns {readonly unknown[]} */
const list = (v) => {
  if (!isList(v)) throw new TypeError("not a list");
  return v;
};
/** `v` as text; as calling a string's method on anything else, a TypeError. @param {unknown} v @returns {string} */
const str = (v) => {
  if (typeof v !== "string") throw new TypeError(`not a string: ${typeof v}`);
  return v;
};
/** `v` itself; as calling or reading nothing, a TypeError where it is undefined. @template T @param {T | undefined} v @returns {T} */
const found = (v) => {
  if (v === undefined) throw new TypeError("nothing there");
  return v;
};
/** What spreading `v` into an object copies: an object's own members, a string's characters by index, nothing of any
 *  other value. @param {unknown} v @returns {object} */
const spreadOf = (v) => (typeof v === "string" ? { ...v.split("") } : v && typeof v === "object" ? v : {});
/** A path as an assertion's message: the path, a string in every manifest (no other value is a message).
 *  @param {unknown} v @returns {string | undefined} */
const messageOf = (v) => (typeof v === "string" ? v : undefined);
/** A manifest's files, each read member by member. @param {unknown} m */
const filesOf = (m) => list(rec(m).files).map(rec);
/**
 * What `publish` answers: the assembly's answer (not assembled, the build's) and the manifest; assembled, the part's
 * reader, its names and the signed rows; not assembled, the assembly's statement.
 * @typedef {{out: Fields, m: unknown, stated?: Fields, read?: (name: unknown) => Promise<Uint8Array | undefined>,
 *   names?: readonly unknown[], rows?: unknown}} Published
 */

/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
bindPublishedPlane({
  json, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent", PUBLISHED_STORE: "bio",
  doAnswer: async (res) => {
    /** @type {unknown} */
    let out = null; try { out = await (await res).json(); } catch { out = null; }
    return out && typeof out === "object" && "ok" in out && out.ok === true ? { answered: true, result: "result" in out ? out.result : undefined } : { answered: false }; },
  storeSilent: (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  requiredArgument: (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error }),
});
/** @param {World} w @param {{PUBLISHED?: Bucket}} env @param {string} op @param {{[name: string]: unknown}} q */
const call = async (w, env, op, q) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publishedRoutes({ op, url, env, stub: stubOf(w) });
};
/** @param {Response} r */
const bytesOf = async (r) => new Uint8Array(await r.arrayBuffer());
/** @param {Uint8Array} b */
const dec = (b) => new TextDecoder().decode(b);
/** @param {Uint8Array} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");

const CASE = "CASE-2026-0001", F = "INQ-2026-0001";
const PHOTO = "INFO-2026-0020-photo", DOC = "INFO-2026-0001-minutes";
const LABEL = "Faces and plates obscured for publication; the team holds the original";
/* The copy's bytes: what `image-cover` derived (any bytes do here; public-read never reads inside them). */
const COPY = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new TextEncoder().encode("the photo, its marked areas covered"), 0xff, 0xd9]);
const COPY_SHA = hex(COPY);

/** @param {string} ref @param {unknown} s @param {object} [extra] */
const docRow = (ref, s, extra = {}) => ({ ref, kind: "document", sha: s, text_sha: null, origin: null, archived_copy: null,
                                          included: true, rests_under: "load_bearing", ...extra });
/** @param {string} ref @param {unknown} original @param {string} [copy] @param {string} [label] */
const copyRow = (ref, original, copy = COPY_SHA, label = LABEL) =>
  docRow(ref, original, { included: false, obscured: { copy, label } });
/** @param {World} w @param {string} id */
const capOf = (w, id) => w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, id).capture_sha;

/* `publication` R57's registration of an obscured copy (`case-carriage` R1's `files` row: `materials/<sha>`, kind
   `obscured`, under the row's ref), and `ratification` R39's copy of its bytes to the published bucket. */
/** @param {World} w @param {{PUBLISHED: Bucket}} env @param {string} ref @param {Uint8Array} [bytes] */
function registerCopy(w, env, ref, bytes = COPY) {
  const s = hex(bytes);
  w.st.sql.exec(`INSERT INTO published_shas (sha256,bundle_id,path,kind,bytes,published) VALUES (?,?,?,?,?,?)
                 ON CONFLICT(sha256,bundle_id,path) DO NOTHING`, s, ref, `materials/${s}`, "obscured", bytes.length, NOW);
  env.PUBLISHED.m.set(`bio/published/${s}`, bytes);
}

/* The case edition over F, resting on `materials`, signed and published, F's bytes in the bucket; `before` runs after the
   commit and before the assembly (where R57's registration and R39's copy land). A commit refusal from `case-carriage`'s
   lapsed marks (`publication` R57, T37) is not this module's: the world's photos carry no marks, so it is answered none. */
/** @param {World} w @param {{PUBLISHED: Bucket}} env @param {{readonly ref: string}[]} materials
 *  @param {{edition?: number, before?: () => void, assemble?: boolean}} [how] @returns {Promise<Published>} */
async function publish(w, env, materials, { edition = 1, before = () => {}, assemble = true } = {}) {
  if (w.p.caseCarriage && typeof w.p.caseCarriage.marksLapsed === "function") w.p.caseCarriage.marksLapsed = () => [];
  if (edition === 1) w.member("olive");
  const proj = edition === 1 ? w.project("Parks", "olive") : w.p.caseEditionState(CASE, 1).project;
  if (edition === 1) w.inquiry(F, { legs: materials.map((m) => ({ target: m.ref })) });
  const pin = w.head(F);
  w.prepare(CASE, edition, { format: "bio-case-document/7", project: proj, roles: [{ target: F, version_sha: pin }], materials });
  const signed = w.signCase(CASE, edition, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  assert.equal(signed.ok, true, JSON.stringify(signed).slice(0, 400));
  if (edition === 1) assert.equal(w.signFinding(F).ok, true);
  env.PUBLISHED.m.set(`bio/published/${pin}`, new TextEncoder().encode(w.text(F)));
  before();
  if (!assemble) {
    /* G54: no case file is recorded while a material is missing, so what the build names unheld is read from the build itself */
    const facts = await w.read("casefilefacts", { caseId: CASE, edition });
    const read = /** @param {string} x */ async (x) => { const o = await env.PUBLISHED.get(`bio/published/${x}`); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
    const built = rec(await buildCaseFile({ facts, group: "parks-group", read }));
    const stated = rec(await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio", cs: w.p.caseEditionState(CASE, edition, "parks-group"), via: "test" }));
    return { out: built, m: built.manifest, stated };
  }
  const out = rec(await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio",
                                            cs: w.p.caseEditionState(CASE, edition, "parks-group"), via: "test" }));
  assert.equal(typeof out.manifest_sha, "string", JSON.stringify(out).slice(0, 400));
  /** @type {unknown} */
  const m = JSON.parse(dec(await bytesOf(await call(w, env, "publishedbytes", { sha256: out.manifest_sha }))));
  const zip = await bytesOf(await call(w, env, "publishedbytes", { sha256: out.manifest_sha, format: "zip", part: 1 }));
  const zc = readContainer(zip);
  assert.equal(zc.ok, true);
  /** @param {unknown} name */
  const read = async (name) => {
    const r = await readPart(zip, zc, name);
    return "bytes" in r ? r.bytes : undefined;
  };
  const fm = parseFrontmatter(w.row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, CASE, edition).text).data;
  const names = zc.entries.map((e) => e.name);
  const block = materialsOf(fm);
  /* as reading a member of nothing, a TypeError where case-grammar read no materials block */
  if (!block) throw new TypeError("case-grammar read no materials block");
  return { out, m, read, names, rows: block.materials };
}
function scene() {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC);
  w.doc(PHOTO);
  return { w, env, original: capOf(w, PHOTO), docSha: capOf(w, DOC) };
}
/** @param {unknown} m @param {string} ref */
const under = (m, ref) => filesOf(m).filter((f) => str(f.path).startsWith(`materials/${ref}/`));

test("R23 a row carried as its copy carries the copy as one file of kind obscured under the row's ref, at the SHA-256 obscured.copy names, read by that hash from the published projection, and never the original's bytes, its extracted text, or an archive or container record of it; the case file states bio-case-file/3", async () => {
  const { w, env, original, docSha } = scene();
  const { out, m, read, names, rows } = await publish(w, env, [docRow(DOC, docSha), copyRow(PHOTO, original)],
                                                      { before: () => registerCopy(w, env, PHOTO) });
  assert.equal(CASE_FILE_FORMAT, "bio-case-file/3");
  assert.equal(rec(m).format, "bio-case-file/3", "the case file states bio-case-file/3");
  assert.deepEqual(caseFileManifestCheck(m, { materials: rows }), [], "case-grammar R13's one check finds no departure");
  const path = caseFilePath("obscured", PHOTO);
  assert.equal(typeof path, "string");
  assert.deepEqual(under(m, PHOTO).map((f) => [f.path, f.kind, f.sha256, f.bytes]), [[path, "obscured", COPY_SHA, COPY.length]],
                   "the copy, one file of kind obscured, and nothing else under the row's ref");
  assert.deepEqual(Buffer.from(found(await found(read)(path))), Buffer.from(COPY), "the copy's bytes, whole, from the published bucket");
  assert.ok(found(names).includes(path));
  /* never the original: no file at its digest anywhere, no document, extracted text, archive or container under its ref */
  assert.equal(filesOf(m).some((f) => f.sha256 === original), false, "no file of the case file is the original");
  for (const kind of ["document", "extracted_text", "archive", "container"])
    assert.equal(filesOf(m).some((f) => f.kind === kind && str(f.path).startsWith(`materials/${PHOTO}/`)), false, kind);
  for (const f of filesOf(m)) assert.notEqual(hex(Buffer.from(found(await found(read)(f.path)))), original, messageOf(f.path));
  assert.equal(list(out.unheld).some((u) => rec(u).ref === PHOTO), false, "the copy is held");
  /* negative control: the included material beside it is carried whole */
  assert.deepEqual(under(m, DOC).map((f) => f.kind), ["document"]);
});

test("R23 a copy whose bytes do not hash to obscured.copy, or that the commit did not register, is not carried and is named in unheld; the original is never carried in its place", async () => {
  const s1 = scene();
  const wrong = await publish(s1.w, s1.env, [copyRow(PHOTO, s1.original)], { assemble: false, before: () => {
    registerCopy(s1.w, s1.env, PHOTO);
    s1.env.PUBLISHED.m.set(`bio/published/${COPY_SHA}`, new TextEncoder().encode("not the copy"));
  } });
  assert.deepEqual(under(wrong.m, PHOTO), [], "the wrong bytes are never carried under the copy's name");
  assert.deepEqual(list(wrong.out.unheld).filter((u) => rec(u).ref === PHOTO), [{ ref: PHOTO, sha: COPY_SHA, what: "obscured" }]);
  assert.equal(filesOf(wrong.m).some((f) => f.sha256 === s1.original), false);
  assert.deepEqual([rec(wrong.stated).code, rec(wrong.stated).step], ["MATERIAL_MISSING", "materials"], "G54: and no case file is recorded while the copy is missing");
  /* bytes in the bucket at the copy's digest, but no registration under the row's ref: the projection does not carry it */
  const s2 = scene();
  const unregistered = await publish(s2.w, s2.env, [copyRow(PHOTO, s2.original)], { assemble: false, before: () => {
    s2.env.PUBLISHED.m.set(`bio/published/${COPY_SHA}`, COPY);
  } });
  assert.deepEqual(under(unregistered.m, PHOTO), []);
  assert.deepEqual(list(unregistered.out.unheld).filter((u) => rec(u).ref === PHOTO), [{ ref: PHOTO, sha: COPY_SHA, what: "obscured" }]);
  /* negative control: registered, right bytes, carried */
  const s3 = scene();
  const right = await publish(s3.w, s3.env, [copyRow(PHOTO, s3.original)], { before: () => registerCopy(s3.w, s3.env, PHOTO) });
  assert.deepEqual(under(right.m, PHOTO).map((f) => f.kind), ["obscured"]);
});

test("R23 an included row at the original's digest carries nothing of those bytes: the original never travels under another ref, and no route serves it (T38)", async () => {
  const { w, env, original } = scene();
  const TWIN = "INFO-2026-0021-twin";
  const { m, out } = await publish(w, env, [copyRow(PHOTO, original), docRow(TWIN, original)],
                                   { before: () => registerCopy(w, env, PHOTO) });
  assert.equal(filesOf(m).some((f) => f.sha256 === original), false);
  assert.deepEqual(under(m, TWIN), []);
  assert.deepEqual(list(out.unheld).filter((u) => rec(u).ref === TWIN), [{ ref: TWIN, sha: original, what: "bytes", why: ORIGINAL_NOT_CARRIED }]);
  assert.deepEqual(under(m, PHOTO).map((f) => f.kind), ["obscured"], "the copy still travels");
  /* T38: whatever registered the original's bytes under the twin's ref, no route serves them */
  const never = await (await call(w, env, "publishedbytes", { sha256: sha("never existed anywhere") })).json();
  const r = await call(w, env, "publishedbytes", { sha256: original });
  assert.equal(r.status, 404);
  assert.deepEqual({ ...spreadOf(await r.json()), sha256: null }, { ...spreadOf(never), sha256: null });
  assert.deepEqual(w.pr.verifySha(original), { published: false, sha256: original, matches: [] });
  assert.equal(w.pr.publishedManifest().shas.some(/** @param {Fields} x */ (x) => x.sha256 === original), false);
});

test("R3 a row carried as its copy answers obscured: {copy, label} exactly as signed, the copy reached by its hash (R5); publishedbytes at the original's SHA-256 answers NO_PUBLISHED_PART, the same bytes as for material never published", async () => {
  const { w, env, original, docSha } = scene();
  const { m } = await publish(w, env, [docRow(DOC, docSha), copyRow(PHOTO, original)], { before: () => registerCopy(w, env, PHOTO) });
  const c = w.read("publishedcase", { id: CASE });
  assert.equal(c.ok, true);
  const row = c.materials.materials.find(/** @param {Fields} r */ (r) => r.ref === PHOTO);
  /* as signed; `marked` (case-grammar R12, T40) read by the label where the row states no `obscured_marked` */
  assert.deepEqual(row.obscured, { copy: COPY_SHA, label: LABEL, marked: true, kind: null }, "as signed, the label word for word");
  assert.equal(row.sha, original, "the row keeps the original's fingerprint");
  assert.equal(row.included, false);
  assert.equal(c.materials.materials.find(/** @param {Fields} r */ (r) => r.ref === DOC).obscured, null, "a row without it answers obscured: null");
  /* the copy, by its hash */
  const got = await call(w, env, "publishedbytes", { sha256: COPY_SHA });
  assert.equal(got.status, 200);
  assert.deepEqual(Buffer.from(await bytesOf(got)), Buffer.from(COPY));
  assert.ok(filesOf(m).some((f) => f.sha256 === COPY_SHA));
  /* nothing answers the original's bytes, though the evidence store holds them: as never published */
  const orig = await call(w, env, "publishedbytes", { sha256: original });
  const never = await call(w, env, "publishedbytes", { sha256: sha("never existed anywhere") });
  assert.equal(orig.status, 404);
  const [ob, nb] = [await orig.json(), await never.json()];
  assert.equal(rec(ob).reason, "NO_PUBLISHED_PART");
  assert.equal(rec(ob).check, "C-98.1");
  assert.deepEqual({ ...spreadOf(ob), sha256: null }, { ...spreadOf(nb), sha256: null }, "the same answer as for a hash never published");
  assert.equal(w.pr.verifySha(original).published, false);
  /* negative control: the included document beside it answers by its hash */
  assert.equal((await call(w, env, "publishedbytes", { sha256: docSha })).status, 200);
});

test("R28 R23 an order sealing the photo (its document path under the row's ref) withholds its copy from publishedbytes and marks it in the case file's listing; an unseal serves it again", async () => {
  const { w, env, original, docSha } = scene();
  await publish(w, env, [docRow(DOC, docSha), copyRow(PHOTO, original)], { before: () => registerCopy(w, env, PHOTO) });
  assert.equal((await call(w, env, "publishedbytes", { sha256: COPY_SHA })).status, 200);
  w.stamps.stamp({ case: CASE, editions: [1], entry: { seq: 7 }, effect: "seal", parts: [caseFilePath("document", PHOTO)] });
  const r = await call(w, env, "publishedbytes", { sha256: COPY_SHA });
  assert.equal(r.status, 451);
  assert.equal(rec(await r.json()).reason, "WITHHELD_BY_COURT_ORDER");
  const c = w.read("publishedcase", { id: CASE });
  assert.deepEqual(c.files.filter(/** @param {Fields} f */ (f) => f.withheld).map(/** @param {Fields} f */ (f) => f.path), [caseFilePath("obscured", PHOTO)]);
  /* negative control: the other material is still served */
  assert.equal((await call(w, env, "publishedbytes", { sha256: docSha })).status, 200);
  w.stamps.stamp({ case: CASE, editions: [1], entry: { seq: 8 }, effect: "unseal", parts: [caseFilePath("document", PHOTO)] });
  assert.equal((await call(w, env, "publishedbytes", { sha256: COPY_SHA })).status, 200);
});

/* ---- an archive that holds the original (R23's "an archive … of it", as `case-carriage` R8 holds it at the commit) */

const MEMBER_TEXT = "The minutes of the meeting, as the archive carried them.\n";
const PHOTO_TEXT = "the photo's own bytes, faces and plates as taken\n";
const ARCH = "INFO-2026-0010-archive", MEM = "INFO-2026-0011-member", PIC = "INFO-2026-0012-pic";
/** @param {Buffer} zip @param {string} name */
function localOffset(zip, name) {
  const want = Buffer.from(name);
  for (let i = 0; i + 30 <= zip.length; i++)
    if (zip.readUInt32LE(i) === 0x04034b50 && zip.subarray(i + 30, i + 30 + zip.readUInt16LE(i + 26)).equals(want)) return i;
  throw new Error(`no local header for ${name}`);
}
/** @param {Uint8Array} zip @param {number} index @param {string} name @param {string} data */
function containerOf(zip, index, name, data) {
  const z = Buffer.from(zip), off = localOffset(z, name);
  return { archive_sha256: hex(z), index, path: name, name_raw: Buffer.from(name).toString("hex"), method: 0,
           crc32: crc32(new Uint8Array(Buffer.from(data))), compressed: z.readUInt32LE(off + 18), uncompressed: Buffer.byteLength(data),
           local_offset: off, member_sha256: hex(Buffer.from(data)), dos_time_stated: "1980-01-01T00:00:00",
           name_shared: 1, path_unsafe: false };
}
/** @param {World} w @param {string} id */
const infoText = (w, id) => w.text(DOC).replace(new RegExp(DOC, "g"), id);
/** @param {World} w @param {string} id @param {object[]} documents @param {{path: string, text: string}[]} [inline] */
function promote(w, id, documents, inline = []) {
  const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `k-${id}`, author: V("olive"),
    files: [{ path: "bundle.md", text: infoText(w, id) }, ...inline.map((f) => ({ path: f.path, text: f.text })),
            { path: "data/provenance.json", text: JSON.stringify({ documents: [] }) }],
    meta: { object_type: "information" },
    register: inline.map((f) => ({ sha256: sha(f.text), path: f.path, encoding: "utf8", bytes: Buffer.byteLength(f.text) })) });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 2000));
  w.st.sql.exec(`UPDATE files SET content=? WHERE bundle_id=? AND path='data/provenance.json'`, JSON.stringify({ documents }), id);
}
/* `acquisition`'s record of an archive's listing (its R38), as its unpack writes it: `case-carriage` R8 (T38; K2291 (2))
   reads it, and an archive whose listing names an image (here `photo.jpg`) is carried by no commit from T38 on. */
/** @param {World} w @param {string} archiveSha @param {[string, string][]} entries */
function recordListing(w, archiveSha, entries) {
  w.st.sql.exec(`CREATE TABLE IF NOT EXISTS archive_entries (archive_sha TEXT NOT NULL, idx INTEGER NOT NULL, name TEXT, kind TEXT,
                 state TEXT NOT NULL, sha256 TEXT, PRIMARY KEY (archive_sha, idx))`);
  w.st.sql.exec(`INSERT OR IGNORE INTO archive_entries (archive_sha, idx, state) VALUES (?, -1, 'opened')`, archiveSha);
  entries.forEach(([name, text], i) => w.st.sql.exec(`INSERT OR REPLACE INTO archive_entries
    (archive_sha, idx, name, kind, state, sha256) VALUES (?, ?, ?, 'file', 'filed', ?)`, archiveSha, i, name, sha(text)));
}
/* The archive's registration under `ref` as an edition committed before T38 made it (`publication` R57 through
   `case-carriage` R8 as it then stood), its bytes already in the published bucket: the projection an older edition left. */
/** @param {World} w @param {string} ref @param {string} archiveSha @param {number} bytes */
function registeredBeforeT38(w, ref, archiveSha, bytes) {
  w.st.sql.exec(`INSERT INTO published_shas (sha256,bundle_id,path,kind,bytes,published) VALUES (?,?,?,?,?,?)
                 ON CONFLICT(sha256,bundle_id,path) DO NOTHING`, archiveSha, ref, `materials/${archiveSha}`, "archive", bytes, NOW);
}
/** What these helpers read of an archive member's `container` record (`containerOf`'s).
 *  @typedef {{archive_sha256: string, index: number, uncompressed: number}} ContainerRecord */
/** @param {ContainerRecord} container @param {string} s @param {string} file */
const unpacked = (container, s, file) => ({ file, locator: `https://example.org/a.zip#zip:${container.index}`, retrieved: NOW,
  authority_state: "undetermined", authority_basis: tableWord("acquisition.authority_basis.file_cut_out", { at: NOW }),
  capture: { method: "unpacked", grade: "B", actor_class: "daemon", sha256: s, encoding: "binary", bytes: container.uncompressed },
  container, origin: { kind: "named_request" } });
/** @param {World} w @param {string} id @param {string} text @param {ContainerRecord} container */
function holdMember(w, id, text, container) {
  const path = `snapshots/zip-${container.archive_sha256}-${container.index}`;
  promote(w, id, [unpacked(container, sha(text), path)], [{ path, text }]);
  /* (T39; `case-carriage` R13, K2377) cut from an archive this copy fetched (`provenance` R62) */
  w.receipt(sha(text), "unpacked", `zip:${container.archive_sha256}!${container.index}`);
  return sha(text);
}

test("R23 R32 an archive that holds a photo this edition carries as its copy is carried for no material and named in unheld, though an earlier edition carried it; the record naming the carried member still travels; no route serves the original or that archive (T38)", async () => {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC);
  const serialised = serialiseContainer([{ name: "minutes.txt", bytes: new TextEncoder().encode(MEMBER_TEXT) },
                                          { name: "photo.jpg", bytes: new TextEncoder().encode(PHOTO_TEXT) }]);
  /* as making a Buffer of nothing, a TypeError where the container was refused */
  if (!serialised.ok) throw new TypeError("the container was refused");
  const zip = Buffer.from(serialised.bytes);
  const archiveSha = hex(zip);
  promote(w, ARCH, [{ file: "snapshots/archive.zip", capture: { method: "acquire", grade: "B", sha256: archiveSha, bytes: zip.length } }]);
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                archiveSha, ARCH, "snapshots/archive.zip", zip.length, NOW);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`,
                ARCH, "snapshots/archive.zip", archiveSha, zip.length, archiveSha);
  w.receipt(archiveSha);   // (T39) fetched by this copy (`provenance` R62)
  env.PUBLISHED.m.set(`bio/published/${archiveSha}`, new Uint8Array(zip));
  const memberSha = holdMember(w, MEM, MEMBER_TEXT, containerOf(zip, 0, "minutes.txt", MEMBER_TEXT));
  const picSha = holdMember(w, PIC, PHOTO_TEXT, containerOf(zip, 1, "photo.jpg", PHOTO_TEXT));
  recordListing(w, archiveSha, [["minutes.txt", MEMBER_TEXT], ["photo.jpg", PHOTO_TEXT]]);
  /* edition 1 carries both whole, the records registered under their refs; the archive as a commit before T38 registered
     it under MEM's ref (from T38 no commit carries an archive holding an image, `case-carriage` R8) */
  const one = await publish(w, env, [docRow(MEM, memberSha), docRow(PIC, picSha)]);
  assert.equal(filesOf(one.m).some((f) => f.sha256 === archiveSha), false, "T38: the archive holding an image travels in no new edition");
  registeredBeforeT38(w, MEM, archiveSha, zip.length);
  assert.equal((await call(w, env, "publishedbytes", { sha256: archiveSha })).status, 200, "negative control: served while no edition obscures the photo");
  /* edition 2 carries the photo as its copy */
  const two = await publish(w, env, [docRow(MEM, memberSha), copyRow(PIC, picSha)],
                            { edition: 2, before: () => registerCopy(w, env, PIC) });
  assert.equal(filesOf(two.m).some((f) => f.sha256 === archiveSha), false, "the archive holding the original is not carried");
  assert.equal(filesOf(two.m).some((f) => f.sha256 === picSha), false, "nor the original");
  assert.deepEqual(list(two.out.unheld).filter((u) => rec(u).what === "archive"),
                   [{ ref: MEM, sha: archiveSha, what: "archive", why: ARCHIVE_HOLDS_ORIGINAL }]);
  assert.deepEqual(under(two.m, MEM).map((f) => f.kind).sort(), ["container", "document"], "the member and its record still travel");
  assert.deepEqual(under(two.m, PIC).map((f) => f.kind), ["obscured"]);
  /* T38 (N779, K2248): once a published edition states the photo as its copy, no route serves its original or an archive
     holding it, though edition 1 registered both: each answers as a hash never published */
  const never = await (await call(w, env, "publishedbytes", { sha256: sha("never existed anywhere") })).json();
  for (const s of [picSha, archiveSha]) {
    const r = await call(w, env, "publishedbytes", { sha256: s });
    assert.equal(r.status, 404);
    assert.deepEqual({ ...spreadOf(await r.json()), sha256: null }, { ...spreadOf(never), sha256: null });
    assert.deepEqual(w.pr.verifySha(s), { published: false, sha256: s, matches: [] });
    assert.equal(w.pr.publishedManifest().shas.some(/** @param {Fields} x */ (x) => x.sha256 === s), false);
  }
  /* negative control: the member edition 1 also carried is still served */
  assert.equal((await call(w, env, "publishedbytes", { sha256: memberSha })).status, 200);
  assert.equal(w.pr.publishedManifest().shas.some(/** @param {Fields} x */ (x) => x.sha256 === memberSha), true);
});

test("R32 R23 the archive pool keeps only what this edition's commit held (K2223): a photo never carried whole, in an archive an earlier edition registered under another material's ref, lends this edition neither the archive nor the original", async () => {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC);
  const serialised = serialiseContainer([{ name: "minutes.txt", bytes: new TextEncoder().encode(MEMBER_TEXT) },
                                          { name: "photo.jpg", bytes: new TextEncoder().encode(PHOTO_TEXT) }]);
  /* as making a Buffer of nothing, a TypeError where the container was refused */
  if (!serialised.ok) throw new TypeError("the container was refused");
  const zip = Buffer.from(serialised.bytes);
  const archiveSha = hex(zip);
  promote(w, ARCH, [{ file: "snapshots/archive.zip", capture: { method: "acquire", grade: "B", sha256: archiveSha, bytes: zip.length } }]);
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                archiveSha, ARCH, "snapshots/archive.zip", zip.length, NOW);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`,
                ARCH, "snapshots/archive.zip", archiveSha, zip.length, archiveSha);
  w.receipt(archiveSha);   // (T39) fetched by this copy (`provenance` R62)
  env.PUBLISHED.m.set(`bio/published/${archiveSha}`, new Uint8Array(zip));
  const memberSha = holdMember(w, MEM, MEMBER_TEXT, containerOf(zip, 0, "minutes.txt", MEMBER_TEXT));
  const picSha = holdMember(w, PIC, PHOTO_TEXT, containerOf(zip, 1, "photo.jpg", PHOTO_TEXT));
  recordListing(w, archiveSha, [["minutes.txt", MEMBER_TEXT], ["photo.jpg", PHOTO_TEXT]]);
  /* edition 1 carries the member whole and lists the photo not included: the archive is registered under MEM only (as a
     commit before T38 registered it), and nothing of the photo (its own record included) is registered anywhere */
  const one = await publish(w, env, [docRow(MEM, memberSha), docRow(PIC, picSha, { included: false })]);
  assert.equal(filesOf(one.m).some((f) => f.sha256 === archiveSha), false, "T38: the archive holding an image travels in no new edition");
  registeredBeforeT38(w, MEM, archiveSha, zip.length);
  assert.ok(w.pr.verifySha(archiveSha).published, "negative control: the projection holds the archive under MEM's ref");
  /* edition 2 carries the photo as its copy: its commit holds no archive holding the original (`case-carriage` R8) */
  const two = await publish(w, env, [docRow(MEM, memberSha), copyRow(PIC, picSha)],
                            { edition: 2, before: () => registerCopy(w, env, PIC) });
  assert.equal(w.p.heldMaterialsOf(CASE, 2).some(/** @param {Fields} x */ (x) => x.sha === archiveSha), false, "edition 2's commit held no such archive");
  assert.equal(filesOf(two.m).some((f) => f.sha256 === archiveSha || f.sha256 === picSha), false,
               "neither the archive nor the original, though edition 1 registered the archive under MEM's ref");
  assert.deepEqual(list(two.out.unheld).filter((u) => rec(u).what === "archive").map((u) => [rec(u).ref, rec(u).sha]), [[MEM, archiveSha]]);
  assert.deepEqual(under(two.m, PIC).map((f) => f.kind), ["obscured"]);
});

/* ---- a member document carried as its cleaned copy (R23 as worded at T39; N806; K2333). `case-carriage` R15 derives
   the copy with `doc-clean.cleanDocument` from the original's bytes; this fixture's copy is that derivation, from a PDF a
   member supplied whose `/Info` names who made it: `CLEANED` is `cleanDocument(pdfText())`'s `bytes` as doc-clean answered
   them at T39, held here because this module does not use `doc-clean` (any bytes would do: public-read never reads
   inside a copy). The commit's registration and `ratification` R39's copy stand in as
   above (`registerCopy`). The original was registered under the row's ref before (as an edition before T39 carried a
   member document whole), its bytes in the published bucket: whatever registered it, it is never served. */

const MEMDOC = "INFO-2026-0030-letter";
const CLEANED_LABEL = tableWord("document.cleaned.label");
function pdfText() {
  const page = "BT /F1 12 Tf 72 720 Td (The letter the member was sent) Tj ET";
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${page.length} >>\nstream\n${page}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Author (Olive Memberson) /Producer (A Word Processor 9) /CreationDate (D:20260101120000Z) >>"];
  let out = "%PDF-1.4\n";
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  return `${out}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${x}\n%%EOF\n`;
}
const CLEANED = Buffer.from("JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PC9UeXBlIC9DYXRhbG9nIC9QYWdlcyAyIDAgUj4+CmVuZG9iagoyIDAgb2JqCjw8L1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDE+PgplbmRvYmoKMyAwIG9iago8PC9UeXBlIC9QYWdlIC9QYXJlbnQgMiAwIFIgL01lZGlhQm94IFswIDAgNjEyIDc5Ml0gL0NvbnRlbnRzIDQgMCBSIC9SZXNvdXJjZXMgPDwvRm9udCA8PC9GMSA1IDAgUj4+Pj4+PgplbmRvYmoKNCAwIG9iago8PC9MZW5ndGggNjE+PgpzdHJlYW0KQlQgL0YxIDEyIFRmIDcyIDcyMCBUZCAoVGhlIGxldHRlciB0aGUgbWVtYmVyIHdhcyBzZW50KSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCjUgMCBvYmoKPDwvVHlwZSAvRm9udCAvU3VidHlwZSAvVHlwZTEgL0Jhc2VGb250IC9IZWx2ZXRpY2E+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmDQowMDAwMDAwMDE1IDAwMDAwIG4NCjAwMDAwMDAwNjIgMDAwMDAgbg0KMDAwMDAwMDExNyAwMDAwMCBuDQowMDAwMDAwMjM3IDAwMDAwIG4NCjAwMDAwMDAzNDYgMDAwMDAgbg0KdHJhaWxlcgo8PC9TaXplIDYgL1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKNDE0CiUlRU9GCg==", "base64");
/* A member's file, captured as a document with no receipt (`provenance` R62 answers it not fetched): one capture of its
   own, the PDF's bytes. */
/** @param {World} w @param {string} id @param {string} text */
function memberDocument(w, id, text) {
  const path = `snapshots/${id}.pdf`;
  promote(w, id, [{ file: path, capture: { method: "upload", grade: "B", sha256: sha(text), encoding: "utf8",
                                           bytes: Buffer.byteLength(text) } }], [{ path, text }]);
  return sha(text);
}

test("R23 a member document carried as its cleaned copy (case-carriage R15) is carried as one file of kind obscured at the SHA-256 obscured.copy names and served by that hash; its original is never carried or served, though registered before under the row's ref", async () => {
  const w = world(), env = { PUBLISHED: bucket() };
  w.doc(DOC);
  const docSha = capOf(w, DOC);
  const text = pdfText(), original = memberDocument(w, MEMDOC, text);
  assert.equal(capOf(w, MEMDOC), original, "the original is the capture the row names");
  const copy = new Uint8Array(CLEANED), copySha = hex(copy);
  assert.notEqual(copySha, original);
  assert.equal(Buffer.from(copy).includes(Buffer.from("Olive Memberson")), false, "the copy names nobody");
  const { m, read, rows, out } = await publish(w, env, [docRow(DOC, docSha), copyRow(MEMDOC, original, copySha, CLEANED_LABEL)], {
    before: () => {
      registerCopy(w, env, MEMDOC, copy);
      w.st.sql.exec(`INSERT INTO published_shas (sha256,bundle_id,path,kind,bytes,published) VALUES (?,?,?,?,?,?)
                     ON CONFLICT(sha256,bundle_id,path) DO NOTHING`, original, MEMDOC, `materials/${original}`, "document",
                    Buffer.byteLength(text), NOW);
      env.PUBLISHED.m.set(`bio/published/${original}`, new TextEncoder().encode(text));
    } });
  assert.deepEqual(caseFileManifestCheck(m, { materials: rows }), []);
  /* the case file: the copy, one file of kind obscured under the row's ref, its bytes whole */
  const path = caseFilePath("obscured", MEMDOC);
  assert.deepEqual(under(m, MEMDOC).map((f) => [f.path, f.kind, f.sha256, f.bytes]), [[path, "obscured", copySha, copy.length]]);
  assert.deepEqual(Buffer.from(found(await found(read)(path))), Buffer.from(copy));
  assert.equal(list(out.unheld).some((u) => rec(u).ref === MEMDOC), false, "the copy is held");
  /* never the original: no file at its digest, no file whose bytes are it */
  assert.equal(filesOf(m).some((f) => f.sha256 === original), false);
  for (const f of filesOf(m)) assert.notEqual(hex(Buffer.from(found(await found(read)(f.path)))), original, messageOf(f.path));
  /* R3: the row as signed, the label word for word */
  const c = w.read("publishedcase", { id: CASE });
  const row = c.materials.materials.find(/** @param {Fields} r */ (r) => r.ref === MEMDOC);
  assert.deepEqual(row.obscured, { copy: copySha, label: CLEANED_LABEL, marked: true, kind: null });
  assert.equal(row.label_key, "document.cleaned.label");
  assert.equal(row.sha, original);
  assert.equal(row.included, false);
  /* R5: the copy is served by its hash */
  const got = await call(w, env, "publishedbytes", { sha256: copySha });
  assert.equal(got.status, 200);
  assert.deepEqual(Buffer.from(await bytesOf(got)), Buffer.from(copy));
  assert.equal(w.pr.verifySha(copySha).published, true);
  /* the original is served by no route, though registered under the ref and in the bucket: as a hash never published */
  const never = await (await call(w, env, "publishedbytes", { sha256: sha("never existed anywhere") })).json();
  const r = await call(w, env, "publishedbytes", { sha256: original });
  assert.equal(r.status, 404);
  const ob = await r.json();
  assert.equal(rec(ob).reason, "NO_PUBLISHED_PART");
  assert.deepEqual({ ...spreadOf(ob), sha256: null }, { ...spreadOf(never), sha256: null });
  assert.deepEqual(w.pr.verifySha(original), { published: false, sha256: original, matches: [] });
  assert.equal(w.pr.publishedManifest().shas.some(/** @param {Fields} x */ (x) => x.sha256 === original), false);
  assert.equal(w.pr.publishedManifest().shas.some(/** @param {Fields} x */ (x) => x.sha256 === copySha), true);
  /* negative control: the included material beside it is carried whole and served */
  assert.deepEqual(under(m, DOC).map((f) => f.kind), ["document"]);
  assert.equal((await call(w, env, "publishedbytes", { sha256: docSha })).status, 200);
});
