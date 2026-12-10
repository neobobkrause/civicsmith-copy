/* control-plane R17, R29, R123 (fix round 10, final pass; K5138; item 78 (6); WALK-FINAL-06 R49.5, R49.7, diag2-06.md section 1; monitoring R9, R79, R74; reevaluation R15): the walker's case through the real door.
   A member captures a page by its address, files it in her project and vouches for it, cites its second paragraph in a question, and asks for the page to be watched (`monitorset`); the page changes (the
   second paragraph's counter) and she presses "Check now" (`monitor`): the check files the newer copy ("modified"). The newer copy is READ (a reading job is owed for it, as for every entry into the record,
   R123: `op=reading` finds it), the question's notice for the leg is graded (`versionnotice`: not left unread), and she ADOPTS it (`adoptversion` with her reason answers ok; before the fix it was
   refused BASIS_VERSION_REFUSED / CONTENT_EXTENT_NO_CHAIN because the filed copy was never read). Run against the Miniflare plane (the seam kit); the reading runs on the object's alarm, awaited by reading. */
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
import { makeKit } from "./r8-kit.mjs";

const kit = makeKit({ tag: "wmonck" });
after(() => kit.mf.dispose());
const R = kit.R;

/** A value the plane's door answered, read as a record by member (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {{readonly [k: string]: unknown}}
 */
const rec = (v) => /** @type {{readonly [k: string]: unknown}} the plane's own JSON answer */ (v);
/** A list the plane's door answered (the plane's own answer, read back by its own tests).
 * @param {unknown} v
 * @returns {unknown[]}
 */
const listOf = (v) => /** @type {unknown[]} the plane's own JSON answer */ (v);
/** A member of an answer by its path, read as `v.a.b` reads it (a member of a missing value throws as it did).
 * @param {unknown} v
 * @param {...string} path
 * @returns {unknown}
 */
const at = (v, ...path) => path.reduce((o, k) => rec(o)[k], v);

/** @param {number} n */
const page = (n) => kit.te(`The council meets in public session on the first Tuesday of the month.\n\nThe contract counter stands at ${n} filed amendments, as the clerk's register shows.\n\nThe clerk signs the register after each session.`);

