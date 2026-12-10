/* capture: a file a member holds, brought into the record (R86; T41-8a, N821, K2425 (4), K2449, K2452) at the module's
   interface: `uploadCapture` over record-core's evidence store, provenance's `recordReceipt` and `registerHolds` as its
   Provides state them (fixture.mjs), and acquisition's `profileOf`. Each refusal has its negative control (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, provenance, network, register, sha } from "./fixture.mjs";
import { UPLOAD_STATEMENT_MAX, UPLOAD_NAME_MAX, UPLOAD_WITHIN_FAILED_DETAIL } from "../../../src/capture/index.mjs";
import { CAPTURE_CHECKS } from "../../../src/capture/checks.mjs";
import { provenanceOf, UPLOAD_VIA } from "../../../src/provenance/index.mjs";
import { INSTALLATION_CHECKS, firstHopWho, CAPTURE_MAX, textTypeOf } from "../../../src/acquisition/index.mjs";
import { PLATFORM_FIGURES } from "../../../src/byte-ledger.mjs";
import { holdsWorld } from "../provenance/fixtures.mjs";
/** @import { SqlRow, SqlCell } from './fixture.mjs' */
/** @import { AcquireAnswer } from '../../../src/acquisition/index.mjs' */

const te = new TextEncoder();
const MiB = 1024 * 1024;
/** @param {(q: string, ...a: unknown[]) => SqlRow[]} rows @returns {[SqlCell | undefined, string][]} */
const everything = (rows) => rows(`SELECT name FROM sqlite_master WHERE type='table'`).map((r) => r.name)
  .map((t) => [t, JSON.stringify(rows(`SELECT * FROM ${t}`))]);
const setup = ({ evidence = true } = {}) => {
  const b = evidence ? bucket() : null;
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "inst", VERSION: "9.9.9" } });
  const prov = f.prov;
  assert.ok(prov !== null, "the stand-in fresh gave the capture");
  return { ...f, b, prov, state: () => [everything(f.rows), b ? [...b.held.keys()].sort() : null] };
};
const STATEMENT = "a printout the clerk handed me at the counter on 3 October";
const AT = "2026-10-09T12:00:00Z";
/* what every upload below brings unless it says otherwise: the same bytes, written out at each upload */
const OK_BYTES = te.encode("the budget memo");
/* a stream of `n` chunks of one buffer, recording whether it was cancelled */
/** A stream and what was read of it. @typedef {{cancelled: boolean, sent: number, stream: ReadableStream<Uint8Array>}} Streamed */
/** @param {Uint8Array} chunk @param {number} n @returns {Streamed} */
const streamOf = (chunk, n) => {
  /** @type {Streamed} */
  const s = { cancelled: false, sent: 0,
    stream: new ReadableStream({ pull(ctl) { if (s.sent++ < n) ctl.enqueue(chunk); else ctl.close(); }, cancel() { s.cancelled = true; } }, { highWaterMark: 0 }) };
  return s;
};

test("R86 (its own member-session fence): a by that is not a signed-in member's stamp (absent, not a string, blank, naming no member, or a machine identity) is MEMBER_SESSION_REQUIRED (403), first and writing nothing, so a machine credential is refused by it; a member, the founder included, is admitted", async () => {
  const { c, state } = setup();
  const before = state();
  for (const by of [undefined, null, "", "  ", 7, {}, ["m1"], "member:", "member:  ", "class:ai", "class:admin", "class:probe", "daemon", "ai", "token:member"]) {
    /* first: with every other refusal tripped too */
    const r = await c.uploadCapture({ bytes: new Uint8Array(0), statement: "", name: 5, by });
    assert.ok(r.ok === false);
    assert.deepEqual([r.ok, r.reason, r.status], [false, "MEMBER_SESSION_REQUIRED", 403], String(by));
  }
  assert.deepEqual(state(), before, "nothing written");
  for (const by of ["m1", "member:m2", "admin"]) assert.equal((await c.uploadCapture({ bytes: te.encode(`from ${by}`), statement: STATEMENT, by, at: AT })).ok, true, by);
});

