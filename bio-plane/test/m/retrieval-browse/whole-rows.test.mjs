/* retrieval-browse R19 (fix round 4b, F3 verification; K4509; provenance R72, R73), at the module's interface: a capture
 * held in parts is one capture. `findIn`'s bundle, id and project scopes count and search it once, by its whole (provenance
 * keys its register by the whole and carries the parts on it, R73, R74; a part is no row), so it spends one of `FIND_CAPTURES_PER_CALL` and the scope
 * reports one capture. The fixture is a capture of three parts promoted by the real chain, as `screens-intake` promotes
 * one: the whole's row first and then its parts in the `register` list (R75, R77). */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { world, V, infoMd } from "./fixture.mjs";
import { FIND_CAPTURES_PER_CALL } from "../../../src/retrieval-browse/index.mjs";

/** @import { World } from './fixture.mjs' */
/** @import { FindArgs, FindAnswer, FindFound } from '../../../src/retrieval-browse/find.mjs' */

const MIB = 1024 * 1024;
/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(Buffer.from(s, "utf8")).digest("hex");
/** @param {World} w @param {unknown} scope @param {FindArgs} [extra] @returns {FindAnswer} */
const find = (w, scope, extra = {}) => w.rb.findIn({ scope, kinds: ["term"], term: "budget", viewer: V("vera"), ...extra });
/** The value, or a throw where there is none. @template T @param {T | undefined} v @returns {T} */
function must(v) { if (v === undefined) throw new Error("expected a value, found none"); return v; }
/** A find that answered, or a throw showing its refusal. @param {FindAnswer} a @returns {FindFound} */
function found(a) { if (a.ok !== true) throw new Error(JSON.stringify(a)); return a; }

