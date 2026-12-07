/* public-read — every published photo travels only as its copy without metadata (R23, R3, R5; T38: N779, K2248, K2303).
   A `/7` case edition carries two real photos: a phone JPEG with marked areas, and a screenshot PNG with nothing to obscure,
   each full of camera and editor metadata (EXIF with make and GPS, XMP, ICC, text chunks; `image-cover`'s own fixtures).
   The real `case-carriage` marks them (`obscureMark`, its R9: areas on one, "nothing to obscure" on the other), derives
   each copy (its R11, through `image-cover`) into the evidence bucket, and holds it at the commit (its R1, through
   `publication` R57); each row states `obscured` (`case-grammar` R12) with the copy `photoMarks` answers (its R10), the
   marked one with the label, the unmarked one with none. Only `ratification` R39's copy of held bytes to the published
   bucket is stood in for (it is the Worker's). The originals' bytes are put in the published bucket as well, so that only
   this module's own decisions keep them from being served. The case file is then read back as a stranger reads it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { world, stubOf, bucket, V, NOW, sha } from "./fixture.mjs";
import { bindPublishedPlane, publishedRoutes, assembleCaseContainer } from "../../../src/publication/worker.mjs";
import { readContainer, readPart } from "../../../src/ooxml.mjs";
import { caseFilePath, materialsOf } from "../../../src/case-grammar/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { OBSCURED_LABEL } from "../../../src/case-carriage/index.mjs";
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
/** What spreading `v` into an object copies: an object's own members, a string's characters by index, nothing of any
 *  other value. @param {unknown} v @returns {object} */
const spreadOf = (v) => (typeof v === "string" ? { ...v.split("") } : v && typeof v === "object" ? v : {});
/** What a table of this file's, by ref, holds at `ref`; every ref it is read at is one it was built with, and as handing
 *  on nothing, a TypeError where it holds none. @template T @param {{readonly [ref: string]: T}} o @param {string} ref @returns {T} */
const heldAt = (o, ref) => {
  const v = o[ref];
  if (v === undefined) throw new TypeError(`nothing held at ${ref}`);
  return v;
};
/** The case file's manifest as this module serves it, decoded where it is read back (R2: its own bytes).
 *  @typedef {{parts: {index: unknown}[], files: {path: string, kind: unknown, sha256: string}[]}} ServedManifest */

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
/** @param {string} name */
const photo = (name) => new Uint8Array(readFileSync(new URL(`../image-cover/fixtures/${name}`, import.meta.url)));

const CASE = "CASE-2026-0001", F = "INQ-2026-0001", DOC = "INFO-2026-0001-minutes";
const MARKED = "INFO-2026-0030-street", PLAIN = "INFO-2026-0031-screen";
/* Where `case-carriage` R11 holds a copy (`<store>/obscured/<sha>`); its `OBSCURED_LABEL` is imported by name (K2539). */
/** @param {string} store @param {unknown} s */
const obscuredKey = (store, s) => `${store}/obscured/${s}`;
/* What the originals carry beside their pixels (`image-cover`'s fixtures, `make-fixtures.py`): none may leave. */
const METADATA = ["TestCam", "Phone One", "PhoneOS", "PersonInImage", "http://ns.adobe.com", "XML:com.adobe.xmp", "ICC_PROFILE",
                  "MPF\0", "taken by member", "face-region", "member 7"];

/* The metadata a copy holds, as a list of what it is (empty when it holds none): a JPEG's segments other than the frame,
   its tables, a bare JFIF or Adobe marker and an EXIF holding Orientation alone; a PNG's chunks other than the image's own
   and an eXIf holding Orientation alone; anything after the image's end. An orientation-only EXIF is the 26-byte TIFF
   `image-cover` R2 writes: one IFD entry (tag 0x0112), no next IFD. */