test("R86 R37 (C-118.10): a statement absent, not a string, blank or over 2,000 characters is UPLOAD_NO_STATEMENT with its row, after the fence and before the rest; 2,000 characters are admitted", async () => {
  const { c, state } = setup();
  const row = CAPTURE_CHECKS.UPLOAD_NO_STATEMENT;
  assert.equal(row.check, "C-118.10");
  assert.equal(UPLOAD_STATEMENT_MAX, 2000);
  const before = state();
  for (const statement of [undefined, null, 42, {}, "", " \n\t", "x".repeat(2001), "😀".repeat(2001)]) {
    const r = await c.uploadCapture({ bytes: new Uint8Array(0), statement, name: 5, by: "m1" });
    assert.ok(r.ok === false && "maxChars" in r);
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.status, r.maxChars],
                     [false, "UPLOAD_NO_STATEMENT", "UPLOAD_NO_STATEMENT", "C-118.10", row.translation, 400, 2000], JSON.stringify(statement)?.slice(0, 20));
  }
  assert.deepEqual(state(), before, "nothing written");
  /* characters, not bytes: 2,000 emoji are admitted */
  for (const statement of ["x".repeat(2000), "😀".repeat(2000), "a"]) assert.equal((await c.uploadCapture({ bytes: te.encode(statement.slice(0, 9)), statement, by: "m1", at: AT })).ok, true);
});

test("R86: a name given that is not a string or is over 300 characters is the required-argument refusal naming it, after the statement; absent or 300 characters is admitted", async () => {
  const { c, state } = setup();
  assert.equal(UPLOAD_NAME_MAX, 300);
  const before = state();
  for (const name of [5, {}, ["a"], true, "n".repeat(301)]) {
    const r = await c.uploadCapture({ bytes: new Uint8Array(0), statement: STATEMENT, name, by: "m1" });
    assert.ok(r.ok === false && "argument" in r);
    assert.deepEqual([r.ok, r.reason, r.argument, r.status], [false, "REQUIRED_ARGUMENT_MISSING", "name", 400], JSON.stringify(name).slice(0, 20));
  }
  assert.deepEqual(state(), before, "nothing written");
  for (const name of [undefined, null, "n".repeat(300), "minutes.pdf"]) assert.equal((await c.uploadCapture({ bytes: te.encode(`n ${name}`), statement: STATEMENT, by: "m1", at: AT, name })).ok, true, String(name));
});

test("R86 (R21's storage): with no evidence store the upload is EVIDENCE_STORAGE_NOT_CONFIGURED, after the argument refusals, before the bytes are read, writing nothing", async () => {
  const { c, state } = setup({ evidence: false });
  const before = state();
  const s = streamOf(te.encode("x"), 3);
  const r = await c.uploadCapture({ bytes: s.stream, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(r.ok === false && "translation" in r);
  assert.deepEqual([r.ok, r.reason, r.check, r.translation, r.status],
                   [false, "EVIDENCE_STORAGE_NOT_CONFIGURED", INSTALLATION_CHECKS.EVIDENCE_STORAGE_NOT_CONFIGURED.check,
                    INSTALLATION_CHECKS.EVIDENCE_STORAGE_NOT_CONFIGURED.translation, 503]);
  assert.equal(s.sent, 0, "nothing read");
  const unstated = await c.uploadCapture({ bytes: OK_BYTES, statement: "", by: "m1", at: AT });
  assert.ok(unstated.ok === false);
  assert.equal(unstated.reason, "UPLOAD_NO_STATEMENT", "the statement before the store");
  assert.deepEqual(state(), before, "nothing written");
  assert.equal((await setup().c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT })).ok, true, "negative control: with a store");
});

test("R86 (acquisition R10): zero bytes is EMPTY and no bytes at all NO_BODY, each writing nothing; one byte is admitted", async () => {
  const { c, state } = setup();
  const before = state();
  for (const bytes of [new Uint8Array(0), new ArrayBuffer(0), streamOf(new Uint8Array(0), 2).stream, (async function* () {})()]) {
    const empty = await c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
    const none = await c.uploadCapture({ bytes: new Uint8Array(0), statement: STATEMENT, by: "m1", at: AT });
    assert.ok(empty.ok === false && none.ok === false);
    assert.deepEqual([empty.reason, none.status], ["EMPTY", 400]);
  }
  for (const bytes of [undefined, null, "text is not bytes", 42]) {
    const r = await c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
    assert.ok(r.ok === false);
    assert.deepEqual([r.reason], ["NO_BODY"], String(bytes));
  }
  assert.deepEqual(state(), before, "nothing written");
  const one = await c.uploadCapture({ bytes: Uint8Array.of(7), statement: STATEMENT, by: "m1", at: AT });
  assert.ok(one.ok === true);
  assert.deepEqual([one.ok, one.capture], [true, { sha256: sha(Uint8Array.of(7)), bytes: 1 }]);
});

