/* provenance: a reader by bundle meets a capture held in parts as ONE capture (R73; fix round 4b, F3 verification, K4508;
   amends R12; restated fix round 9, K4833). The common fixture is R72's: a ~20 MiB three-part capture promoted by the
   real chain, the register list naming the whole with its `parts` (R75): the register holds the whole alone and the
   parts are rows of `register_parts` (R74). Before R73 `capturesOf` listed the three parts and the whole at one instant,
   tied by digest, so the bundle's first-held capture was a part about three times in four. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, sha, infoMd, provDoc } from "./fixture.mjs";
import { REGISTER_READ_CHUNK } from "../../../src/provenance/index.mjs";
/** @import { PromotionPort } from "../../../src/provenance/index.mjs" */

const MIB = 1024 * 1024;
const PARTS = [{ name: "p0", bytes: 8 * MIB }, { name: "p1", bytes: 8 * MIB }, { name: "p2", bytes: 4 * MIB + 17 }];

/**
 * A whole held in three parts: its digest, its parts, its register document and its label.
 * @typedef {{whole: string, held: {file: string, sha256: string, bytes: number}[], doc: object, label: string}} Multipart
 */
/** @param {string} label @returns {Multipart} */
function multipartDoc(label) {
  const held = PARTS.map((p, i) => ({ file: `snapshots/${label}.part${String(i).padStart(3, "0")}`, sha256: sha(`${label}:${p.name}`), bytes: p.bytes }));
  const whole = sha(`${label}:whole`);
  const doc = provDoc({ path: `snapshots/${label}`, text: "x" }, {
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: whole, encoding: "binary",
               bytes: held.reduce((n, p) => n + p.bytes, 0) },
    parts: held });
  return { whole, held, doc, label };
}
/**
 * @param {{readonly promotion: PromotionPort}} w @param {string} id @param {Multipart} m
 * @param {{base?: string | null, snapKey?: string, extraDocs?: object[], extraFiles?: {path: string, text: string}[],
 *          extraRegister?: {sha256: string, path: string, encoding: string, bytes: number}[]}} [options]
 */
function promoteMultipart(w, id, m, { base = null, snapKey = `k${Math.random().toString(16).slice(2)}`, extraDocs = [], extraFiles = [], extraRegister = [] } = {}) {
  return w.promotion.promote({
    bundleId: id, base, snapKey, author: "member:alice", meta: { object_type: "information" },
    files: [{ path: "bundle.md", text: infoMd(id) },
            { path: "data/provenance.json", text: JSON.stringify({ documents: [m.doc, ...extraDocs] }, null, 1) },
            ...m.held.map((p) => ({ path: p.file, blobSha: p.sha256, sha256: p.sha256, bytes: p.bytes })), ...extraFiles],
    register: [{ sha256: m.whole, path: `snapshots/${m.label}`, encoding: "binary", bytes: m.held.reduce((n, p) => n + p.bytes, 0),
                 parts: m.held.map((p) => ({ sha256: p.sha256, path: p.file, bytes: p.bytes })) }, ...extraRegister] });
}

/* Labels whose whole sorts before every part, and labels whose whole sorts after the first part: both orders, so the
   test cannot pass by the luck of a digest. */
function labels() {
  /** @type {string[]} */
  const first = [];
  /** @type {string[]} */
  const notFirst = [];
  for (let i = 0; first.length < 2 || notFirst.length < 2; i++) {
    const m = multipartDoc(`L${i}`);
    const wholeFirst = m.held.every((p) => m.whole < p.sha256);
    (wholeFirst ? first : notFirst).length < 2 && (wholeFirst ? first : notFirst).push(`L${i}`);
    if (i > 400) throw new Error("no label of each order");
  }
  return { first, notFirst };
}

test("R73: capturesOf lists a capture held in parts by its whole alone, for every order of the digests", () => {
  const { first, notFirst } = labels();
  for (const label of [...first, ...notFirst]) {
    const w = world({ now: "2026-10-22T01:00:00.000Z" });
    const m = multipartDoc(label);
    const id = "INFO-2026-0001-big";
    assert.equal(promoteMultipart(w, id, m).ok, true);
    assert.equal(w.count("register"), 1, "the whole alone (R74); its three parts are register_parts rows");
    assert.equal(w.count("register_parts"), 3);
    assert.deepEqual(w.prov.capturesOf(id), [{ capture_sha: m.whole, held_at: "2026-10-22T01:00:00.000Z" }], label);
  }
});

