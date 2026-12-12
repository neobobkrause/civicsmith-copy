/* record-core: the readers a caller reads this module's rows and answers through, so it restates none of their kinds —
   the manifest document's entries (R15, R16), the `bundles` and `manifest` rows a caller's own statement answers (R34,
   R41, R42), the storage's SQL (R39) and the set form's answer (R50, R52). A fresh storage per test; no network. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { recordOf, bundlesRowOf, manifestRowOf, storageSqlOf, isPerItemAnswer, perItem } from "../../../src/record-core/index.mjs";
import { storage } from "./storage.mjs";
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { TestStorage } from "./storage.mjs" */

/** @returns {{s: TestStorage, rc: RecordCore}} */
const fresh = () => { const s = storage(); const rc = recordOf({ storage: s }); rc.migrate(); return { s, rc }; };
/** @param {string} t @returns {string} */
const sha = (t) => createHash("sha256").update(t).digest("hex");
/** @param {RecordCore} rc @param {string} id @param {string} snapKey @param {string} text @param {string | null} base */
const put = (rc, id, snapKey, text, base) =>
  rc.commit({ bundleId: id, type: "information", title: `t ${id}`, project: "PROJ-2026-0001", snapKey, author: `a ${snapKey}`, base,
              files: [{ path: "bundle.md", text, bytes: Buffer.byteLength(text), sha256: sha(text) }] });

test("R15 R16: manifestOf answers the manifest document's entries, sorted by key with seq in write order, and none for a bundle with none", () => {
  const { rc } = fresh();
  const id = "INFO-2026-0001-a";
  put(rc, id, "20260901T000000Z_zzzz", "v1", null);
  put(rc, id, "20200101T000000Z_aaaa", "v2", sha("v1"));
  const entries = rc.manifestOf(id);
  assert.deepEqual(entries.map((e) => [e.key, e.seq]), [["20200101T000000Z_aaaa", 2], ["20260901T000000Z_zzzz", 1]]);
  assert.deepEqual(entries.map((e) => e.files), [["bundle.md"], ["bundle.md"]]);
  assert.deepEqual(entries[0]?.snapshotted, ["bundle.md"], "the second commit archived the first bundle.md under its key");
  assert.deepEqual(entries[1]?.snapshotted, []);
  assert.equal(entries[0]?.author, "a 20200101T000000Z_aaaa");
  /* control: the same entries readImage writes as _history/manifest.json */
  const doc = rc.readImage(id)?.["_history/manifest.json"];
  assert.equal(typeof doc, "string");
  assert.deepEqual(JSON.parse(String(doc)), JSON.parse(JSON.stringify({ entries })));
  assert.deepEqual(rc.manifestOf("INFO-2026-0002-b"), []);
});

test("R34 R41 R42: bundlesRowOf and manifestRowOf read each column a caller's own statement selected at its table's type, and no other", () => {
  const { s, rc } = fresh();
  put(rc, "INFO-2026-0001-a", "K1", "v1", null);
  const b = bundlesRowOf([...s.sql.exec(`SELECT bundle_id, title, row_version, prior_state, project FROM bundles`)][0]);
  assert.deepEqual(b, { bundle_id: "INFO-2026-0001-a", title: "t INFO-2026-0001-a", row_version: 1, prior_state: null, project: "PROJ-2026-0001" });
  const m = manifestRowOf([...s.sql.exec(`SELECT snap_key, base, writer, created FROM manifest`)][0]);
  assert.deepEqual(Object.keys(m ?? {}).sort(), ["base", "created", "snap_key", "writer"]);
  assert.equal(m?.snap_key, "K1");
  assert.equal(m?.base, null);
  assert.equal(m?.writer, null);
  assert.equal(typeof m?.created, "string");
  assert.equal(bundlesRowOf(null), null);
  assert.equal(manifestRowOf(undefined), null);
});

test("R39: storageSqlOf answers the storage's own SQL, from the object's state or the storage itself, and for a storage with none a handle whose statements fail", () => {
  const { s } = fresh();
  assert.equal(storageSqlOf({ storage: s }), s.sql);
  assert.equal(storageSqlOf(s), s.sql);
  assert.deepEqual([...storageSqlOf(s).exec(`SELECT COUNT(*) AS n FROM bundles`)], [{ n: 0 }]);
  assert.throws(() => storageSqlOf({}).exec(`SELECT 1`), TypeError);
});

test("R50 R52: isPerItemAnswer tells a set act's answer, applied or retained, from a single act's", () => {
  const applied = perItem("x", { items: [{ a: 1 }] }, null, () => ({ ok: true }));
  const retained = perItem("x", { items: [{ a: 1 }] }, null, () => ({ ok: false }));
  const refused = perItem("x", { items: [] }, null, () => ({ ok: true }));
  assert.equal(isPerItemAnswer(applied), true);
  assert.equal(isPerItemAnswer(retained), true);
  assert.equal(isPerItemAnswer(refused), true);
  assert.equal(isPerItemAnswer({ ok: true }), false);
  assert.equal(isPerItemAnswer({ ok: false, weight: "substrate" }), false);
  assert.equal(isPerItemAnswer(null), false);
});