/* A byte of `b` at an offset the caller has already bounded by `b.length`, so it never throws. */
/** @param {Uint8Array} b @param {number} o @returns {number} */
const byteAt = (b, o) => {
  const v = b[o];
  if (v === undefined) throw new TypeError(`no byte at ${o} of ${b.length}`);
  return v;
};
/** @param {Uint8Array} t */
const orientationOnly = (t) => {
  if (t.length !== 26) return false;
  /* a byte of the 26: every offset read below is inside them */
  /** @param {number} o */
  const at = (o) => byteAt(t, o);
  const le = t[0] === 0x49, u16 = /** @param {number} o */ (o) => (le ? at(o) | (at(o + 1) << 8) : (at(o) << 8) | at(o + 1));
  /** @param {number} o */
  const u32 = (o) => (le ? (at(o) | (at(o + 1) << 8) | (at(o + 2) << 16) | (at(o + 3) << 24)) >>> 0
                         : ((at(o) << 24) | (at(o + 1) << 16) | (at(o + 2) << 8) | at(o + 3)) >>> 0);
  const ifd = u32(4);
  return ifd === 8 && u16(8) === 1 && u16(10) === 0x0112 && u32(22) === 0;
};
/** @param {Uint8Array} d @returns {string[]} */
function metadataIn(d) {
  /** @type {string[]} */
  const found = [];
  if (d[0] === 0xff && d[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= d.length) {
      const m = byteAt(d, i + 1), len = (byteAt(d, i + 2) << 8) | byteAt(d, i + 3), body = d.subarray(i + 4, i + 2 + len);
      if (m === 0xda) { const end = Buffer.from(d).lastIndexOf(Buffer.from([0xff, 0xd9])); if (end + 2 !== d.length) found.push("bytes after EOI"); break; }
      if (m === 0xe1 && !(dec(body.subarray(0, 6)) === "Exif\0\0" && orientationOnly(body.subarray(6)))) found.push(`APP1 ${dec(body.subarray(0, 28))}`);
      else if (m >= 0xe2 && m <= 0xef && m !== 0xee) found.push(`APP${m - 0xe0}`);
      else if (m === 0xfe) found.push("COM");
      i += 2 + len;
    }
    return found;
  }
  let i = 8;
  while (i + 8 <= d.length) {
    const len = Buffer.from(d).readUInt32BE(i), type = dec(d.subarray(i + 4, i + 8)), body = d.subarray(i + 8, i + 8 + len);
    if (type === "eXIf" ? !orientationOnly(body) : !["IHDR", "PLTE", "tRNS", "IDAT", "IEND"].includes(type)) found.push(type);
    i += 12 + len;
    if (type === "IEND") { if (i !== d.length) found.push("bytes after IEND"); break; }
  }
  return found;
}

/* A photo held as a capture of its own bundle, its bytes binary in the evidence store and its type recorded, as a
   member's upload is. */
/** @param {World} w @param {Map<string, Uint8Array>} evidence @param {string} id @param {Uint8Array} bytes @param {string} contentType */
function holdPhoto(w, evidence, id, bytes, contentType) {
  const s = hex(bytes), path = `snapshots/${id}.bin`;
  const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `k-${id}`, author: V("olive"),
    files: [{ path: "bundle.md", text: w.text(DOC).replace(new RegExp(DOC, "g"), id) },
            { path: "data/provenance.json", text: JSON.stringify({ documents: [] }) }],
    meta: { object_type: "information" } });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 2000));
  w.st.sql.exec(`UPDATE files SET content=? WHERE bundle_id=? AND path='data/provenance.json'`, JSON.stringify({ documents: [
    { file: path, capture: { method: "acquire", grade: "B", sha256: s, encoding: "binary", bytes: bytes.length,
                             content_type: contentType } }] }), id);
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, ?, 'binary', ?, ?)`,
                s, id, path, bytes.length, NOW);
  w.st.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, ?, NULL, ?, ?, ?)`,
                id, path, s, bytes.length, s);
  evidence.set(s, bytes);
  return s;
}
/** @param {string} ref @param {unknown} s @param {object} [extra] */
const row = (ref, s, extra = {}) => ({ ref, kind: "document", sha: s, text_sha: null, origin: null, archived_copy: null,
                                       included: true, rests_under: "load_bearing", ...extra });

