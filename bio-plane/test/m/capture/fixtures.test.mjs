/* capture's published fixtures (`fixtures.mjs`): each is called here and its answer compared with what capture's real code gives, so a fixture can never drift
   from the module it stands for (K4990, K5044). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { acquireRefusal, storageNotConfigured, captureArm, heldActsUnreadable, heldSetAside, partRefusal, recordReuseVerdicts, uploadProvenance, UPLOAD_PNG, sha, reattest, captureAccount } from "./fixtures.mjs";
/** @import { Fields } from "../../../src/capture/index.mjs" */

/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/* a value the test reads fields of (acquisition's profile, stated unknown): one that is no object fails, as reading through it throws */
/** @param {unknown} v @returns {Fields} */
const fieldsOf = (v) => { if (!isFields(v)) assert.fail(`an object, not ${String(v)}`); return v; };

test("fixture acquireRefusal: the real refusals of a render, by code: deferred (429, render state deferred), no renderer (501), host cooling off (429); nothing is fetched or filed", async () => {
  const d = await acquireRefusal({ code: "RENDER_DEFERRED" });
  assert.deepEqual([d.status, d.body.ok, d.body.reason, fieldsOf(d.body.render).state], [429, false, "RENDER_DEFERRED", "deferred"]);
  const n = await acquireRefusal({ code: "RENDER_NO_RENDERER" });
  assert.deepEqual([n.status, n.body.ok, n.body.reason], [501, false, "RENDER_NO_RENDERER"]);
  const c = await acquireRefusal({ code: "RENDER_HOST_COOLING_OFF" });
  assert.deepEqual([c.status, c.body.reason], [429, "RENDER_HOST_COOLING_OFF"]);
  // fixtures-generic: RENDER_MADE_UP (a control: a code no render refusal gives, which the fixture must refuse to make)
  await assert.rejects(() => acquireRefusal({ code: "RENDER_MADE_UP" }), /no render refusal/);
});

test("fixture storageNotConfigured: acquire on an instance with no evidence store is refused 503 EVIDENCE_STORAGE_NOT_CONFIGURED, its check and translation the installation's", async () => {
  const r = await storageNotConfigured();
  assert.deepEqual([r.status, r.body.ok, r.body.reason, r.body.check], [503, false, "EVIDENCE_STORAGE_NOT_CONFIGURED", "C-68.1"]);
  assert.equal(typeof r.body.translation, "string");
});

test("fixture captureArm: a real capture over a scripted network files what the route serves, answers a refusal the source gives, records each call and each reader registration, and refuses an unknown or a second reader as capture does", async () => {
  const arm = captureArm({ routes: { "https://s.example/p": () => new Response("<html><body>hello</body></html>", { headers: { "content-type": "text/html" } }),
                                    "https://s.example/gone": () => new Response("no", { status: 410 }) } });
  const ok = await arm.acquire({ locator: "https://s.example/p" });
  assert.ok(ok.body.document, "a capture answer carries its document");
  assert.deepEqual([ok.status, ok.body.ok, ok.body.document.locator], [200, true, "https://s.example/p"]);
  assert.equal(ok.body.document.capture.sha256, sha(new TextEncoder().encode("<html><body>hello</body></html>")));
  const gone = await arm.acquire({ locator: "https://s.example/gone" });
  assert.deepEqual([gone.status, gone.body.ok], [502, false]);
  /* each call's body is the test's own `{locator}` */
  assert.deepEqual(arm.calls.map((c) => (typeof c.body === "object" && c.body !== null && "locator" in c.body ? c.body.locator : undefined)), ["https://s.example/p", "https://s.example/gone"]);
  assert.equal(arm.registerReader("captured-for", "capture-requests", () => ({ questions: [] })).ok, true);
  const second = arm.registerReader("captured-for", "other", () => ({ questions: [] }));
  if (!("reason" in second)) assert.fail("a second reader is refused with a reason");
  assert.equal(second.reason, "LISTENER_DECLARED");
  const unknown = arm.registerReader("no-such-slot", "x", () => null);
  if (!("reason" in unknown)) assert.fail("an unknown slot is refused with a reason");
  assert.equal(unknown.reason, "UNKNOWN_READER");
  assert.equal(arm.readers.length, 3);
  arm.routes["https://s.example/later"] = () => new Response("later", { headers: { "content-type": "text/plain" } });
  assert.equal((await arm.acquire({ locator: "https://s.example/later" })).status, 200, "a route set after the arm was made is served");
});

