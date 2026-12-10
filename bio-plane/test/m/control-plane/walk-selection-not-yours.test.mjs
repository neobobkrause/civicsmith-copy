/* control-plane R17, R29 (fix round 10, final pass; K5138; build/plan/fix-round-10-T51.md item 78; retrieval R99, C-33.59): the walker's case through the real door. A member picks a document of hers
   (`select`, as the Document screen's "Confirm" does) and is given a handle; a second member who names that handle (`selection`, `selectionrelease`) is refused SELECTION_NOT_YOURS, the owner being the
   server's stamp from the session, never the caller's word (a forged `owner` in the query changes nothing). Control: the maker reads and releases her own selection. Run against the Miniflare plane (the seam kit). */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { makeKit } from "./r8-kit.mjs";

const kit = makeKit({ tag: "wselect" });
after(() => kit.mf.dispose());
const R = kit.R;

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);

test("R17, R29 (retrieval R99): another member's selection is refused SELECTION_NOT_YOURS on a read and on a release, a forged owner does not open it; control: the maker reads and releases her own", { timeout: 600000 }, async () => {
  const ann = await kit.ownerOf("wselect-ann");
  const ben = await kit.person("wselect-ben");
  const cs = kit.screenCall(ann.auth);
  const project = await kit.projectOf(ann.auth, "Selection walk");
  const bytes = kit.te("The clerk stamped the amended contract RECEIVED before the council voted, wselect.");
  const up = at(await (await kit.plane(`/api/?op=captureupload&statement=wselect&name=wselect-minutes&type=text%2Fplain`, { method: "POST", headers: ann.auth, body: bytes })).json(), "result");
  assert.equal(at(up, "ok"), true, JSON.stringify(up).slice(0, 400));
  /** @type {{refused?: unknown, bundleId?: unknown}} what screens-intake's `promoteDocument` answers: `{refused}`, or `{bundleId, ...}` */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(up, "document"), title: "wselect-minutes", locator: at(up, "document", "locator"), project });
  assert.equal(filed.refused, undefined, JSON.stringify(filed).slice(0, 400));
  const sel = R(await cs.call("select", { body: { ids: [filed.bundleId] } }));
  assert.ok(sel && at(sel, "handle"), "Ann's selection: " + JSON.stringify(sel).slice(0, 300));

  /* control: Ann reads her own */
  const mine = R(await kit.get(ann.auth, { op: "selection", handle: at(sel, "handle") }));
  assert.notEqual(at(mine, "reason"), "SELECTION_NOT_YOURS", "her own is hers: " + JSON.stringify(mine).slice(0, 400));
  assert.equal(at(mine, "ok"), true, "she reads her own selection: " + JSON.stringify(mine).slice(0, 400));

  /* Ben names her handle: refused, read and release alike, and a forged owner in the query does not change it */
  const his = R(await kit.get(ben, { op: "selection", handle: at(sel, "handle") }));
  assert.equal(at(his, "ok"), false, JSON.stringify(his).slice(0, 400));
  assert.equal(at(his, "reason"), "SELECTION_NOT_YOURS", "Ben reads Ann's selection: " + JSON.stringify(his).slice(0, 400));
  const forged = R(await kit.get(ben, { op: "selection", handle: at(sel, "handle"), owner: "wselect-ann" }));
  assert.equal(at(forged, "reason"), "SELECTION_NOT_YOURS", "a named owner is not believed: " + JSON.stringify(forged).slice(0, 400));
  const rel = R((await kit.post(ben, "selectionrelease", {}, { handle: at(sel, "handle") })).body);
  assert.equal(at(rel, "ok"), false, JSON.stringify(rel).slice(0, 400));
  assert.equal(at(rel, "reason"), "SELECTION_NOT_YOURS", "Ben releases Ann's selection: " + JSON.stringify(rel).slice(0, 400));

  /* the refusals left it as it was: Ann still reads it, then releases it */
  const still = R(await kit.get(ann.auth, { op: "selection", handle: at(sel, "handle") }));
  assert.equal(at(still, "ok"), true, "still hers: " + JSON.stringify(still).slice(0, 400));
  const own = R((await kit.post(ann.auth, "selectionrelease", {}, { handle: at(sel, "handle") })).body);
  assert.equal(at(own, "ok"), true, "she releases her own: " + JSON.stringify(own).slice(0, 400));
});
