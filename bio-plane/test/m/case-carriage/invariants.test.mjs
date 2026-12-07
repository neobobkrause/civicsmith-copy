/* case-carriage — its invariants: the two tables of held materials declared exempt to record-core's purge and never
   rewritten (R6, was `publication` R31's clause; K1316), and no place named (R7, copied from `publication` R34). Driven
   at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, caseFm, caseText, makePng, sha, V, NOW } from "./fixture.mjs";
import { caseCarriageOf, CASE_CARRIAGE_EXEMPT, CASE_CARRIAGE_CHECKS, CASE_CARRIAGE_WORDS, OBSCURED_LABEL, PUBLISHED_LABEL,
         COPY_CLEANED_LABEL } from "../../../src/case-carriage/index.mjs";

const DOC = "INFO-2026-0001-minutes", CASE = "CASE-2026-0001";
const KEPT = ["published_material_texts", "published_case_materials"];
/** A `materials:` row. @param {string} ref @param {unknown} s its digest, as the test holds it @param {string} [kind] */
const row = (ref, s, kind = "document") => ({ ref, kind, sha: s, text_sha: null, origin: null, archived_copy: null,
                                              included: true, rests_under: "load_bearing" });

test("R6 published_material_texts and published_case_materials are declared exempt to record-core's purge: a record's purge and the whole-store purge leave them byte-identical", () => {
  const w = world();
  assert.deepEqual(w.cc.purgeDeclaration, { ok: true }, "declared at creation");
  assert.deepEqual([...CASE_CARRIAGE_EXEMPT], KEPT);
  assert.equal(caseCarriageOf(w.host), w.cc, "one instance per host (K61)");
  assert.ok(KEPT.every((t) => w.tables().includes(t)), "created at creation");
  /* record-core holds the declaration under this module's name: another declaring either table is refused, in the
     refusal's shape with its row (record-core R80, C-102.27; N554), naming this module as the holder */
  for (const t of KEPT) {
    const r = w.record.declarePurge(`probe-${t}`, [t]);
    /* a pass has none of a refusal's fields: it fails on `ok` as before */
    assert.deepEqual(r.ok ? { ok: r.ok } : { ok: r.ok, reason: r.reason, code: r.code, check: r.check, table: r.table, module: r.module, declaredBy: r.declaredBy },
                     { ok: false, reason: "TABLE_DECLARED", code: "TABLE_DECLARED", check: "C-102.27", table: t, module: `probe-${t}`,
                       declaredBy: "case-carriage" });
    assert.ok(!r.ok && typeof r.translation === "string" && r.translation && typeof r.detail === "string" && r.detail.includes(t), JSON.stringify(r));
  }
  const docSha = w.doc(DOC);
  const obs = w.observe("ann");
  w.cc.holdMaterials(caseFm({ materials: [row(DOC, docSha), row(obs.id, obs.sha, "observation")] }), { caseId: CASE, edition: 1, at: NOW });
  const kept = w.snapshot();
  assert.equal(w.count("published_material_texts"), 2);
  assert.equal(w.count("published_case_materials"), 2);
  w.record.purge({ bundleId: DOC });
  w.record.purge({ bundleId: obs.id });
  assert.equal(w.record.head(DOC), null, "the record's own rows went");
  for (const t of KEPT) assert.equal(w.snapshot()[t], kept[t], `a record's purge leaves ${t}`);
  w.record.purge({});
  assert.equal(w.count("bundles"), 0, "the whole store's records went");
  for (const t of KEPT) assert.equal(w.snapshot()[t], kept[t], `the whole-store purge leaves ${t}`);
  /* the texts stay readable after their records are gone */
  assert.equal(w.cc.publishedMaterialText(docSha).found, true);
  /* creation again over the same storage keeps the rows: CREATE TABLE IF NOT EXISTS */
  w.cc.migrate();
  for (const t of KEPT) assert.equal(w.snapshot()[t], kept[t]);
});

test("R6 content-addressed and append-only: a held text or an edition's list is never rewritten or removed by a later hold", () => {
  const w = world();
  const docSha = w.doc(DOC);
  w.cc.holdMaterials(caseFm({ materials: [row(DOC, docSha)] }), { caseId: CASE, edition: 1, at: NOW });
  const kept = w.snapshot();
  const annex = w.doc("INFO-2026-0002-annex");
  for (const [edition, at, materials] of [[1, "2026-10-01T00:00:00Z", [row("INFO-2026-0002-annex", annex)]],
                                          [1, "2026-10-01T00:00:00Z", []], [2, "2026-10-02T00:00:00Z", [row(DOC, docSha)]]])
    w.cc.holdMaterials(caseFm({ materials }), { caseId: CASE, edition, at });
  const now = w.snapshot();
  /* this module's own two tables, read back as the snapshot wrote them (a table missing throws, as before) */
  const texts = /** @type {{sha256?: unknown}[]} */ (JSON.parse(now.published_material_texts ?? ""));
  const lists = /** @type {{case_id?: unknown, edition?: unknown, ord?: unknown}[]} */ (JSON.parse(now.published_case_materials ?? ""));
  const keptTexts = /** @type {{sha256?: unknown}[]} */ (JSON.parse(kept.published_material_texts ?? ""));
  const keptLists = /** @type {{case_id?: unknown, edition?: unknown, ord?: unknown}[]} */ (JSON.parse(kept.published_case_materials ?? ""));
  for (const r of keptTexts) assert.deepEqual(texts.find((x) => x.sha256 === r.sha256), r, "not rewritten");
  for (const r of keptLists)
    assert.deepEqual(lists.find((x) => x.case_id === r.case_id && x.edition === r.edition && x.ord === r.ord), r, "not rewritten");
  assert.deepEqual(w.cc.heldMaterialsOf(CASE, 1), [{ sha: docSha, held: "inline" }]);
});