test("R17, R29, R123 (monitoring R9, R79; reevaluation R15): a watched page that changed, checked now, is filed and read, its notice graded, and the member adopts it: adoptversion answers ok", { timeout: 900000 }, async () => {
  const own = await kit.ownerOf("wmonck-owner");
  const cs = kit.screenCall(own.auth);
  const project = await kit.projectOf(own.auth, "A watched page, item 78 (6)");
  kit.serve("wmonck-register.txt", page(41), { type: "text/plain" });
  const got = await kit.acquire(own.auth, { locator: "https://docs.example.org/wmonck/wmonck-register.txt", project });
  const a = R(got.body);
  assert.ok(a && at(a, "document"), "the capture is held: " + JSON.stringify(got.body).slice(0, 500));
  /** @type {{refused?: unknown, bundleId?: unknown}} what screens-intake's `promoteDocument` answers: `{refused}`, or `{bundleId, ...}` */
  const filed = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: at(a, "document"), title: "wmonck-register", locator: at(a, "document", "locator"), project });
  assert.equal(filed.refused, undefined, JSON.stringify(filed).slice(0, 400));
  const bundle = filed.bundleId;
  /* vouched, as the Document screen's "Confirm" does */
  const sel = R(await cs.call("select", { body: { ids: [bundle] } }));
  const rel = await cs.call("release", { query: { handle: at(sel, "handle"), acknowledgment: "I checked this is the register page.", mitigation: "Nothing in it names a private person." } });
  assert.ok(at(rel, "ok") !== false && at(R(rel), "ok") !== false, "vouched: " + JSON.stringify(rel).slice(0, 400));
  /* a question resting on the counter's paragraph */
  const question = await kit.questionOf(own.auth, project, "How many amendments are filed?");
  const first = kit.sha(page(41));
  const found = R(await cs.call("findin", { body: { scope: { capture: first }, kinds: ["term"], term: "contract counter" } }));
  const item = at(found, "kinds") && at(found, "kinds", "0") && at(found, "kinds", "0", "items") && at(found, "kinds", "0", "items", "0");
  assert.ok(item, "the counter's paragraph is found: " + JSON.stringify(found).slice(0, 500));
  const cited = R(await cs.call("cite", { body: { project: question, role: "supports", found: item } }));
  assert.deepEqual(at(cited, "cited"), [bundle], "the question rests on the page: " + JSON.stringify(cited).slice(0, 300));
  /* watched daily; the page changes; Check now */
  const watch = await kit.post(own.auth, "monitorset", { bundleId: bundle, enabled: true, frequency: "daily" });
  assert.equal(at(R(watch.body), "ok"), true, kit.gateLine(watch));
  kit.serve("wmonck-register.txt", page(57), { type: "text/plain" });
  const checked = await kit.post(own.auth, "monitor", { bundleId: bundle });
  assert.equal(checked.status, 200, kit.gateLine(checked));
  const c = R(checked.body);
  assert.equal(at(c, "status"), "modified", "the check finds the page changed: " + kit.gateLine(checked));
  const newer = at(c, "capture") && at(c, "capture", "sha256");
  assert.match(String(newer), /^[0-9a-f]{64}$/, "the newer copy's digest: " + kit.gateLine(checked));
  assert.equal(newer, kit.sha(page(57)), "the newer copy is the changed page");
  /* the newer copy is read (R123/R79): found, no failure */
  const reading = await kit.until(async () => { const r = R(await kit.get(own.auth, { op: "reading", sha256: newer })); return r && at(r, "found") === true ? r : null; }, 90000, 3000);
  assert.ok(reading, "the newer copy is read: " + JSON.stringify(R(await kit.get(own.auth, { op: "reading", sha256: newer }))).slice(0, 400) + " owed: " + JSON.stringify(R(await kit.get(own.auth, { op: "owedwork", sha: newer }))).slice(0, 400) + " capture: " + JSON.stringify(at(c, "capture")) + " note: " + at(c, "note"));
  assert.ok(!at(reading, "failure"), "no failure: " + JSON.stringify(reading).slice(0, 600));
  /* the notice for the leg is graded, not left unread */
  const notice = await kit.until(async () => {
    const r = R(await kit.get(own.auth, { op: "versionnotice", target: question }));
    /* graded: a newer copy exists for the leg and its passage is judged affected or unaffected (not undetermined, not unread) */
    const open = r && Array.isArray(at(r, "notices")) ? listOf(at(r, "notices")).find((n) => n && at(n, "newer") === true && (at(n, "affects") === "affected" || at(n, "affects") === "unaffected")) : null;
    return open || null;
  }, 120000, 3000);
  const asked = R(await kit.get(own.auth, { op: "versionnotice", target: question }));
  assert.ok(notice, "the notice is graded, not unread: " + JSON.stringify(asked).slice(0, 900));
  assert.doesNotMatch(JSON.stringify(asked), /newer_capture_unread/, "the newer copy is not unread: " + JSON.stringify(asked).slice(0, 900));
  /* she adopts it, with her reason: the notice id `adoptversion` takes is reevaluation R14's queue notice, read as the document screen reads it
     (`reevaluationnotices {holder, state}`); `versionnotice` is the proposal read and carries no notice id */
  const queued = await kit.until(async () => {
    const r = R(await kit.get(own.auth, { op: "reevaluationnotices", holder: question, state: "all" }));
    const list = r && Array.isArray(at(r, "notices")) ? listOf(at(r, "notices")) : r && Array.isArray(at(r, "items")) ? listOf(at(r, "items")) : [];
    return list.find((o) => o && (at(o, "notice") || at(o, "id")) && (at(o, "state") === undefined || at(o, "state") === "open") && (String(at(o, "target") || "") === bundle || at(o, "capture_sha") === newer || at(o, "newer_capture") === newer)) || null;
  }, 60000, 2000);
  assert.ok(queued, "the leg's notice is in the queue: " + JSON.stringify(R(await kit.get(own.auth, { op: "reevaluationnotices", holder: question, state: "all" }))).slice(0, 900));
  const adopted = await kit.post(own.auth, "adoptversion", { notice: String(at(queued, "notice") || at(queued, "id")), why: "The page now shows the counter at fifty-seven; the question rests on the current copy." });
  assert.equal(at(R(adopted.body), "ok"), true, "adopt answers ok: " + kit.gateLine(adopted));
});