async function scene() {
  /* record-core's evidence store (its R38) over a map keyed by digest, and the evidence bucket the copies are held in */
  /** @type {[string, Uint8Array][]} */
  const empty = [];
  const evidence = new Map(empty);
  const evBucket = bucket();
  /* what the store holds at a digest it has (`has` asked first, as before) */
  /** @param {string} d @returns {Uint8Array} */
  const heldIn = (d) => {
    const b = evidence.get(d);
    if (!b) throw new TypeError(`the evidence store holds nothing at ${d}`);
    return b;
  };
  const w = world({ carriage: { bucket: evBucket, store: "bio" } }), env = { PUBLISHED: bucket() };
  w.record.evidenceStore = () => ({ head: /** @param {string} d */ async (d) => (evidence.has(d) ? { size: heldIn(d).length } : null),
    get: /** @param {string} d */ async (d) => (evidence.has(d) ? { arrayBuffer: async () => heldIn(d).slice().buffer } : null),
    put: /** @param {string} d @param {Uint8Array} b */ async (d, b) => { evidence.set(d, b); } });
  w.doc(DOC);
  const docSha = w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, DOC).capture_sha;
  /** @type {{[ref: string]: Uint8Array}} */
  const originals = { [MARKED]: photo("phone-420-o6.jpg"), [PLAIN]: photo("screenshot-rgba-o6.png") };
  /* the fixtures carry the metadata this file says they do (the claim's own control) */
  for (const [ref, b] of Object.entries(originals)) assert.ok(metadataIn(b).length > 0, `${ref}'s original carries metadata`);
  w.member("olive");
  /** @type {{[ref: string]: string}} */
  const shas = { [MARKED]: holdPhoto(w, evidence, MARKED, heldAt(originals, MARKED), "image/jpeg"),
                 [PLAIN]: holdPhoto(w, evidence, PLAIN, heldAt(originals, PLAIN), "image/png") };
  /* `case-carriage` R9–R11: a mark with areas on one, "nothing to obscure" on the other; each derives its copy */
  const cc = w.p.caseCarriage;
  const marked = await cc.obscureMark({ captureSha: shas[MARKED], by: V("olive"),
    areas: [{ rect: [60, 120, 130, 176], kind: "person" }, { rect: [0, 0, 9, 9], kind: "plate" }] });
  const plain = await cc.obscureMark({ captureSha: shas[PLAIN], by: V("olive"), areas: [] });
  assert.equal(marked.ok && plain.ok, true, JSON.stringify([marked, plain]).slice(0, 600));
  /** @type {{[ref: string]: Uint8Array}} */
  const copies = {};
  /** @type {{[ref: string]: string}} */
  const copySha = {};
  /** @type {[string, string][]} */
  const states = [[MARKED, "marked"], [PLAIN, "nothing_to_obscure"]];
  for (const [ref, state] of states) {
    const pm = cc.photoMarks({ captureSha: shas[ref], viewer: V("olive") });
    assert.equal(pm.ok, true, JSON.stringify(pm).slice(0, 400));
    assert.deepEqual([pm.state, pm.refused], [state, null]);
    copySha[ref] = pm.copy.sha256;
    const held = await evBucket.get(obscuredKey("bio", copySha[ref]));
    /* as reading a member of nothing, a TypeError where the bucket holds no copy */
    if (!held) throw new TypeError(`the evidence bucket holds no copy for ${ref}`);
    copies[ref] = new Uint8Array(await held.arrayBuffer());
    assert.equal(hex(heldAt(copies, ref)), copySha[ref]);
  }
  const materials = [row(DOC, docSha),
    row(MARKED, shas[MARKED], { included: false, obscured: { copy: copySha[MARKED], label: OBSCURED_LABEL } }),
    row(PLAIN, shas[PLAIN], { included: false, obscured: { copy: copySha[PLAIN], label: null } })];

  const proj = w.project("Parks", "olive");
  w.inquiry(F, { legs: materials.map((m) => ({ target: m.ref })) });
  const pin = w.head(F);
  w.prepare(CASE, 1, { format: "bio-case-document/7", project: proj, roles: [{ target: F, version_sha: pin }], materials });
  const signed = w.signCase(CASE, 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  assert.equal(signed.ok, true, JSON.stringify(signed).slice(0, 400));
  assert.equal(w.signFinding(F).ok, true);
  env.PUBLISHED.m.set(`bio/published/${pin}`, new TextEncoder().encode(w.text(F)));
  /* `ratification` R39's copy, after the commit, of what the commit held under each row's ref to the published bucket;
     the originals beside them, so that only this module keeps them from being served */
  for (const ref of [MARKED, PLAIN]) {
    const held = w.row(`SELECT kind FROM published_shas WHERE sha256=? AND bundle_id=?`, copySha[ref], ref);
    assert.equal(held && held.kind, "obscured", `${ref}: the commit held its copy`);
    env.PUBLISHED.m.set(`bio/published/${copySha[ref]}`, heldAt(copies, ref));
    env.PUBLISHED.m.set(`bio/published/${shas[ref]}`, heldAt(originals, ref));
  }
  const out = await assembleCaseContainer({ env, stub: stubOf(w), storeName: "bio",
                                            cs: w.p.caseEditionState(CASE, 1, "parks-group"), via: "test" });
  const outSha = "manifest_sha" in out ? out.manifest_sha : undefined;
  assert.equal(typeof outSha, "string", JSON.stringify(out).slice(0, 400));
  const m = /** @type {ServedManifest} */ (JSON.parse(dec(await bytesOf(await call(w, env, "publishedbytes", { sha256: outSha })))));
  /** @type {Uint8Array[]} */
  const zips = [];
  for (const p of m.parts) zips.push(await bytesOf(await call(w, env, "publishedbytes", { sha256: outSha, format: "zip", part: p.index })));
  const fm = parseFrontmatter(w.row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, CASE, 1).text).data;
  const read = materialsOf(fm);
  /* as reading a member of nothing, a TypeError where case-grammar read no materials block */
  if (!read) throw new TypeError("case-grammar read no materials block");
  return { w, env, out, m, zips, originals, shas, copies, docSha, rows: read.materials };
}