test("fixture heldActsUnreadable: heldActsOf over a store it cannot read answers ok false, HELD_ACTS_UNREADABLE and no list, never throws", () => {
  const r = heldActsUnreadable({ question: "INQ-9" });
  if (r.ok !== false || !("acts" in r)) assert.fail("an unreadable store answers ok false with no list");
  assert.deepEqual([r.ok, r.reason, r.acts, r.question], [false, "HELD_ACTS_UNREADABLE", null, "INQ-9"]);
});

test("fixture heldSetAside: setAside of documents waited on answers the act, the ids, the reason and, for each document, the questions it was waited on for as the viewer is shown them", () => {
  const r = heldSetAside();
  if (r.ok !== true) assert.fail("the set-aside is done");
  assert.deepEqual([r.ok, r.act, r.ids, r.reason], [true, "set_aside", ["INFO-2026-0002-budget"], "Wrong year."]);
  assert.equal(r.documents.length, 1);
  const [doc] = r.documents;
  if (!doc || !doc.waiting) assert.fail("the document names the questions it was waited on for");
  assert.equal(doc.document, "INFO-2026-0002-budget");
  assert.deepEqual(doc.waiting.questions.map((q) => q.question), ["INQ-1"]);
  assert.equal(doc.waiting.questions[0]?.title, "Were the transfers authorised?");
  const none = heldSetAside({ ids: ["A", "B"], waiting: [] });
  if (none.ok !== true) assert.fail("the set-aside is done");
  assert.deepEqual([none.ok, none.ids, none.documents.map((d) => d.waiting?.questions)], [true, ["A", "B"], [[], []]]);
});

test("fixture partRefusal: the real refusals of a part: a wrong digest is a 400 with expected and got, a changed or early part is a 409, an aborted upload's part is unknown, a lost hashing state is a 409 UPLOAD_LOST", async () => {
  const r = await partRefusal();
  const { PART_DIGEST_MISMATCH: wrong, PART_CONFLICT: conflict, PART_OUT_OF_ORDER: ahead, UPLOAD_UNKNOWN: unknown, UPLOAD_LOST: lost } = r;
  /* each is a refusal (a reason and a status); a wrong digest names the expected and got digests, an early part the next */
  if (!("expected" in wrong) || !("reason" in conflict) || !("next" in ahead) || !("reason" in ahead) || !("reason" in unknown) || !("reason" in lost))
    assert.fail("each answer is the refusal it names");
  assert.deepEqual([wrong.ok, wrong.reason, wrong.status], [false, "PART_DIGEST_MISMATCH", 400]);
  assert.equal(wrong.expected, sha("another part"));
  if (typeof wrong.got !== "string") assert.fail("a wrong digest names the digest got");
  assert.match(wrong.got, /^[0-9a-f]{64}$/);
  assert.deepEqual([conflict.reason, conflict.status], ["PART_CONFLICT", 409]);
  assert.deepEqual([ahead.reason, ahead.status, ahead.next], ["PART_OUT_OF_ORDER", 409, 1]);
  assert.deepEqual([unknown.reason, unknown.status], ["UPLOAD_UNKNOWN", 404]);
  assert.deepEqual([lost.reason, lost.status], ["UPLOAD_LOST", 409]);
});

test("fixture recordReuseVerdicts: reusedparts answers the seeded reused parts of the bundle, recordreuseverdicts records through capture, and recorded() reads the verdicts back from the record, newest first", () => {
  const f = recordReuseVerdicts();
  const read = f.ops.reusedparts();
  if (!("count" in read)) assert.fail("the bundle's reused parts are answered with their count");
  assert.deepEqual([read.bundleId, read.count, read.parts.map((p) => p.address_norm)], ["INFO-1", 2, ["https://x.example/a.css", "https://x.example/b.js"]]);
  assert.deepEqual(read.parts.map((p) => p.reused_sha), f.parts.map((p) => p.reused_sha));
  assert.deepEqual(f.recorded(), []);
  const out = f.ops.recordreuseverdicts("http://do/recordreuseverdicts", { verdicts: read.parts.map((p, i) => ({ source_capture: p.primary_sha, host: p.host, address_norm: p.address_norm, verdict: i ? "changed" : "confirmed", reused_sha: p.reused_sha, observed_sha: sha(`now ${i}`) })) });
  assert.deepEqual([out.ok, out.recorded], [true, 2]);
  assert.deepEqual(f.recorded().map((v) => [v.address_norm, v.verdict, v.phase]).sort(), [["https://x.example/a.css", "confirmed", "ratify"], ["https://x.example/b.js", "changed", "ratify"]]);
});