test("R7 no place is named in this module's behaviour or outward text: every service's answers, its refusals' rows and words, its labels and its faults", async () => {
  const w = world();
  w.member("olive");
  const docSha = w.doc(DOC);
  const big = sha("evidence only");
  w.st.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered) VALUES (?, ?, 'snapshots/big.pdf', 'binary', 9, ?)`,
                big, DOC, NOW);
  const held = w.cc.holdMaterials(caseFm({ materials: [row(DOC, docSha), row(DOC, big), row(DOC, null), row("INFO-2026-0404-x", sha("x")),
                                                        row("INFO-2026-0405-y", sha("y"), "observation")] }), { caseId: CASE, edition: 1, at: NOW });
  w.st.sql.exec(`UPDATE files SET content=? WHERE bundle_id=? AND path='data/provenance.json'`,
                JSON.stringify({ documents: [{ capture: { sha256: docSha }, timestamp: { token_file: "attestations/none.tsr" } }] }), DOC);
  const tokens = w.cc.holdMaterials(caseFm({ materials: [row(DOC, docSha)] }), { caseId: CASE, edition: 2, at: NOW });
  const ref = `imported:${"a".repeat(64)}/INQ-2026-0042-x`;
  w.importer({ finding: () => null, openFlags: () => null });
  const aw = w.cc.acceptedWorkLapsed(caseFm({ acceptedWork: [{ member: "INQ-2026-0001", leg_of: "INQ-2026-0001", ref, group: "g",
    case: "CASE-2026-0042", edition: 2, finding: "INQ-2026-0042-x", manifest_sha: "b".repeat(64), pair: {}, result: "recreated",
    gaps: [], accepted_by: V("olive"), accepted_at: NOW, reason: "r" }] }), "olive");
  const cap = sha("knocked");
  w.knock(cap);
  const lapsed = w.cc.sourcesLapsed(caseText({ sources: [{ capture: cap, stated: "name: someone", basis: "consent" }] }), NOW);
  assert.ok(held.unheld.length >= 3 && tokens.unheld.length && aw && lapsed.length, "every outward answer is exercised");
  /* (T47) the marks, copies and interval reads, with a refusal of each kind of act */
  const photo = w.photo("INFO-2026-0020-photo", makePng(10, 10));
  const marked = await w.cc.obscureMark({ captureSha: photo, areas: [{ rect: [1, 1, 4, 4], kind: "person" }], by: V("olive") });
  const marks = [marked, w.cc.photoMarks({ captureSha: photo, viewer: V("olive") }),
    await w.cc.obscureMark({ captureSha: photo, areas: [{ rect: [1, 1, 4, 4], kind: "staff" }], by: V("olive") }),
    await w.cc.obscureMark({ captureSha: photo, areas: "x", by: V("olive") }),
    await w.cc.obscureMark({ captureSha: docSha, areas: [], by: V("olive") }),
    await w.cc.obscureMark({ captureSha: photo, areas: [], by: "machine:assistant" }),
    await w.cc.obscureMarkWithdraw({ captureSha: photo, mark: 99, reason: "r", by: V("olive") }),
    await w.cc.obscureMarkWithdraw({ captureSha: photo, mark: marked.mark, reason: "", by: V("olive") }),
    w.cc.photoMarks({ captureSha: sha("none"), viewer: V("olive") })];
  const docs = [w.cc.documentCopy(docSha), w.cc.documentCopy(sha("unheld")), await w.cc.copyBatch({}), w.cc.copyWake(Date.parse(NOW)), w.cc.faults()];
  const mfm = caseFm({ materials: [row(DOC, docSha), { ...row("INFO-2026-0020-photo", photo), included: false, obscured: { copy: sha("old"), label: "x" } }] });
  const since = [w.cc.marksLapsed(mfm), w.cc.marksLapsedSince(mfm, "2026-09-28T00:00:00Z"), w.cc.marksLapsedSince(mfm, null),
    w.cc.acceptedWorkLapsedSince(caseFm({ acceptedWork: [{ member: "INQ-2026-0001", leg_of: "INQ-2026-0001", ref, group: "g",
      case: "CASE-2026-0042", edition: 2, finding: "INQ-2026-0042-x", manifest_sha: "b".repeat(64), pair: {}, result: "recreated",
      gaps: [], accepted_by: V("olive"), accepted_at: NOW, reason: "r" }] }), "olive", null),
    w.cc.sourcesLapsedSince(caseText({ sources: [{ capture: cap, stated: "name: someone", basis: "consent" }] }), "2026-09-28T00:00:00Z")];
  assert.ok(marks.every((m) => m && typeof m === "object") && marks.filter((m) => m.ok === false).length === 7
            && since.every((x) => x === null || (Array.isArray(x) ? x.length : x.withdrawn.length)), "every outward answer is exercised");
  const outward = JSON.stringify([held, tokens, aw, lapsed, w.cc.heldMaterialsOf(CASE, 1), w.cc.publishedMaterialText(docSha),
                                  w.cc.publishedMaterialText(big), w.cc.purgeDeclaration, marks, docs, since,
                                  CASE_CARRIAGE_CHECKS, CASE_CARRIAGE_WORDS, OBSCURED_LABEL, PUBLISHED_LABEL, COPY_CLEANED_LABEL]);
  for (const place of ["Oakland", "California", "Alameda", "Berkeley", "San Francisco", "Sacramento", "Brown Act", "CPRA",
                       "United States", "County", "City of"])
    assert.equal(outward.includes(place), false, `names ${place}`);
});