test("R23 a marked photo and a photo with nothing to obscure each travel only as one file of kind obscured, the copy without metadata: no file of the case file is an original, holds an original's bytes, or carries EXIF beyond the orientation, XMP or any other metadata; the included document beside them travels whole", async () => {
  const { out, m, zips, originals, shas, copies, docSha, rows } = await scene();
  /* as reading a member of nothing, a TypeError where case-grammar read no materials */
  if (!rows) throw new TypeError("case-grammar read no materials");
  /* each row kept has `obscured` (the filter), so its label is read as before */
  assert.deepEqual(rows.filter((r) => r.obscured).map((r) => [r.ref, r.obscured?.label]), [[MARKED, OBSCURED_LABEL], [PLAIN, null]],
                   "both rows state obscured as signed, the unmarked one with no label");
  for (const ref of [MARKED, PLAIN]) {
    assert.deepEqual(m.files.filter((f) => f.path.startsWith(`materials/${ref}/`)).map((f) => [f.path, f.kind, f.sha256]),
                     [[caseFilePath("obscured", ref), "obscured", hex(heldAt(copies, ref))]], `${ref}: the copy and nothing else`);
    assert.notEqual(hex(heldAt(copies, ref)), shas[ref]);
  }
  assert.equal(list("unheld" in out ? out.unheld : undefined).some((u) => rec(u).ref === MARKED || rec(u).ref === PLAIN), false, "both copies are held");
  /* every file of every part, read from the zips a stranger downloads */
  let seen = 0;
  for (const zip of zips) {
    const zc = readContainer(zip);
    assert.equal(zc.ok, true);
    for (const e of zc.entries) {
      const read = await readPart(zip, zc, e.name);
      /* as making a Buffer of nothing, a TypeError where the part was refused */
      if (!("bytes" in read)) throw new TypeError(`${e.name}: no bytes read`);
      const b = Buffer.from(read.bytes);
      seen += 1;
      for (const [ref, o] of Object.entries(originals)) {
        assert.notEqual(hex(b), shas[ref], `${e.name} is ${ref}'s original`);
        assert.equal(b.includes(Buffer.from(o.subarray(o.length >> 1, (o.length >> 1) + 64))), false, `${e.name} holds a run of ${ref}'s original`);
      }
      for (const s of METADATA) assert.equal(b.includes(Buffer.from(s)), false, `${e.name} holds "${s}"`);
      const f = m.files.find((x) => x.path === e.name);
      if (f && f.kind === "obscured") assert.deepEqual(metadataIn(new Uint8Array(b)), [], `${e.name}: metadata in the copy`);
    }
  }
  assert.equal(seen, m.files.length + zips.length, "every listed file, and each part's manifest, was read");
  assert.equal(m.files.filter((f) => f.kind === "obscured").length, 2);
  /* negative control: the included document is carried whole at its digest */
  assert.deepEqual(m.files.filter((f) => f.path.startsWith(`materials/${DOC}/`)).map((f) => [f.kind, f.sha256]), [["document", docSha]]);
});