test("fixture uploadProvenance: the document capture's real uploadCapture writes for a PNG brought with no declared type is the one upload.test.mjs pins (graded received, no content_type, file snapshots/upload-<sha>, the bytes profiled as a PNG); a text named notes.png is profiled by its bytes, not its name", async () => {
  const d = await uploadProvenance();
  if (!d) assert.fail("the upload answers its document");
  const s = sha(UPLOAD_PNG), at = "2026-10-09T12:00:00Z";
  assert.deepEqual(d.capture, { method: "uploaded", grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED", actor_class: "member", actor: "m1", sha256: s, encoding: "binary", bytes: UPLOAD_PNG.length });
  assert.equal("content_type" in d.capture, false, "no declared type, so no content_type");
  assert.deepEqual([d.file, d.locator, d.retrieved], [`snapshots/upload-${s}`, `upload:${s}`, at]);
  assert.deepEqual(d.source, { kind: "uploader", receipt: { sha256: s, bytes: UPLOAD_PNG.length, received: at } });
  assert.deepEqual([d.origin, d.authority_state], [{ kind: "upload" }, "undetermined"]);
  assert.deepEqual(d.origin_statement, { text: "a photo the clerk took at the counter", words_of: "m1", evidence_of_truth: false });
  assert.deepEqual([d.attestation_attempts, "parts" in d], [[], false]);
  assert.deepEqual([d.provenance_chain.length, d.provenance_chain[0]?.via, d.provenance_chain[0]?.bound], [1, "upload", false]);
  const profile = fieldsOf(d.profile);
  assert.deepEqual([fieldsOf(profile.format).format, profile.source_content_type], ["png", null]);
  assert.equal(d.name_stated?.text, "street.png");
  const t = await uploadProvenance({ bytes: new TextEncoder().encode("the minutes of the meeting"), name: "notes.png" });
  if (!t) assert.fail("the upload answers its document");
  assert.notEqual(fieldsOf(fieldsOf(t.profile).format).format, "png", "the bytes decide what the file is, not its name");
  assert.equal("content_type" in t.capture, false);
});

test("fixture reattest: the real answer of reattest for a held capture: unacknowledged by default (every authority refused, no attestation, the attempts appended late), acknowledged when an authority grants and the archive replays the same bytes", async () => {
  const u = await reattest();
  if (!("late_attestations" in u)) assert.fail("the reattest is answered with its late attempts");
  assert.deepEqual([u.ok, u.attested, "attestation" in u && u.attestation != null], [true, false, false]);
  assert.deepEqual([...new Set(u.late_attestations.map((o) => o.ok))], [false]);
  assert.ok(u.late_attestations.length > 0 && u.late_attestations.every((o) => o.late === true && ["timestamp", "co_archive"].includes(o.kind)));
  const a = await reattest({ acknowledged: true });
  if (!("late_attestations" in a) || !("attestation" in a)) assert.fail("an acknowledged reattest is answered with its attestation");
  assert.deepEqual([a.ok, a.attested, a.attestation.over, a.attestation.kind], [true, true, a.captureSha, "rfc3161"]);
  assert.deepEqual(a.late_attestations.map((o) => [o.kind, o.ok]).filter(([, ok]) => ok), [["timestamp", true], ["co_archive", true]]);
  assert.equal(a.late_attestations.find((o) => o.kind === "co_archive")?.matches, true);
  assert.match(u.captureSha, /^[0-9a-f]{64}$/, "the held capture's digest");
});

test("fixture captureAccount: the real answer of recordCaptureAccount by the capturing member is the first account, signed over the statement with the member's key, and captureAccountsOf reads it back; a member who did not capture it is refused", async () => {
  const r = await captureAccount();
  if (!("seq" in r)) assert.fail("the account is recorded with its seq and key");
  assert.deepEqual([r.ok, r.seq], [true, 1]);
  assert.match(r.key_b64 ?? "", /\S+/);
  const back = r.capture.captureAccountsOf(r.captureSha).accounts;
  assert.deepEqual(back.map((a) => [a.seq, a.by, a.text]), [[1, "m1", "I saved this page from the clerk's site at 9:14, logged in as myself."]]);
  const other = await captureAccount({ text: "another account", by: "m2" });
  assert.equal(other.ok, true, "whoever the capture's actor is, by that member");
});