test("R86 R111 (acquisition R10, R114): more than the lower of the capture ceiling (256 MiB) and the platform's request ceiling (100 MiB) is TOO_LARGE (413) naming its size and that figure, with the stream cancelled, and no receipt, actor or document; exactly the figure is admitted, held in parts of 8 MiB", async () => {
  assert.equal(CAPTURE_MAX, 256 * MiB);
  const ceiling = PLATFORM_FIGURES.request_body_max.value;
  assert.equal(ceiling, 100 * MiB, "today the platform's ceiling is the lower, so it is the one a member meets");
  const chunk = new Uint8Array(8 * MiB).fill(0x61);
  const big = setup();
  const s = streamOf(chunk, 14);
  const r = await big.c.uploadCapture({ bytes: s.stream, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(r.ok === false && "maxBytes" in r);
  assert.deepEqual([r.ok, r.reason, r.status, r.maxBytes, r.bytes, r.size, r.bound], [false, "TOO_LARGE", 413, ceiling, 13 * 8 * MiB, 13 * 8 * MiB, ceiling],
                   "refused at the first chunk past the figure");
  assert.equal(s.cancelled, true, "the stream cancelled");
  assert.deepEqual(big.prov.receipts, [], "no receipt");
  const [actors] = big.rows(`SELECT count(*) n FROM capture_actors`);
  assert.ok(actors !== undefined);
  assert.equal(actors.n, 0, "no actor");
  /* negative control: exactly the figure is filed, in 12 parts of 8 MiB and one of 4 MiB, each under its own digest */
  const fit = setup();
  const exact = new Uint8Array(ceiling).fill(0x61);
  const r2 = await fit.c.uploadCapture({ bytes: streamOf(exact, 1).stream, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(r2.ok === true);
  assert.deepEqual([r2.ok, r2.existed, r2.capture.bytes], [true, false, ceiling]);
  const parts = r2.document?.parts;
  assert.ok(parts !== undefined);
  assert.equal(parts.length, 13);
  assert.ok(parts.every((p, i) => p.bytes === (i < 12 ? 8 * MiB : 4 * MiB)
    && p.file === `snapshots/upload-${r2.capture.sha256}.part${String(i).padStart(3, "0")}`));
  assert.ok(fit.b !== null);
  assert.ok(fit.b.held.has(`bio/captures/${sha(chunk)}`), "the part held under its own digest");
});

test("R86 (acquisition R16): an upload holds the bytes under their digest, writes one upload receipt at upload:<sha256> with by and her statement, records her as the capture's actor, and answers the document graded received, attributed to her, naming no member as its source; no bundle", async () => {
  const { c, rows, b, prov } = setup();
  const bytes = te.encode("minutes of the closed session");
  const d = sha(bytes);
  const tables = () => ({ ...rows(`SELECT (SELECT count(*) FROM bundles) b, (SELECT count(*) FROM register) r, (SELECT count(*) FROM files) f`)[0] });
  assert.ok(b !== null);
  const before = tables();
  const r = await c.uploadCapture({ bytes, statement: STATEMENT, name: "minutes.pdf", by: "m1", at: AT });
  assert.ok(r.ok === true);
  assert.deepEqual([r.ok, r.existed, r.capture], [true, false, { sha256: d, bytes: bytes.length }]);
  assert.deepEqual(r.receipt, { address: `upload:${d}`, via: "upload", retrieved: AT, observation: null });
  assert.deepEqual(prov.receipts, [{ address: `upload:${d}`, addressNorm: `upload:${d}`, captureSha: d, retrieved: AT, via: "upload",
                                     retrievalLocator: null, by: "m1", statement: STATEMENT }], "one receipt, with by and her statement");
  const kept = b.held.get(`bio/captures/${d}`);
  assert.ok(kept !== undefined);
  assert.deepEqual(Buffer.from(kept).toString(), "minutes of the closed session");
  assert.deepEqual(c.captureAccountsOf(d).actors.map((a) => [a.actor, a.at]), [["m1", AT]], "attributed to her (R69's actor)");
  const doc = r.document;
  assert.ok(doc !== undefined);
  assert.deepEqual([doc.file, doc.locator, doc.retrieved], [`snapshots/upload-${d}`, `upload:${d}`, AT], "named from the digest");
  assert.deepEqual(doc.capture, { method: "uploaded", grade: null, grade_basis: "CAPTURE_RECEIVED_NOT_FETCHED", actor_class: "member",
                                  actor: "m1", sha256: d, encoding: "binary", bytes: bytes.length });
  assert.equal("transport" in doc.capture || "content_type" in doc.capture, false, "no header, no transport invented");
  assert.deepEqual(doc.source, { kind: "uploader", receipt: { sha256: d, bytes: bytes.length, received: AT } });
  assert.ok(!JSON.stringify(doc.source).includes("m1"), "the member is never the source");
  assert.deepEqual(doc.origin_statement, { text: STATEMENT, words_of: "m1", evidence_of_truth: false });
  assert.deepEqual(doc.name_stated, { text: "minutes.pdf", words_of: "m1", evidence_of_truth: false });
  assert.deepEqual(doc.origin, { kind: "upload" });
  assert.deepEqual(doc.attestation_attempts, []);
  assert.equal("parts" in doc, false, "one part");
  assert.equal(doc.provenance_chain.length, 1);
  const hop = doc.provenance_chain[0];
  assert.ok(hop !== undefined);
  assert.deepEqual([hop.who, hop.via, hop.bound], [firstHopWho("inst", "9.9.9"), "upload", false]);
  assert.match(hop.asserts, /received from the member, not fetched/);
  assert.equal(doc.authority_state, "undetermined");
  assert.equal(typeof doc.profile, "object");
  assert.equal(doc.profile.source_content_type, null, "profiled from the bytes, no declared type");
  /* acquisition.profileOf over the bytes with no response: no header and no transport, recorded or invented */
  assert.ok(!/"transport"|"headers"|"content_type"/.test(JSON.stringify(doc.capture)), "no transport or header in the capture");
  assert.ok(!("transport" in doc) && !("headers" in doc), "no transport or header on the document");
  assert.ok(!("knocker_note" in doc) && !("contact" in doc));
  assert.deepEqual(tables(), before, "no bundle, register or file row: it writes no bundle");
  /* no name given: no name_stated */
  const unnamed = await c.uploadCapture({ bytes: te.encode("unnamed"), statement: STATEMENT, by: "m1", at: AT });
  assert.ok(unnamed.ok === true && unnamed.document !== undefined);
  assert.equal("name_stated" in unnamed.document, false);
  /* the forms the bytes come in: a stream, an ArrayBuffer, an async iterable of chunks, one digest */
  const forms = [streamOf(te.encode("same"), 2).stream, te.encode("samesame").buffer, (async function* () { yield te.encode("sa"); yield te.encode("mesame"); })()];
  for (const form of forms) {
    const f = setup();
    const formed = await f.c.uploadCapture({ bytes: form, statement: STATEMENT, by: "m1", at: AT });
    assert.ok(formed.ok === true);
    assert.deepEqual(formed.capture, { sha256: sha("samesame"), bytes: 8 });
  }
});

test("R86 (provenance R15): bytes the record already holds answer existed with the held digest and no document; the receipt is written as a second sighting with this uploader's own statement; no actor and no within", async () => {
  const { c, rows, prov } = setup();
  const first = await c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(first.ok === true);
  /* the first upload was filed: the register names a home for it (R86, T51 fix round 2: a receipt alone is not a home) */
  const holds = holdsWorld({ [sha(OK_BYTES)]: { registered: true, acquired: true } });
  prov.registerHolds = (a) => holds.registerHolds(a);
  let called = 0;
  const again = await c.uploadCapture({ bytes: OK_BYTES, statement: "forwarded to me by a colleague", by: "m2", at: "2026-10-10T08:00:00Z", within: () => { called++; return { ok: true }; } });
  assert.ok(again.ok === true);
  assert.deepEqual([again.ok, again.existed, again.capture, "document" in again, "within" in again, called],
                   [true, true, first.capture, false, false, 0]);
  assert.deepEqual(prov.receipts.map((x) => [x.via, x.by, x.statement, x.retrieved]),
                   [["upload", "m1", STATEMENT, AT], ["upload", "m2", "forwarded to me by a colleague", "2026-10-10T08:00:00Z"]]);
  const [sighting] = rows(`SELECT observations n FROM captured_locators WHERE capture_sha = ?`, first.capture.sha256);
  assert.ok(sighting !== undefined);
  assert.equal(sighting.n, 2, "a second sighting of one receipt row");
  assert.deepEqual(c.captureAccountsOf(first.capture.sha256).actors.map((a) => a.actor), ["m1"], "no actor recorded for the second");
  /* held by the record's register or a receipt alone (a capture held in parts): existed, as the register answers */
  const h = setup();
  const bytes = te.encode("held elsewhere");
  h.c.provenance = provenance(h.s, { registered: [sha(bytes)] });
  const registered = await h.c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(registered.ok === true);
  assert.equal(registered.existed, true, "registered");
  const g = setup();
  g.c.provenance = provenance(g.s, { acquired: [sha(bytes)] });
  const ga = await g.c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(ga.ok === true);
  assert.deepEqual([ga.existed, ga.document?.capture?.sha256], [true, sha(bytes)], "acquired alone: existed, and the document as a new upload's (R86, T51 fix round 2)");
  /* negative control: bytes nowhere held are new */
  const nowhere = await setup().c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(nowhere.ok === true);
  assert.equal(nowhere.existed, false);
  /* a receipt that cannot be written: RECEIPT_NOT_WRITTEN, and nothing written */
  const broken = setup();
  broken.c.provenance = { ...provenance(broken.s), recordReceipt() { throw new Error("down"); } };
  const before = everything(broken.rows);
  const unwritten = await broken.c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(unwritten.ok === false);
  assert.deepEqual([unwritten.reason], ["RECEIPT_NOT_WRITTEN"]);
  assert.deepEqual(everything(broken.rows), before);
});

test("R86 (provenance R59, R62): a later fetch of the same bytes from a public address writes its own receipt beside the upload's; the upload's receipt and statement stay", async () => {
  const { c, rows, prov } = setup();
  const up = await c.uploadCapture({ bytes: te.encode("the posted agenda"), statement: STATEMENT, by: "m1", at: AT });
  assert.ok(up.ok === true);
  const net = network({ "https://city.example/agenda": () => new Response("the posted agenda", { headers: { "content-type": "text/plain" } }) });
  /** @type {AcquireAnswer | undefined} */
  let fetched;
  try { fetched = await c.acquire({ locator: "https://city.example/agenda" }, { cls: "member", member: true, sessMember: "m2" }); }
  finally { net.restore(); }
  assert.equal(fetched.body.ok, true);
  assert.deepEqual(rows(`SELECT via, address FROM captured_locators WHERE capture_sha = ? ORDER BY via`, up.capture.sha256).map((x) => [x.via, x.address]),
                   [["direct", "https://city.example/agenda"], ["upload", `upload:${up.capture.sha256}`]]);
  assert.deepEqual(prov.receipts.filter((x) => x.via === "upload").map((x) => x.statement), [STATEMENT], "the upload's statement stays");
});

/* R86's own `within` (N380's seam; store-door R7): the upload and the control plane's promotion are one act. */
test("R86 (its own within): within is called with the document inside the upload's own transaction after the receipt and the actor; its {ok: false} rolls the upload back and is the answer; a throw or an answer that is not synchronous rolls it back as UPLOAD_WITHIN_FAILED (500, one fixed sentence, never the thrown message); any other answer is carried as within", async () => {
  const { c, rows, s } = setup();
  s.db.exec(`CREATE TABLE promoted (sha TEXT)`);
  /** @type {{doc: unknown, receipts: unknown, actors: unknown}[]} */
  const seen = [];
  const r = await c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within: (doc) => {
    const [receipts] = rows(`SELECT count(*) n FROM captured_locators`), [actors] = rows(`SELECT count(*) n FROM capture_actors`);
    assert.ok(receipts !== undefined && actors !== undefined);
    seen.push({ doc, receipts: receipts.n, actors: actors.n });
    s.sql.exec(`INSERT INTO promoted VALUES (?)`, doc.capture.sha256);
    doc.capture.actor = "someone else";
    return { ok: true, bundleId: "INFO-2026-0001-upload" };
  } });
  assert.ok(r.ok === true);
  assert.deepEqual([r.ok, r.existed, r.within], [true, false, { ok: true, bundleId: "INFO-2026-0001-upload" }]);
  const [call] = seen;
  assert.ok(call !== undefined);
  assert.deepEqual([seen.length, call.receipts, call.actors], [1, 1, 1]);
  assert.ok(r.document !== undefined);
  assert.equal(r.document.capture.actor, "m1", "the caller's copy is its own");
  const [promoted] = rows(`SELECT count(*) n FROM promoted`);
  assert.ok(promoted !== undefined);
  assert.equal(promoted.n, 1);
  assert.equal("within" in (await setup().c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT })), false, "no within, no within key");
  /* rolled back */
  const t = setup();
  t.s.db.exec(`CREATE TABLE promoted (sha TEXT)`);
  const write = () => t.s.sql.exec(`INSERT INTO promoted VALUES ('x')`);
  const before = everything(t.rows);
  const refused = await t.c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within: () => { write(); return { ok: false, reason: "NO_GROUP_RECORDED", status: 409 }; } });
  assert.ok(refused.ok === false);
  assert.deepEqual([refused.ok, refused.reason, refused.status], [false, "NO_GROUP_RECORDED", 409]);
  assert.deepEqual(everything(t.rows), before, "nothing written");
  for (const within of [() => { write(); throw new Error("store fault at /srv/x.mjs"); }, async () => { write(); return { ok: true }; }]) {
    const f = await t.c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within });
    assert.deepEqual(f, { ok: false, reason: "UPLOAD_WITHIN_FAILED", status: 500, detail: UPLOAD_WITHIN_FAILED_DETAIL });
    assert.deepEqual(everything(t.rows), before, "nothing written");
  }
  assert.equal(UPLOAD_WITHIN_FAILED_DETAIL, "the act run with the upload did not complete, so the upload was rolled back and nothing was written");
  /* never the thrown message, whatever is thrown */
  for (const within of [() => { throw "secret at /srv/plane/x.mjs:9"; }, () => { throw { message: "/srv/y", stack: "/srv/y" }; }, () => { throw undefined; }]) {
    const f = await t.c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within });
    assert.deepEqual(f, { ok: false, reason: "UPLOAD_WITHIN_FAILED", status: 500, detail: UPLOAD_WITHIN_FAILED_DETAIL });
  }
  assert.deepEqual(everything(t.rows), before, "nothing written");
  /* any other answer is carried as `within` beside the upload's own, and the upload stands */
  const carried = [[7, 7], ["done", "done"], [null, null], [undefined, null], [{ ok: true, n: 1 }, { ok: true, n: 1 }], [[1, 2], [1, 2]]];
  for (const [i, [answer, want]] of carried.entries()) {
    const u = await t.c.uploadCapture({ bytes: te.encode(`carried ${i}`), statement: STATEMENT, by: "m1", at: AT, within: () => answer });
    assert.ok(u.ok === true);
    assert.deepEqual([u.ok, u.existed, u.within], [true, false, want], JSON.stringify(answer));
  }
  /* then filed as ever */
  const filed = await t.c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within: () => ({ ok: true }) });
  assert.ok(filed.ok === true);
  assert.deepEqual([filed.existed], [false]);
});