test("R73: the whole is listed at the earliest instant its row or any receipt of it was held", () => {
  const w = world({ now: "2026-10-22T01:00:00.000Z" });
  const m = multipartDoc("early");
  assert.equal(promoteMultipart(w, "INFO-2026-0002-early", m).ok, true);
  /* a part is no capture: a receipt naming a part's digest is no receipt of the whole and moves nothing */
  w.prov.recordReceipt({ address: "https://example.org/big", addressNorm: "https://example.org/big", captureSha: m.held[1]?.sha256,
                         retrieved: "2026-10-21T08:00:00Z" });
  assert.deepEqual(w.prov.capturesOf("INFO-2026-0002-early"), [{ capture_sha: m.whole, held_at: "2026-10-22T01:00:00.000Z" }]);
  /* the whole's own receipt counts as it did */
  w.prov.recordReceipt({ address: "https://example.org/big", addressNorm: "https://example.org/big", captureSha: m.whole,
                         retrieved: "2026-10-20T08:00:00Z" });
  assert.deepEqual(w.prov.capturesOf("INFO-2026-0002-early"), [{ capture_sha: m.whole, held_at: "2026-10-20T08:00:00Z" }]);
});

test("R73: the bundle's first-held capture is the document's identity: a multipart beside a single file keeps R12's order", () => {
  const w = world({ now: "2026-10-22T01:00:00.000Z" });
  const m = multipartDoc("pair");
  const single = w.cap("later");
  w.clock.now = "2026-10-22T01:00:00.000Z";
  const extra = provDoc(single);
  assert.equal(promoteMultipart(w, "INFO-2026-0003-pair", m, {
    extraDocs: [extra], extraFiles: [{ path: single.path, text: single.text }],
    extraRegister: [{ sha256: single.sha, path: single.path, encoding: "utf8", bytes: Buffer.byteLength(single.text) }] }).ok, true);
  const got = w.prov.capturesOf("INFO-2026-0003-pair").map((c) => c.capture_sha);
  assert.deepEqual([...got].sort(), [m.whole, single.sha].sort(), "two captures, not five");
  assert.equal(got.length, 2);
});

test("R73: registeredFor answers the wholes only, the whole held in parts marked with its parts in order", () => {
  const w = world();
  const m = multipartDoc("marks");
  const single = w.cap("plain");
  assert.equal(promoteMultipart(w, "INFO-2026-0004-marks", m, {
    extraDocs: [provDoc(single)], extraFiles: [{ path: single.path, text: single.text }],
    extraRegister: [{ sha256: single.sha, path: single.path, encoding: "utf8", bytes: Buffer.byteLength(single.text) }] }).ok, true);
  const rows = w.prov.registeredFor("INFO-2026-0004-marks");
  assert.equal(rows.length, 2, "the whole and the plain capture: a part is no row");
  const by = Object.fromEntries(rows.map((r) => [r.capture_sha, r]));
  const wholeRow = by[m.whole], plainRow = by[single.sha];
  assert.ok(wholeRow && plainRow);
  assert.equal(wholeRow.whole, 1);
  assert.deepEqual(wholeRow.parts, m.held.map((p) => ({ sha256: p.sha256, path: p.file, bytes: p.bytes })));
  for (const p of m.held) assert.equal(by[p.sha256], undefined);
  assert.equal(plainRow.whole, 0);
  assert.equal("parts" in plainRow, false);
  assert.equal("part_of" in wholeRow, false, "part_of is retired");
  assert.deepEqual(rows.map((r) => r.capture_sha), [...rows.map((r) => r.capture_sha)].sort(), "still in capture_sha order");
});

test("R11, R73, R74: registerOf reads the register rows of several bundles, or of several captures, at once: wholes only, each once, in order", () => {
  const w = world();
  const m = multipartDoc("several");
  const single = w.cap("beside"), a = w.cap("first"), b = w.cap("second");
  assert.equal(promoteMultipart(w, "INFO-2026-0007-several", m, {
    extraDocs: [provDoc(single)], extraFiles: [{ path: single.path, text: single.text }],
    extraRegister: [{ sha256: single.sha, path: single.path, encoding: "utf8", bytes: Buffer.byteLength(single.text) }] }).ok, true);
  assert.equal(w.promoteInfo("INFO-2026-0008-other", { captures: [a, b] }).ok, true);
  /** @param {{capture_sha: string, bundle_id: string}} x @param {{capture_sha: string, bundle_id: string}} y */
  const order = (x, y) => (x.capture_sha < y.capture_sha ? -1 : x.capture_sha > y.capture_sha ? 1 : x.bundle_id < y.bundle_id ? -1 : 1);
  const expected = [{ capture_sha: m.whole, bundle_id: "INFO-2026-0007-several", whole: 1 },
                    { capture_sha: single.sha, bundle_id: "INFO-2026-0007-several", whole: 0 },
                    { capture_sha: a.sha, bundle_id: "INFO-2026-0008-other", whole: 0 },
                    { capture_sha: b.sha, bundle_id: "INFO-2026-0008-other", whole: 0 }].sort(order);
  assert.deepEqual(w.prov.registerOf({ bundleIds: ["INFO-2026-0007-several", "INFO-2026-0008-other", "INFO-2026-0007-several"] }), expected,
                   "both bundles' wholes, a part no row, each row once though its bundle is named twice");
  /* by capture: the row whatever the case or prefix it is named with; a part's digest names no row (R74) */
  assert.deepEqual(w.prov.registerOf({ captureShas: [`sha256:${a.sha.toUpperCase()}`, m.held[0]?.sha256 ?? "", m.whole] }),
                   expected.filter((r) => r.capture_sha === a.sha || r.capture_sha === m.whole));
  /* both lists together answer each row once */
  assert.deepEqual(w.prov.registerOf({ bundleIds: ["INFO-2026-0008-other"], captureShas: [a.sha] }),
                   expected.filter((r) => r.bundle_id === "INFO-2026-0008-other"));
});

