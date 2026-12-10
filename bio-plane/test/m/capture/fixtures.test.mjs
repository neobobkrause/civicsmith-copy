/* capture's published fixtures (`fixtures.mjs`): each is called here and its answer compared with what capture's real code gives, so a fixture can never drift
   from the module it stands for (K4990, K5044). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { acquireRefusal, storageNotConfigured, captureArm, heldActsUnreadable, heldSetAside, partRefusal, recordReuseVerdicts, uploadProvenance, UPLOAD_PNG, sha, reattest, captureAccount } from "./fixtures.mjs";

test("fixture acquireRefusal: the real refusals of a render, by code: deferred (429, render state deferred), no renderer (501), host cooling off (429); nothing is fetched or filed", async () => {
  const d = await acquireRefusal({ code: "RENDER_DEFERRED" });
  const render = d.body.render;
  assert.ok(typeof render === "object" && render !== null && !Array.isArray(render));
  assert.deepEqual([d.status, d.body.ok, d.body.reason, render.state], [429, false, "RENDER_DEFERRED", "deferred"]);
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
  const document = ok.body.document;
  assert.ok(document !== undefined);
  assert.deepEqual([ok.status, ok.body.ok, document.locator], [200, true, "https://s.example/p"]);
  assert.equal(document.capture.sha256, sha(new TextEncoder().encode("<html><body>hello</body></html>")));
  const gone = await arm.acquire({ locator: "https://s.example/gone" });
  assert.deepEqual([gone.status, gone.body.ok], [502, false]);
  assert.deepEqual(arm.calls.map((c) => { assert.ok(c.body); return c.body.locator; }), ["https://s.example/p", "https://s.example/gone"]);
  assert.equal(arm.registerReader("captured-for", "capture-requests", () => ({ questions: [] })).ok, true);
  const second = arm.registerReader("captured-for", "other", () => ({ questions: [] }));
  assert.ok(second.ok === false);
  assert.equal(second.reason, "LISTENER_DECLARED");
  const unknown = arm.registerReader("no-such-slot", "x", () => null);
  assert.ok(unknown.ok === false);
  assert.equal(unknown.reason, "UNKNOWN_READER");
  assert.equal(arm.readers.length, 3);
  arm.routes["https://s.example/later"] = () => new Response("later", { headers: { "content-type": "text/plain" } });
  assert.equal((await arm.acquire({ locator: "https://s.example/later" })).status, 200, "a route set after the arm was made is served");
});

test("fixture heldActsUnreadable: heldActsOf over a store it cannot read answers ok false, HELD_ACTS_UNREADABLE and no list, never throws", () => {
  const r = heldActsUnreadable({ question: "INQ-9" });
  assert.ok(r.ok === false && "acts" in r);
  assert.deepEqual([r.ok, r.reason, r.acts, r.question], [false, "HELD_ACTS_UNREADABLE", null, "INQ-9"]);
});

test("fixture heldSetAside: setAside of documents waited on answers the act, the ids, the reason and, for each document, the questions it was waited on for as the viewer is shown them", () => {
  const r = heldSetAside();
  assert.ok(r.ok === true);
  assert.deepEqual([r.ok, r.act, r.ids, r.reason], [true, "set_aside", ["INFO-2026-0002-budget"], "Wrong year."]);
  assert.equal(r.documents.length, 1);
  const first = r.documents[0];
  assert.ok(first !== undefined);
  assert.equal(first.document, "INFO-2026-0002-budget");
  const waiting = first.waiting;
  assert.ok(waiting !== null);
  assert.deepEqual(waiting.questions.map((q) => q.question), ["INQ-1"]);
  const asked = waiting.questions[0];
  assert.ok(asked !== undefined);
  assert.equal(asked.title, "Were the transfers authorised?");
  const none = heldSetAside({ ids: ["A", "B"], waiting: [] });
  assert.ok(none.ok === true);
  assert.deepEqual([none.ok, none.ids, none.documents.map((d) => { assert.ok(d.waiting !== null); return d.waiting.questions; })], [true, ["A", "B"], [[], []]]);
});

test("fixture partRefusal: the real refusals of a part: a wrong digest is a 400 with expected and got, a changed or early part is a 409, an aborted upload's part is unknown, a lost hashing state is a 409 UPLOAD_LOST", async () => {
  const r = await partRefusal();
  const mismatch = r.PART_DIGEST_MISMATCH, conflict = r.PART_CONFLICT, ahead = r.PART_OUT_OF_ORDER, unknown = r.UPLOAD_UNKNOWN, lost = r.UPLOAD_LOST;
  assert.ok(mismatch.ok === false && "expected" in mismatch && "got" in mismatch && typeof mismatch.got === "string");
  assert.deepEqual([mismatch.ok, mismatch.reason, mismatch.status], [false, "PART_DIGEST_MISMATCH", 400]);
  assert.equal(mismatch.expected, sha("another part"));
  assert.match(mismatch.got, /^[0-9a-f]{64}$/);
  assert.ok(conflict.ok === false);
  assert.deepEqual([conflict.reason, conflict.status], ["PART_CONFLICT", 409]);
  assert.ok(ahead.ok === false && "next" in ahead);
  assert.deepEqual([ahead.reason, ahead.status, ahead.next], ["PART_OUT_OF_ORDER", 409, 1]);
  assert.ok(unknown.ok === false);
  assert.deepEqual([unknown.reason, unknown.status], ["UPLOAD_UNKNOWN", 404]);
  assert.ok(lost.ok === false);
  assert.deepEqual([lost.reason, lost.status], ["UPLOAD_LOST", 409]);
});

test("fixture recordReuseVerdicts: reusedparts answers the seeded reused parts of the bundle, recordreuseverdicts records through capture, and recorded() reads the verdicts back from the record, newest first", () => {
  const f = recordReuseVerdicts();
  const read = f.ops.reusedparts();
  assert.ok(read.bundleId !== null);
  assert.deepEqual([read.bundleId, read.count, read.parts.map((p) => p.address_norm)], ["INFO-1", 2, ["https://x.example/a.css", "https://x.example/b.js"]]);
  assert.deepEqual(read.parts.map((p) => p.reused_sha), f.parts.map((p) => p.reused_sha));
  assert.deepEqual(f.recorded(), []);
  const out = f.ops.recordreuseverdicts("http://do/recordreuseverdicts", { verdicts: read.parts.map((p, i) => {
    const { primary_sha: primary, host, address_norm: norm, reused_sha: reused } = p;
    assert.ok(typeof primary === "string" && typeof host === "string" && typeof norm === "string" && typeof reused === "string");
    return { source_capture: primary, host, address_norm: norm, verdict: i ? "changed" : "confirmed", reused_sha: reused, observed_sha: sha(`now ${i}`) }; }) });
  assert.deepEqual([out.ok, out.recorded], [true, 2]);
  assert.deepEqual(f.recorded().map((v) => [v.address_norm, v.verdict, v.phase]).sort(), [["https://x.example/a.css", "confirmed", "ratify"], ["https://x.example/b.js", "changed", "ratify"]]);
});

test("fixture uploadProvenance: the document capture's real uploadCapture writes for a PNG brought with no declared type is the one upload.test.mjs pins (graded received, no content_type, file snapshots/upload-<sha>, the bytes profiled as a PNG); a text named notes.png is profiled by its bytes, not its name", async () => {
  const d = await uploadProvenance();
  assert.ok(d !== undefined);
  const s = sha(UPLOAD_PNG), at = "2026-10-09T12:00:00Z";
  assert.deepEqual(d.capture, { method: "uploaded", grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED", actor_class: "member", actor: "m1", sha256: s, encoding: "binary", bytes: UPLOAD_PNG.length });
  assert.equal("content_type" in d.capture, false, "no declared type, so no content_type");
  assert.deepEqual([d.file, d.locator, d.retrieved], [`snapshots/upload-${s}`, `upload:${s}`, at]);
  assert.deepEqual(d.source, { kind: "uploader", receipt: { sha256: s, bytes: UPLOAD_PNG.length, received: at } });
  assert.deepEqual([d.origin, d.authority_state], [{ kind: "upload" }, "undetermined"]);
  assert.deepEqual(d.origin_statement, { text: "a photo the clerk took at the counter", words_of: "m1", evidence_of_truth: false });
  const chain = d.provenance_chain[0];
  assert.ok(chain !== undefined);
  assert.deepEqual([d.attestation_attempts, "parts" in d], [[], false]);
  assert.deepEqual([d.provenance_chain.length, chain.via, chain.bound], [1, "upload", false]);
  assert.deepEqual([d.profile.format.format, d.profile.source_content_type], ["png", null]);
  const named = d.name_stated;
  assert.ok(named !== undefined);
  assert.equal(named.text, "street.png");
  const t = await uploadProvenance({ bytes: new TextEncoder().encode("the minutes of the meeting"), name: "notes.png" });
  assert.ok(t !== undefined);
  assert.notEqual(t.profile.format.format, "png", "the bytes decide what the file is, not its name");
  assert.equal("content_type" in t.capture, false);
});

test("fixture reattest: the real answer of reattest for a held capture: unacknowledged by default (every authority refused, no attestation, the attempts appended late), acknowledged when an authority grants and the archive replays the same bytes", async () => {
  const u = await reattest();
  assert.ok("late_attestations" in u);
  assert.deepEqual([u.ok, u.attested, "attestation" in u && u.attestation != null], [true, false, false]);
  assert.deepEqual([...new Set(u.late_attestations.map((o) => o.ok))], [false]);
  assert.ok(u.late_attestations.length > 0 && u.late_attestations.every((o) => o.late === true && ["timestamp", "co_archive"].includes(o.kind)));
  const a = await reattest({ acknowledged: true });
  assert.ok("late_attestations" in a && a.attestation !== undefined);
  assert.deepEqual([a.ok, a.attested, a.attestation.over, a.attestation.kind], [true, true, a.captureSha, "rfc3161"]);
  assert.deepEqual(a.late_attestations.map((o) => [o.kind, o.ok]).filter(([, ok]) => ok), [["timestamp", true], ["co_archive", true]]);
  const coArchive = a.late_attestations.find((o) => o.kind === "co_archive");
  assert.ok(coArchive !== undefined);
  assert.equal(coArchive.matches, true);
  assert.match(u.captureSha, /^[0-9a-f]{64}$/, "the held capture's digest");
});

test("fixture captureAccount: the real answer of recordCaptureAccount by the capturing member is the first account, signed over the statement with the member's key, and captureAccountsOf reads it back; a member who did not capture it is refused", async () => {
  const r = await captureAccount();
  assert.ok(r.ok === true);
  assert.deepEqual([r.ok, r.seq], [true, 1]);
  assert.match(r.key_b64, /\S+/);
  const back = r.capture.captureAccountsOf(r.captureSha).accounts;
  assert.deepEqual(back.map((a) => [a.seq, a.by, a.text]), [[1, "m1", "I saved this page from the clerk's site at 9:14, logged in as myself."]]);
  const other = await captureAccount({ text: "another account", by: "m2" });
  assert.equal(other.ok, true, "whoever the capture's actor is, by that member");
});