test("R86 R77: an upload, once promoted at collected, is held for review as any capture: listed with its upload receipt as its source, under the member who brought it in", async () => {
  const { c, s } = setup();
  s.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('m1', 'c', 'member', 'active', '2026-01-01', '2026-01-01')`);
  const r = await c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, within: (doc) => { register(s, doc.capture.sha256, "INFO-2026-0001"); return { ok: true }; } });
  assert.ok(r.ok === true);
  const held = await c.heldCaptures({ viewer: "member:m1", member: "m1", now: "2026-10-10T00:00:00Z" });
  assert.ok(held.ok === true);
  assert.deepEqual(held.held.map((x) => [x.bundle_id, x.source]),
                   [["INFO-2026-0001", { address: `upload:${r.capture.sha256}`, via: "upload", retrieved: AT }]]);
  const other = await c.heldCaptures({ viewer: "member:m1", member: "m2" });
  assert.ok(other.ok === true);
  assert.deepEqual(other.held, [], "negative control: not under another member");
});

/* Over provenance's own instance (its R5, R13, R60, R62, R63; K2449, K2457), not the fixture's stand-in. */
test("R86 R76 (provenance R63): over provenance itself, an upload grades received with route upload, keeps each uploader's statement on its receipt, answers no grade note and reads not fetched; a later public fetch of the same bytes then governs", async () => {
  const f = setup();
  f.s.db.exec("DROP TABLE captured_locators; DROP TABLE register;");
  /** @type {*} the host handed to provenance, left unstated until provenance's `Sql` takes record-core's `SqlHandle`
      (whose rows end `void`, where provenance states `undefined`) */
  const host = { storage: f.s };
  const p = provenanceOf(host, { record: f.core });
  p.migrate();
  f.c.provenance = p;
  assert.equal(UPLOAD_VIA, "upload");
  const bytes = te.encode("the council's draft budget");
  const r = await f.c.uploadCapture({ bytes, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(r.ok === true);
  const d = r.capture.sha256;
  const g = p.captureGrade(d);
  assert.deepEqual([g.grade, g.route, g.determined, g.basis], [null, "upload", false, "CAPTURE_RECEIVED_NOT_FETCHED"]);
  assert.ok(r.document !== undefined);
  assert.equal(r.document.capture.grade_basis, g.basis, "the document states the grade basis provenance answers");
  assert.equal(p.fetchedByThisCopy(d).fetched, false);
  const again = await f.c.uploadCapture({ bytes, statement: "from a colleague", by: "m2", at: "2026-10-10T08:00:00Z" });
  assert.ok(again.ok === true);
  assert.equal(again.existed, true, "provenance's receipt names the digest");
  const [kept] = p.receiptsOfCapture({ captureSha: d }).rows;
  assert.ok(kept !== undefined && kept.uploads !== null);
  assert.deepEqual(kept.uploads.map((u) => { assert.ok(typeof u === "object" && u !== null && !Array.isArray(u)); return [u.by, u.statement]; }),
                   [["m1", STATEMENT], ["m2", "from a colleague"]], "each uploader's own statement kept");
  assert.equal((await f.c.gradeNoteOf({ captureSha: d })).note, null, "R76: received only, no acquire note");
  const net = network({ "https://city.example/budget": () => new Response("the council's draft budget", { headers: { "content-type": "text/plain" } }) });
  try { assert.equal((await f.c.acquire({ locator: "https://city.example/budget" }, { cls: "member", member: true, sessMember: "m3" })).body.ok, true); }
  finally { net.restore(); }
  const later = p.captureGrade(d);
  assert.deepEqual([later.route, later.determined], ["direct", true], "the fetched receipt's answer governs (provenance R59)");
  assert.equal(p.fetchedByThisCopy(d).fetched, true);
  const uploaded = p.receiptsOfCapture({ captureSha: d }).rows.find((x) => x.via === "upload");
  assert.ok(uploaded !== undefined && uploaded.uploads !== null);
  assert.deepEqual(uploaded.uploads.length, 2, "the upload's receipt and statements stay");
  assert.equal((await f.c.gradeNoteOf({ captureSha: d })).note !== null, true, "R76: a fetched receipt beside, the note again");
});

/* R92 (R085-3; WALK-085 F1): the member's browser-declared media type. */
test("R92: a two-line plain-text file uploaded with text/plain is profiled from text (the declared type is the profile's content type), and the type recorded as the uploader's declaration", async () => {
  const { c } = setup();
  const r = await c.uploadCapture({ bytes: te.encode("first line\nsecond line\n"), statement: STATEMENT, by: "m1", at: AT, type: "text/plain" });
  assert.equal(r.ok, true);
  assert.ok(r.ok === true && r.document !== undefined);
  const p = r.document.profile;
  assert.equal(p.profiled_from_text, true);
  /* the format registry has no plain-text entry (formats.mjs), so format is what it answers for text/plain: the same as a fetched .txt's */
  assert.deepEqual(p.format.signals.at(-1), 'content type "text/plain" matched no registered format', "format judged from the declared type");
  assert.deepEqual([p.source_content_type, p.declared_by], ["text/plain", "uploader"]);
  assert.ok(!/"transport"|"headers"/.test(JSON.stringify(r.document.capture)), "no header or transport recorded");
});

test("R92 (controls): the same bytes with no type profile as before; text/plain over bytes holding a NUL is not profiled from text; a non-text type is recorded as declared and profiles as without", async () => {
  const text = te.encode("first line\nsecond line\n");
  const noneFiled = await setup().c.uploadCapture({ bytes: text, statement: STATEMENT, by: "m1", at: AT });
  assert.ok(noneFiled.ok === true && noneFiled.document !== undefined);
  const none = noneFiled.document.profile;
  assert.equal(none.profiled_from_text, false);
  assert.equal(none.source_content_type, null);
  assert.equal("declared_by" in none, false, "without type, R86 unchanged");
  const nulFiled = await setup().c.uploadCapture({ bytes: new Uint8Array([97, 0, 98, 10]), statement: STATEMENT, by: "m1", at: AT, type: "text/plain" });
  assert.ok(nulFiled.ok === true && nulFiled.document !== undefined);
  const nul = nulFiled.document.profile;
  assert.equal(nul.profiled_from_text, false);
  assert.deepEqual([nul.source_content_type, nul.declared_by], ["text/plain", "uploader"], "recorded as declared");
  /* G131g: the one decode (`acquisition` R102, R120): a UTF-16 byte order mark reads as text, as a fetched file's does, so the upload
     is profiled from text exactly when `textTypeOf` says the bytes are text, never by a UTF-8-only rule of this module's own */
  const bom = new Uint8Array([0xff, 0xfe, 0x41, 10]);
  const viaBomFiled = await setup().c.uploadCapture({ bytes: bom, statement: STATEMENT, by: "m1", at: AT, type: "text/plain" });
  assert.ok(viaBomFiled.ok === true && viaBomFiled.document !== undefined);
  const viaBom = viaBomFiled.document.profile;
  assert.equal(textTypeOf({ bytes: bom, type: "text/plain" }), "text/plain", "acquisition decodes a byte order mark as text");
  assert.equal(viaBom.profiled_from_text, true, "an upload reads it as text too");
  const binary = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 2, 1, 1, 0]);
  const notTextFiled = await setup().c.uploadCapture({ bytes: binary, statement: STATEMENT, by: "m1", at: AT, type: "text/plain" });
  assert.ok(notTextFiled.ok === true && notTextFiled.document !== undefined);
  const notText = notTextFiled.document.profile;
  assert.equal(textTypeOf({ bytes: binary, type: "text/plain" }), null);
  assert.equal(notText.profiled_from_text, false, "bytes acquisition does not decode as text are not profiled from text");
  const otherFiled = await setup().c.uploadCapture({ bytes: text, statement: STATEMENT, by: "m1", at: AT, type: "application/octet-stream" });
  assert.ok(otherFiled.ok === true && otherFiled.document !== undefined);
  const other = otherFiled.document.profile;
  assert.equal(other.profiled_from_text, false);
  assert.deepEqual([other.source_content_type, other.declared_by], ["application/octet-stream", "uploader"]);
});

test("R92: a type that is not a string or is over 255 characters is the required-argument refusal naming it, writing nothing; 255 characters are admitted", async () => {
  const { c, state } = setup();
  const before = state();
  for (const type of [5, {}, ["text/plain"], true, "t".repeat(256)]) {
    const r = await c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, type });
    assert.ok(r.ok === false && "argument" in r);
    assert.deepEqual([r.ok, r.reason, r.argument, r.status], [false, "REQUIRED_ARGUMENT_MISSING", "type", 400], JSON.stringify(type).slice(0, 20));
  }
  assert.deepEqual(state(), before, "nothing written");
  assert.equal((await c.uploadCapture({ bytes: OK_BYTES, statement: STATEMENT, by: "m1", at: AT, type: "t".repeat(255) })).ok, true);
});

/* R93 (R085-31; K3528; walk-085-r5 D2; amends R92): with no declared type, a text extension in the name reads the bytes as text. */
test("R93: a two-line notes.md uploaded with no type is profiled from text, with no declaration recorded (the name is not the uploader's word)", async () => {
  const { c } = setup();
  const r = await c.uploadCapture({ bytes: te.encode("first line\nsecond line\n"), statement: STATEMENT, by: "m1", at: AT, name: "notes.md" });
  assert.equal(r.ok, true);
  assert.ok(r.ok === true && r.document !== undefined);
  const p = r.document.profile;
  assert.equal(p.profiled_from_text, true);
  assert.equal(p.source_content_type, null, "the name stands for the read, not a declared type");
  assert.equal("declared_by" in p, false, "no uploader declaration");
});

test("R93 (controls): the same bytes named notes.bin are profiled as R86 does; notes.md holding a NUL is not profiled from text; a declared type still wins over the name", async () => {
  const text = te.encode("first line\nsecond line\n");
  const binFiled = await setup().c.uploadCapture({ bytes: text, statement: STATEMENT, by: "m1", at: AT, name: "notes.bin" });
  assert.ok(binFiled.ok === true && binFiled.document !== undefined);
  const bin = binFiled.document.profile;
  assert.equal(bin.profiled_from_text, false, "no text extension, no text read");
  assert.equal(bin.source_content_type, null);
  assert.equal("declared_by" in bin, false);
  const nulFiled = await setup().c.uploadCapture({ bytes: new Uint8Array([97, 0, 98, 10]), statement: STATEMENT, by: "m1", at: AT, name: "notes.md" });
  assert.ok(nulFiled.ok === true && nulFiled.document !== undefined);
  const nul = nulFiled.document.profile;
  assert.equal(nul.profiled_from_text, false, "bytes holding a NUL are not text");
  const declaredFiled = await setup().c.uploadCapture({ bytes: text, statement: STATEMENT, by: "m1", at: AT, name: "notes.md", type: "application/octet-stream" });
  assert.ok(declaredFiled.ok === true && declaredFiled.document !== undefined);
  const declared = declaredFiled.document.profile;
  assert.equal(declared.profiled_from_text, false, "a declared non-text type is not overridden by the name");
  assert.deepEqual([declared.source_content_type, declared.declared_by], ["application/octet-stream", "uploader"]);
});