/** A capture of three parts (8 MiB, 8 MiB and a little over 4 MiB) and its whole, with the document that states them. */
/** @param {string} label */
function threeParts(label) {
  const sizes = [8 * MIB, 8 * MIB, 4 * MIB + 17];
  const held = sizes.map((bytes, i) => ({ file: `snapshots/${label}.part${String(i).padStart(3, "0")}`, sha256: sha(`${label}:p${i}`), bytes }));
  const whole = sha(`${label}:whole`);
  const doc = { file: `snapshots/${label}`, locator: `https://example.org/snapshots/${label}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: whole, encoding: "binary", bytes: sizes.reduce((a, b) => a + b, 0) },
    origin: { kind: "named_request" }, parts: held };
  return { whole, held, doc };
}

/** Promotes a document holding the three-part capture as the real chain does, with its text indexed under the whole. */
/** @param {World} w @param {string} id @param {string} label */
function heldInParts(w, id, label) {
  const m = threeParts(label);
  const r = w.promotion.promote({ bundleId: id, base: null, snapKey: `mp-${label}`, author: "member:ann", meta: { object_type: "information" },
    files: [{ path: "bundle.md", text: infoMd(id) },
            { path: "data/provenance.json", text: JSON.stringify({ documents: [m.doc] }, null, 1) },
            ...m.held.map((p) => ({ path: p.file, blobSha: p.sha256, sha256: p.sha256, bytes: p.bytes }))],
    register: [{ sha256: m.whole, path: m.doc.file, encoding: "binary", bytes: m.doc.capture.bytes },      /* the whole first, then its parts: capture.mjs's own register */
               ...m.held.map((p) => ({ sha256: p.sha256, path: p.file, encoding: "binary", bytes: p.bytes }))] });
  assert.equal(r.ok, true, `the real chain promotes the multipart capture: ${JSON.stringify(r).slice(0, 300)}`);
  w.unit(m.whole, id, 0, "The budget line is set.");
  return m;
}

test("R19: the register holds the capture's whole, carrying its parts in order, and no row of a part (the fixture is the case)", () => {
  const w = world();
  const m = heldInParts(w, "INFO-2026-0001-big", "a");
  assert.equal(w.rows(`SELECT capture_sha FROM register WHERE bundle_id = ?`, "INFO-2026-0001-big").length, 1, "the whole alone: a part is no register row (provenance R74)");
  const marks = w.prov.registeredFor("INFO-2026-0001-big");
  assert.deepEqual(marks.map((r) => r.capture_sha), [m.whole]);
  assert.equal("part_of" in must(marks[0]), false, "part_of is retired (provenance R73)");
  assert.deepEqual(must(must(marks[0]).parts).map((p) => p.sha256), m.held.map((p) => p.sha256), "its parts, in order");
  assert.deepEqual(marks.filter((r) => r.whole === 1).map((r) => r.capture_sha), [m.whole]);
});

test("R19: a bundle scope counts a capture held in three parts once and finds it by its whole", () => {
  const w = world();
  const m = heldInParts(w, "INFO-2026-0001-big", "b");
  const ans = find(w, { ids: ["INFO-2026-0001-big"] });
  assert.equal(ans.ok, true);
  assert.equal(ans.scope.captures, 1, "one capture, never one per register row");
  assert.equal(ans.captures_read, 1, "it spends one of the call's captures");
  assert.equal(ans.next, null);
  const items = must(ans.kinds[0]).items;
  assert.equal(items.length, 1, "found once");
  assert.equal(must(items[0]).capture_sha, m.whole);
  assert.deepEqual(must(ans.kinds[0]).not_read, [], "no part is reported as a capture that could not be read");
});

test("R19: a project scope counts the three-part capture once, beside a single capture it counts as it did", () => {
  const w = world();
  const m = heldInParts(w, "INFO-2026-0001-big", "c");
  const c = w.cap("ctl", "ctl bytes");
  w.doc("INFO-2026-0002-ctl", {}, { captures: [c] });
  w.unit(c.sha, "INFO-2026-0002-ctl", 0, "The budget line is set.");
  const p = w.project("Case", "ann", { captures: [] });
  w.st.sql.exec(`UPDATE bundles SET project = ? WHERE bundle_id IN (?, ?)`, p, "INFO-2026-0001-big", "INFO-2026-0002-ctl");
  const ans = w.rb.findIn({ scope: { project: p }, kinds: ["term"], term: "budget", viewer: V("ann") });
  assert.equal(ans.ok, true);
  assert.equal(ans.scope.captures, 2, "the whole once, the single capture once");
  assert.equal(ans.captures_read, 2);
  assert.deepEqual(must(ans.kinds[0]).items.map((i) => i.capture_sha).sort(), [m.whole, c.sha].sort());
  assert.ok(ans.captures_read <= FIND_CAPTURES_PER_CALL);
});

test("R19 control: a bundle holding single captures is scoped as before, each capture once, and a bundle the viewer may not see adds none", () => {
  const w = world();
  const a = w.cap("a", "bytes of a"), b = w.cap("b", "bytes of b");
  w.doc("INFO-2026-0003-two", {}, { captures: [a, b] });
  w.unit(a.sha, "INFO-2026-0003-two", 0, "The budget line is set."); w.unit(b.sha, "INFO-2026-0003-two", 0, "The budget is final.");
  const ans = find(w, { ids: ["INFO-2026-0003-two"] });
  assert.equal(found(ans).scope.captures, 2);
  assert.equal(found(ans).captures_read, 2);
  assert.deepEqual(must(found(ans).kinds[0]).items.map((i) => i.capture_sha).sort(), [a.sha, b.sha].sort());
  /* a three-part capture in a project only ann sees: vera's find over it holds nothing, and counts nothing */
  const m = heldInParts(w, "INFO-2026-0004-big", "d");
  const p = w.project("Private", "ann", { captures: [] });
  w.st.sql.exec(`UPDATE bundles SET project = ? WHERE bundle_id = ?`, p, "INFO-2026-0004-big");
  assert.ok(m.whole);
  const hidden = find(w, { ids: ["INFO-2026-0004-big"] });
  assert.equal(found(hidden).scope.captures, 0, "a hidden bundle's capture is counted nowhere");
});

test("R19 (R14's deps.provenance): a find reads the register only through provenance's registerOf — a handed reader answers every scope's holding, and what it does not answer is not held", () => {
  /** @type {{ bundleIds?: ReadonlyArray<string>, captureShas?: ReadonlyArray<string> }[]} */
  const asked = [];
  /** @type {{ real: World | null, hide: boolean }} */
  const via = { real: null, hide: false };
  const provenance = {
    /** @param {{ bundleIds?: ReadonlyArray<string>, captureShas?: ReadonlyArray<string> }} a */
    registerOf: (a) => { asked.push(a); return via.hide || !via.real ? [] : via.real.prov.registerOf(a); },
  };
  const w = world({ deps: { provenance } });
  via.real = w;
  const m = heldInParts(w, "INFO-2026-0005-big", "e");
  const byIds = found(find(w, { ids: ["INFO-2026-0005-big"] }));
  assert.equal(byIds.scope.captures, 1, "the whole, once");
  const byCapture = found(find(w, { capture: m.whole }));
  assert.equal(byCapture.scope.captures, 1);
  assert.deepEqual(asked, [{ bundleIds: ["INFO-2026-0005-big"] }, { captureShas: [m.whole] }], "each scope asked the reader, by bundle and by capture");
  via.hide = true;
  const none = find(w, { capture: m.whole });
  assert.equal(none.ok, false);
  assert.equal(none.ok === false ? none.reason : null, "CAPTURE_NOT_HELD", "a capture the reader does not answer is not held");
});