test("R11, R74 (bounds): registerOf reads past REGISTER_READ_CHUNK names, and a home that is gone still answers; nothing asked answers nothing", () => {
  const w = world();
  const caps = Array.from({ length: REGISTER_READ_CHUNK + 3 }, (_, i) => w.cap(`many-${i}`));
  assert.equal(w.promoteInfo("INFO-2026-0009-many", { captures: caps }).ok, true);
  const got = w.prov.registerOf({ captureShas: caps.map((c) => c.sha) });
  assert.equal(got.length, REGISTER_READ_CHUNK + 3, "every capture named, read in more than one statement");
  assert.deepEqual(got.map((r) => r.capture_sha), caps.map((c) => c.sha).sort());
  const names = Array.from({ length: REGISTER_READ_CHUNK + 1 }, (_, i) => `INFO-2026-${String(9000 + i)}-none`);
  assert.equal(w.prov.registerOf({ bundleIds: [...names, "INFO-2026-0009-many"] }).length, REGISTER_READ_CHUNK + 3);
  /* the home gone: the register's own row is still read (the caller judges a home's existence and its sight) */
  const before = w.count("register");
  w.st.sql.exec(`DELETE FROM bundles WHERE bundle_id = ?`, "INFO-2026-0009-many");
  assert.equal(w.prov.registerOf({ bundleIds: ["INFO-2026-0009-many"] }).length, REGISTER_READ_CHUNK + 3);
  assert.equal(w.count("register"), before, "a read writes nothing");
  /* control: nothing asked, a value that is no list, and entries that are no names */
  assert.deepEqual(w.prov.registerOf(), []);
  assert.deepEqual(w.prov.registerOf({ bundleIds: "INFO-2026-0009-many", captureShas: null }), []);
  assert.deepEqual(w.prov.registerOf({ bundleIds: [null, 7, ""], captureShas: [{}, ""] }), []);
});

test("R73 (control): a bundle with no capture held in parts lists and marks as R11 and R12 stated", () => {
  const w = world({ now: "2026-10-22T01:00:00.000Z" });
  const a = w.cap("a"), b = w.cap("b");
  assert.equal(w.promoteInfo("INFO-2026-0005-plain", { captures: [a, b] }).ok, true);
  assert.deepEqual(w.prov.capturesOf("INFO-2026-0005-plain").map((c) => c.capture_sha).sort(), [a.sha, b.sha].sort());
  for (const r of w.prov.registeredFor("INFO-2026-0005-plain")) { assert.equal(r.whole, 0); assert.equal("parts" in r, false); }
  assert.deepEqual(w.prov.capturesOf("INFO-2026-9999-none"), []);
  assert.deepEqual(w.prov.registeredFor("INFO-2026-9999-none"), []);
});

test("R73 (R-OLD): a bundle written by the old register is read as the new one once the repair has run, and the readers write nothing", () => {
  const w = world({ now: "2026-10-22T01:00:00.000Z" });
  const m = multipartDoc("old");
  assert.equal(promoteMultipart(w, "INFO-2026-0006-old", m).ok, true);
  /* the register as fix round 4b left it: the parts as rows, no register_parts */
  w.st.sql.exec(`DELETE FROM register_parts`);
  w.st.sql.exec(`DELETE FROM register WHERE capture_sha = ?`, m.whole);
  for (const p of m.held) w.st.sql.exec(
    `INSERT INTO register (capture_sha,bundle_id,path,encoding,bytes,registered,last_registered,authored,whole) VALUES (?,?,?,?,?,?,?,0,0)`,
    p.sha256, "INFO-2026-0006-old", p.file, "binary", p.bytes, "2026-10-22T01:00:00.000Z", "2026-10-22T01:00:00.000Z");
  w.prov.migrate();
  const before = w.snapshot();
  assert.deepEqual(w.prov.capturesOf("INFO-2026-0006-old").map((c) => c.capture_sha), [m.whole]);
  assert.deepEqual(w.prov.registeredFor("INFO-2026-0006-old").map((r) => r.capture_sha), [m.whole]);
  assert.deepEqual(w.snapshot(), before, "the readers write nothing");
});