test("R23 R3 R5 no route of this module serves a photo's original, marked or not, though the published bucket and the evidence store hold its bytes: publishedbytes answers NO_PUBLISHED_PART, the same bytes as for a hash never published, in raw and container form; verify answers it unpublished; publishedcase and the published manifest name only the copy; the copy answers by its hash", async () => {
  const { w, env, m, shas, copies } = await scene();
  const never = await (await call(w, env, "publishedbytes", { sha256: sha("never existed anywhere") })).json();
  for (const ref of [MARKED, PLAIN]) {
    /** @type {{format?: string, part?: number}[]} */
    const asks = [{}, { format: "zip" }, { format: "zip", part: 1 }];
    for (const q of asks) {
      const r = await call(w, env, "publishedbytes", { sha256: shas[ref], ...q });
      assert.equal(r.status, 404, `${ref} ${JSON.stringify(q)}`);
      const b = rec(await r.json());
      assert.equal(b.reason, "NO_PUBLISHED_PART");
      assert.equal(b.check, "C-98.1");
      if (!q.format) assert.deepEqual({ ...b, sha256: null }, { ...spreadOf(never), sha256: null }, "as a hash never published");
    }
    const v = w.pr.verifySha(heldAt(shas, ref));
    assert.equal(v.published, false, `${ref}: verify`);
    assert.deepEqual(v.matches, []);
    /* the copy, by its hash: served, and it is the copy */
    const got = await call(w, env, "publishedbytes", { sha256: hex(heldAt(copies, ref)) });
    assert.equal(got.status, 200);
    assert.deepEqual(Buffer.from(await bytesOf(got)), Buffer.from(heldAt(copies, ref)));
  }
  const c = w.read("publishedcase", { id: CASE });
  assert.equal(c.ok, true);
  const listed = JSON.stringify(c.files);
  for (const ref of [MARKED, PLAIN]) {
    assert.equal(listed.includes(heldAt(shas, ref)), false, `publishedcase lists no file at ${ref}'s original`);
    assert.ok(c.files.some(/** @param {Fields} f */ (f) => f.sha256 === hex(heldAt(copies, ref))), `publishedcase lists ${ref}'s copy`);
  }
  const pm = JSON.stringify(w.pr.publishedManifest());
  for (const ref of [MARKED, PLAIN]) assert.equal(pm.includes(heldAt(shas, ref)), false, `the published manifest names ${ref}'s original`);
  assert.equal(m.files.some((f) => Object.values(shas).includes(f.sha256)), false);
});
