/* docket: the member's read (R3), the required core (R9), reevaluation's registration (R13), the public reads (R5's
   signers, R14, R15) and the invariants (R16, R17, R19–R22), at the module's interface. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, world, file, prepare, post, fileAndPlace, filed, prepared, read, refused, V, MACHINE, CASE, SUBJECT, NOW, DAY, keyFor, sha, OUTCOME }
  from "./fixture.mjs";
import { DOCKET_CHECKS, DOCKET_TABLES, DOCKET_UNREADABLE, OUTWARD_ACT_WARNING, RESEND_INVITATION, CHECKPOINT_OFFER, RECEIPT_REASON,
         RECORD_STATES, CORE_KINDS, DOCKET_VOCABULARIES, SHELVES, ENTRY_KINDS, PROPOSALS, PRESSURE_KINDS, ATOM_MEDIA_TYPE, docketOps,
         docketAddress, feedAddress, feedHref }
  from "../../../src/docket/index.mjs";
import { renderFeed } from "../../../src/docket/feed.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { DocketRead, RecordView, InvitationAnswer, Invitation, MarksAnswer, MarksPage } from "../../../src/docket/index.mjs" */
/** @import { JsonValue } from "../../../src/record-core/index.mjs" */

const A = V("alice");

/** A value the test relies on being there; absent, the test fails. @template T @param {T | null | undefined} v @param {string} what
 *  @returns {T} */
function there(v, what) {
  assert.ok(v !== null && v !== undefined, `${what} is answered`);
  return v;
}
/** R3: the record entry `id` on the member's read; absent, the test fails. @param {DocketRead} d @param {string | null} id
 *  @returns {RecordView} */
function recordOf(d, id) {
  const e = d.entries.find((x) => x.shelf === "record" && x.entry === id);
  if (e === undefined || !("state" in e)) assert.fail(`record entry ${id} is on the read`);
  return e;
}
/** R8: the invitation answered; a refusal fails the test. @param {InvitationAnswer} r @returns {Invitation} */
function invited(r) {
  if (!r.ok) assert.fail(`the invitation was refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** R27: a page of marks; a refusal fails the test. @param {MarksAnswer} r @returns {MarksPage} */
function marksPage(r) {
  if (!r.ok) assert.fail(`the marks were not read: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
}
/** Whether `list` includes `v`, as `includes` reads it. @param {readonly unknown[]} list @param {unknown} v @returns {boolean} */
const holds = (list, v) => list.includes(v);
/** A public entry's JSON fields: the object, or `{}` for any other value. @param {JsonValue} v
 *  @returns {{readonly [field: string]: JsonValue | undefined}} */
const fieldsOf = (v) => (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {});
/** An object's own values. @param {object} v @returns {unknown[]} */
const valuesOf = (v) => Object.values(v);
/** A value's own entries, as `Object.entries(v || {})` reads them. @param {unknown} v @returns {[string, unknown][]} */
const entriesOf = (v) => Object.entries(v || {});
/** A list, as `Array.isArray` tells one. @typedef {readonly unknown[]} List */
/** Whether `v` is a list, as `Array.isArray` reads it. @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);

test("R3 docketOf: every entry on all three shelves, oldest first, each record entry's state, the core and a contesting entry's prompts", async () => {
  const w = seeded();
  const placed = await fileAndPlace(w);
  w.clock.now = NOW + 1000;
  const declined = filed(file(w)).entry;
  w.docket.docketDecline({ entry: declined, reason: "It contains redactions.", by: A, viewer: A });
  w.clock.now = NOW + 2000;
  const receipted = filed(file(w)).entry;
  await post(w, { kind: "receipt", entry: receipted, reason: "names a neighbour" });
  w.clock.now = NOW + 3000;
  const back = filed(file(w)).entry;
  w.docket.docketFile({ case: CASE, takesBack: back, reason: "wrong case", author: V("bob"), viewer: V("bob") });
  w.clock.now = NOW + 4000;
  const contesting = filed(file(w, { contests: true }));
  w.docket.docketPressure({ entry: contesting.entry, pressure: { kind: "legal", note: "A letter." }, author: V("bob"), viewer: V("bob") });
  const before = w.snapshot();
  const d = read(w.docket.docketOf({ case: CASE, viewer: V("bob") }));
  assert.deepEqual(w.snapshot(), before, "writes nothing");
  assert.equal(d.ok, true);
  const ats = d.entries.map((e) => e.at);
  assert.deepEqual(ats, [...ats].sort(), "oldest first");
  assert.deepEqual(new Set(d.entries.map((e) => e.shelf)), new Set(["record", "listed"]));
  /** @param {string | null} id @returns {RecordView} */
  const rec = (id) => recordOf(d, id);
  assert.equal(rec(placed.filed.entry).state, "placed");
  assert.deepEqual(rec(placed.filed.entry).public, { seq: 1, entry: `${CASE}#1` });
  assert.deepEqual(rec(declined).declined, { reason: "It contains redactions.", at: "2026-10-01T12:00:01Z" });
  assert.equal(rec(receipted).state, "receipted");
  assert.equal(rec(back).state, "taken-back");
  assert.equal(rec(contesting.entry).state, "pending");
  for (const e of d.entries.filter((x) => x.shelf === "record")) {
    assert.ok(holds(RECORD_STATES, "state" in e ? e.state : undefined));
    for (const k of ["proposed", "reason", "found_by", "contests", "pressure"]) assert.ok(k in e, `${k} answered`);
  }
  assert.deepEqual(rec(contesting.entry).pressure, { kind: "legal", note: "A letter.", at: "2026-10-01T12:00:04Z",
    by: { member: "bob", handle: "h_bob" } });
  assert.deepEqual(rec(contesting.entry).prompts, {
    reevaluation: { cause: "contested", case: CASE, edition: 1, entry: contesting.entry, since: "2026-10-01T12:00:04Z",
                    findings: [{ bundle_id: w.F1, sha: sha(w.F1) }, { bundle_id: w.F2, sha: sha(w.F2) }] },
    checkpoint: CHECKPOINT_OFFER });
  assert.equal(rec(placed.filed.entry).prompts, undefined, "a non-contesting entry carries no prompts");
  const pub = d.entries.filter((e) => e.shelf !== "record");
  const pr = await w.docket.docketPublic({ case: CASE });
  assert.deepEqual(pub.map(({ shelf: _s, at: _a, ...x }) => x), there(pr, "the public read").entries, "each public entry as R14 answers it");
  assert.deepEqual(d.core_due, w.docket.coreDue({ case: CASE, viewer: A }).items, "the core still due (R9)");
  assert.ok(d.core_due.some((i) => i.ref === contesting.entry));
  /* a viewer who does not see the project in full is answered as an absent case is */
  /** @param {{case?: unknown, [field: string]: unknown}} r @returns {{[field: string]: unknown}} */
  const strip = ({ case: _c, ...x }) => x;
  assert.deepEqual(strip(w.docket.docketOf({ case: CASE, viewer: V("dave") })), strip(w.docket.docketOf({ case: "CASE-2026-9999", viewer: V("bob") })));
  assert.equal(refused(w.docket.docketOf({ case: CASE, viewer: V("dave") })).reason, "NO_SUCH_CASE");
});

test("R9 coreDue: the subject's responses and statements and a live holder's responses, newer editions, undisclosed tensions; never outcomes; only to the manager", async () => {
  const w = seeded();
  w.publish(w.P, CASE, 2, [{ id: w.F1, role: "load_bearing" }, { id: w.F2, role: "supporting" }],
            { whatChanged: "Corrected the totals.", at: NOW + 500 });
  w.tensions.edition = 2;
  w.tensions.list = [{ case: CASE, edition: 2, member: w.F1, candidate: "CAND-1", state: "open" },
                     { case: CASE, edition: 2, member: w.F2, candidate: "CAND-2", state: "open" }];   /* F2 is supporting */
  const resp = filed(file(w)).entry;
  const stmt = filed(file(w, { kind: "statement", capture: w.swept.sha })).entry;
  const outcome = String(filed(file(w, OUTCOME)).entry);
  const reaction = String(filed(file(w, { kind: "reaction", from: { kind: "other", name: "A blog" } })).entry);
  await post(w, { kind: "standing-granted", edition: 1, holder: "The Tenants' Union", reason: "named in the case" });
  const holderResp = filed(file(w, { from: { kind: "holder", grant: 1 } })).entry;
  const holderStmt = String(filed(file(w, { kind: "statement", from: { kind: "holder", grant: 1 } })).entry);
  const before = w.snapshot();
  const due = w.docket.coreDue({ viewer: A });
  assert.deepEqual(w.snapshot(), before, "writes nothing");
  const refs = due.items.map((i) => `${i.kind}:${i.ref}`).sort();
  assert.deepEqual(refs, [`response:${resp}`, `statement:${stmt}`, `response:${holderResp}`, "edition:2", "tension:CAND-1"].sort());
  assert.ok(!refs.some((r) => r.includes(outcome) || r.includes(reaction) || r.includes(holderStmt)), "never an outcome, a reaction, or a holder's statement");
  for (const i of due.items) { assert.ok(holds(CORE_KINDS, i.kind)); assert.equal(i.case, CASE); assert.ok(i.since); }
  const ed = there(due.items.find((i) => i.kind === "edition"), "the edition item");
  assert.deepEqual([ed.edition, ed.what_changed, ed.since], [2, "Corrected the totals.", "2026-10-01T12:00:00Z"]);
  assert.equal(there(due.items.find((i) => i.ref === resp), "the response item").since, "2026-10-01T12:00:00Z");
  /* only the manager: bob, a joined member who does not own the project, and a machine are answered no case */
  assert.deepEqual(w.docket.coreDue({ viewer: V("bob") }).items, []);
  assert.deepEqual(w.docket.coreDue({ case: CASE, viewer: V("dave") }).items, []);
  assert.deepEqual(w.docket.coreDue({ viewer: MACHINE }).items, []);
  assert.deepEqual(w.docket.coreDue({ case: CASE, viewer: A }).items, due.items, "one case when named");
  /* each leaves when done: placed, declined, receipted; the edition entry; the disclosure */
  await post(w, { kind: "response", entry: resp });
  w.docket.docketDecline({ entry: stmt, reason: "It contains redactions.", by: A, viewer: A });
  await post(w, { kind: "receipt", entry: holderResp, reason: "names a neighbour" });
  await post(w, { kind: "edition", edition: 2 });
  await post(w, { kind: "disclosure", edition: 2, candidate: "CAND-1" });
  assert.deepEqual(w.docket.coreDue({ viewer: A }).items, []);
  /* a withdrawal is core by being itself a listed entry (R12): nothing about it is due */
  await post(w, { kind: "withdrawal", edition: 1, reason: "r" });
  assert.deepEqual(w.docket.coreDue({ viewer: A }).items, []);
});

test("R13 at start the docket fills reevaluation's registration once, and both functions page as R30 reads them", async () => {
  const w = seeded();
  assert.equal(w.reeval.registrations.length, 1);
  assert.equal(there(w.reeval.registrations[0], "the registration").module, "docket");
  assert.deepEqual(w.docket.start(), { ok: true, module: "docket" }, "the answer is kept");
  assert.equal(w.reeval.registrations.length, 1, "once");
  const { withdrawals, contested } = there(w.reeval.registrations[0], "the registration").fns;
  assert.deepEqual(withdrawals({}), { withdrawals: [], cursor: null });
  w.publish(w.P, CASE, 2, [{ id: w.F1, role: "load_bearing", sha: "a".repeat(64) }]);
  const c1 = filed(file(w, { contests: true })).entry;
  const c2 = filed(file(w, { contests: true, edition: 2 })).entry;
  file(w);
  await post(w, { kind: "withdrawal", edition: 1, reason: "Edition 1 overstated." });
  w.clock.now = NOW + DAY;
  await post(w, { kind: "withdrawal", edition: "all", reason: "None of it stands." });
  const all = withdrawals({});
  assert.deepEqual(all.withdrawals, [
    { case: CASE, project: w.P, editions: [1], findings: [{ bundle_id: w.F1, sha: sha(w.F1), edition: 1 }, { bundle_id: w.F2, sha: sha(w.F2), edition: 1 }],
      at: "2026-10-01T12:00:00Z", seq: 1, entry: `${CASE}#1` },
    { case: CASE, project: w.P, editions: [2], findings: [{ bundle_id: w.F1, sha: "a".repeat(64), edition: 2 }],
      at: "2026-10-02T12:00:00Z", seq: 2, entry: `${CASE}#2` }]);
  assert.equal(all.cursor, null);
  const p1 = withdrawals({ limit: 1 });
  assert.deepEqual([p1.withdrawals.length, p1.cursor], [1, `${CASE}#1`]);
  assert.deepEqual(withdrawals({ after: p1.cursor, limit: 1 }).withdrawals.map((x) => x.seq), [2]);
  const con = contested({});
  assert.deepEqual(con.contested.map((x) => x.entry), [c1, c2].sort());
  const one = con.contested.find((x) => x.entry === c2);
  assert.deepEqual(one, { case: CASE, edition: 2, findings: [{ bundle_id: w.F1, sha: "a".repeat(64) }], at: "2026-10-01T12:00:00Z", entry: c2 });
  const q = contested({ limit: 1 });
  assert.equal(q.contested.length, 1);
  assert.deepEqual(contested({ after: q.cursor }).contested.map((x) => x.entry), [[c1, c2].sort()[1]]);
  assert.equal(contested({ after: q.cursor }).cursor, null);
  /* the post's telling, after the commit */
  w.reeval.throws = true;
  w.publish(w.P, CASE, 3, [{ id: w.F1, role: "load_bearing" }]);
  const r = await post(w, { kind: "withdrawal", edition: 3, reason: "r" });
  assert.equal(r.ok, true, "a throw in reevaluation never undoes the withdrawal");
  assert.equal(there(w.docket.withdrawalOf({ case: CASE, edition: 3 }), "the withdrawal").seq, r.seq);
});

test("R5 docketSigners: each key that signed a public entry, with the instant it first did, naming no member", async () => {
  const w = seeded();
  assert.deepEqual(w.docket.docketSigners(), []);
  w.join(w.P, "bob", "joined", true);
  await post(w, { kind: "standing-granted", edition: 1, holder: "Union A", reason: "x" });
  w.clock.now = NOW + DAY;
  await post(w, { kind: "standing-granted", edition: 1, holder: "Union B", reason: "y" }, "bob");
  await post(w, { kind: "standing-granted", edition: 1, holder: "Union C", reason: "z" });
  const before = w.snapshot();
  assert.deepEqual(w.docket.docketSigners(), [{ keyB64: keyFor("alice").b64, first_signed: "2026-10-01T12:00:00Z" },
                                              { keyB64: keyFor("bob").b64, first_signed: "2026-10-02T12:00:00Z" }]);
  assert.deepEqual(w.snapshot(), before);
});

test("R14 docketPublic and lastEntryOf: public entries oldest first, each with its JSON, signature and instant, taken-back marked, listed bytes by hash, last_entry; null for no ratified edition; never the record shelf", async () => {
  const w = seeded();
  assert.equal(await w.docket.docketPublic({ case: "CASE-2026-9999" }), null);
  w.st.sql.exec(`INSERT INTO cases (case_id, project_id, opened) VALUES ('CASE-2026-0202', ?, 't')`, w.P);
  assert.equal(await w.docket.docketPublic({ case: "CASE-2026-0202" }), null, "no ratified edition answers as absent");
  const empty = there(await w.docket.docketPublic({ case: CASE }), "the public read");
  assert.deepEqual([empty.entries, empty.captures, empty.last_entry], [[], {}, null]);
  const listed = await fileAndPlace(w);
  w.clock.now = NOW + DAY;
  await fileAndPlace(w, { kind: "reaction", from: { kind: "other", name: "The Daily Example" }, capture: w.swept.sha }, { summary: "A column." });
  const rec = filed(file(w, { proposed: "record", reason: "for us only" }));
  await post(w, { kind: "receipt", entry: filed(file(w, { capture: w.bare.sha })).entry, reason: "names a neighbour" });
  w.clock.now = NOW + 2 * DAY;
  await post(w, { kind: "take-back", edition: 1, takesBack: 1, reason: "placed twice" });
  const before = w.snapshot();
  const pub = there(await w.docket.docketPublic({ case: CASE }), "the public read");
  assert.deepEqual(w.snapshot(), before, "writes nothing");
  assert.deepEqual(pub.entries.map((e) => e.seq), [1, 2, 3, 4]);
  for (const e of pub.entries) {
    assert.equal(sha(e.json), e.digest);
    assert.deepEqual(JSON.parse(e.json), e.fields);
    assert.match(e.signature, /^-----BEGIN SSH SIGNATURE-----/);
    assert.ok(e.published_at);
  }
  assert.deepEqual(there(pub.entries[0], "the first entry").taken_back, { seq: 4, date: "2026-10-03" });
  assert.deepEqual(Object.keys(pub.captures), [w.cap.sha], "bytes only for a listed entry's capture: never a reaction's or a receipt's");
  assert.deepEqual(Buffer.from(there(pub.captures[w.cap.sha], "the capture's bytes"), "base64"), w.cap.bytes);
  assert.equal(pub.last_entry, "2026-10-03");
  const text = JSON.stringify(pub);
  assert.ok(!text.includes(String(rec.entry)) && !text.includes("for us only") && !text.includes('"record"'), "the record shelf never appears");
  /* R14 (K1276): lastEntryOf is the same date, answered synchronously, viewer-free, with no capture's bytes read */
  const gets = w.evidence.gets.length;
  const snap = w.snapshot();
  const last = w.docket.lastEntryOf({ case: CASE });
  assert.equal(typeof last, "string", "synchronous: a value, not a promise");
  assert.equal(last, pub.last_entry);
  assert.equal(w.evidence.gets.length, gets, "no capture's bytes read");
  assert.deepEqual(w.snapshot(), snap, "writes nothing");
  assert.equal(w.docket.lastEntryOf({ case: "CASE-2026-9999" }), null);
  assert.equal(w.docket.lastEntryOf({ case: null }), null);
  assert.equal(seeded().docket.lastEntryOf({ case: CASE }), null, "a case with no public entry");
  /* bytes the evidence store cannot answer are named, never invented */
  w.evidence.m.clear();
  const unread = there(await w.docket.docketPublic({ case: CASE }), "the public read");
  assert.equal(unread.captures[w.cap.sha], null);
  assert.equal("captures_unread" in unread, false, "R24's exact form: an unread capture is null, and no other key says so");
  assert.ok(listed.posted.ok);
});

test("R15 docketFeed: an Atom 1.0 feed of the same entries, newest first, updated at the last entry; null for no ratified edition; reading it writes nothing", async () => {
  const w = seeded();
  assert.equal(await w.docket.docketFeed({ case: "CASE-2026-9999" }), null);
  const emptyFeed = there(await w.docket.docketFeed({ case: CASE }), "the feed");
  assert.match(emptyFeed, /<updated>2026-10-01T12:00:00Z<\/updated>/, "with no entry, the latest edition's ratification");
  assert.equal((emptyFeed.match(/<entry>/g) || []).length, 0);
  await fileAndPlace(w);
  w.clock.now = NOW + DAY;
  await post(w, { kind: "take-back", edition: 1, takesBack: 1, reason: "placed twice" });
  const before = w.snapshot();
  const gets = w.evidence.gets.length;
  const feed = there(await w.docket.docketFeed({ case: CASE }), "the feed");
  assert.deepEqual(w.snapshot(), before, "every table byte-identical");
  assert.equal(w.evidence.gets.length, gets, "and nothing fetched");
  assert.ok(feed.startsWith(`<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">`));
  for (const tag of ["id", "title", "updated", "author"]) assert.match(feed, new RegExp(`^  <${tag}>`, "m"), `feed has ${tag} (RFC 4287 §4.1.1)`);
  assert.match(feed, /^  <updated>2026-10-02T12:00:00Z<\/updated>$/m, "updated is the last entry's");
  const ids = [...feed.matchAll(/<id>urn:civicos:docket:test-group:CASE-2026-0101:(\d+)<\/id>/g)].map((m) => Number(m[1]));
  assert.deepEqual(ids, [2, 1], "newest first");
  assert.equal((feed.match(/<link rel="alternate" type="application\/json" href="\?op=docketpublic&amp;case=CASE-2026-0101"\/>/g) || []).length, 3,
               "the feed and each entry link to the case's docket");
  assert.match(feed, /#1 response, edition 1, taken back/);
  const pub = there(await w.docket.docketPublic({ case: CASE }), "the public read");
  for (const e of pub.entries) assert.ok(feed.includes(e.json.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&apos;")), "each entry carries its signed JSON");
  assert.equal(ATOM_MEDIA_TYPE, "application/atom+xml");
  assert.equal(DOCKET_UNREADABLE, word("docket.read_publisher_docket"));
  /* pure: the same entries render the same bytes */
  assert.equal(renderFeed({ case: CASE, group: "test-group", entries: pub.entries }, undefined), feed);
});

test("R16 one way: a public entry is never altered or deleted; a bundle purge leaves the docket standing; only the whole-store purge clears it", async () => {
  const w = seeded();
  await fileAndPlace(w);
  file(w);
  w.docket.docketPressure({ entry: filed(file(w)).entry, pressure: { kind: "other" }, author: V("bob"), viewer: V("bob") });
  const snap = () => w.snapshot("docket_");
  const before = snap();
  /* later acts append; none rewrites */
  await post(w, { kind: "take-back", edition: 1, takesBack: 1, reason: "placed twice" });
  const after = snap();
  assert.ok(there(after.docket_entries, "the entries table").startsWith(there(before.docket_entries, "the entries table").slice(0, -1)), "the first entry's row is unchanged");
  assert.deepEqual(DOCKET_TABLES, ["docket_record", "docket_marks", "docket_entries"]);
  /** @param {{bundleId?: string | null}} opts */
  const purge = (opts) => {
    for (let i = 0; i < 80; i++) {
      try { return w.record.purge(opts); }
      catch (e) {
        const m = /no such table: (\w+)/.exec(String(typeof e === "object" && e !== null && "message" in e ? e.message : e));
        if (!m) throw e;
        w.st.db.exec(`CREATE TABLE ${m[1]} (bundle_id TEXT, project_id TEXT, project TEXT, case_id TEXT)`);
      }
    }
    throw new Error("purge: too many missing tables");
  };
  purge({ bundleId: w.P });
  purge({ bundleId: w.F1 });
  assert.deepEqual(snap(), after, "a bundle purge leaves every docket row");
  purge({});
  for (const t of DOCKET_TABLES) assert.equal(w.count(t), 0, `${t} cleared by the whole-store purge`);
});

test("R17 no docket act writes a bundle, a basis leg, an edge, a state, a strength or a grade", async () => {
  const w = seeded();
  const others = () => { const s = w.snapshot(); for (const k of Object.keys(s)) if (k.startsWith("docket_") || k === "minted_ids") delete s[k]; return s; };
  const before = others();
  const f = filed(file(w, { contests: true }));
  w.docket.docketPressure({ entry: f.entry, pressure: { kind: "legal" }, author: V("bob"), viewer: V("bob") });
  await post(w, { kind: "response", entry: f.entry });
  w.docket.docketDecline({ entry: filed(file(w)).entry, reason: "redactions", by: A, viewer: A });
  await post(w, { kind: "standing-granted", edition: 1, holder: "A union", reason: "named" });
  await post(w, { kind: "withdrawal", edition: "all", reason: "None of it stands." });
  w.docket.docketOf({ case: CASE, viewer: A });
  w.docket.coreDue({ viewer: A });
  await w.docket.docketPublic({ case: CASE });
  await w.docket.docketFeed({ case: CASE });
  assert.deepEqual(others(), before, "every other module's table (bundles, files, history, manifest, published rows) byte-identical");
});

test("R19 no sealed, confidential or redacted public entry exists: every public entry is whole, its shelf public, its kind one of R6's", async () => {
  const w = seeded();
  await fileAndPlace(w);
  await post(w, { kind: "receipt", entry: filed(file(w)).entry, reason: "names a neighbour" });
  const pub = there(await w.docket.docketPublic({ case: CASE }), "the public read");
  for (const e of pub.entries) {
    assert.ok(holds(["listed", "reactions"], fieldsOf(e.fields).shelf));
    assert.ok(holds(ENTRY_KINDS, fieldsOf(e.fields).kind));
    for (const k of Object.keys(fieldsOf(e.fields))) assert.ok(!/seal|confidential|redact|private_text/.test(k), `no ${k}`);
  }
  const receipt = fieldsOf(there(pub.entries[1], "the receipt").fields);
  assert.equal(String(receipt.reason).startsWith(RECEIPT_REASON), true, "a receipt says why it carries no text");
  assert.equal(receipt.capture, undefined);
});

test("R20 no outbound call and nothing pushed; no public answer names a member", async () => {
  const w = seeded();
  /** @type {unknown[][]} */
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (...a) => { calls.push(a); throw new Error("no network here"); };
  try {
    w.join(w.P, "bob", "joined", true);
    const f = filed(file(w, { contests: true }));
    w.docket.docketPressure({ entry: f.entry, pressure: { kind: "legal" }, author: V("bob"), viewer: V("bob") });
    await post(w, { kind: "response", entry: f.entry });
    await post(w, { kind: "standing-granted", edition: 1, holder: "A union", reason: "named" }, "bob");
    await post(w, { kind: "receipt", entry: filed(file(w)).entry, reason: "names a neighbour" });
    await post(w, { kind: "withdrawal", edition: 1, reason: "r" });
    w.docket.docketInvitation({ entry: f.entry, viewer: A });
    const answers = [await w.docket.docketPublic({ case: CASE }), await w.docket.docketFeed({ case: CASE }), w.docket.docketSigners(),
                     w.docket.withdrawalOf({ case: CASE, edition: 1 }), there(w.reeval.registrations[0], "the registration").fns.withdrawals({}),
                     there(w.reeval.registrations[0], "the registration").fns.contested({})];
    const text = JSON.stringify(answers.slice(0, 4));
    for (const m of ["alice", "bob", "carol", "dave", "member:", "h_alice", "Cover "]) assert.ok(!text.includes(m), `no public answer names ${m}`);
  } finally { globalThis.fetch = real; }
  assert.deepEqual(calls, [], "no outbound call");
});

test("R21 no place is named in the module's outward text", () => {
  const outward = [OUTWARD_ACT_WARNING.meaning, RESEND_INVITATION.meaning, DOCKET_UNREADABLE, RECEIPT_REASON,
                   ...Object.values(DOCKET_CHECKS).map((r) => r.translation), ...Object.values(DOCKET_VOCABULARIES).flat(),
                   renderFeed({ case: CASE, group: "g", entries: [] }, "2026-10-01T00:00:00Z")];
  for (const t of outward)
    assert.doesNotMatch(t, /oakland|alameda|california|\bcity of\b|county of|san francisco/i, `no place in: ${t.slice(0, 60)}`);
});

test("R22 each refusal code is a row of this module's own table, one new family; NO_SUCH_CASE is the shared answer, with none", () => {
  const codes = Object.keys(DOCKET_CHECKS);
  assert.deepEqual(codes.sort(), ["DOCKET_ALREADY_WITHDRAWN", "DOCKET_ENTRY_SETTLED", "DOCKET_KIND_UNKNOWN", "DOCKET_NOT_ATTRIBUTED",
    "DOCKET_NOT_A_PARTICIPANT", "DOCKET_NOT_THE_MANAGER", "DOCKET_NOT_THE_SUBJECT", "DOCKET_NO_ARCHIVE_COPY", "DOCKET_NO_CAPTURE",
    "DOCKET_NO_EDITION", "DOCKET_NO_GROUP_SLUG", "DOCKET_NO_REASON", "DOCKET_NO_STANDING", "DOCKET_NO_SUMMARY", "DOCKET_SIGNATURE_REFUSED",
    "DOCKET_STALE", "DOCKET_TAKE_BACK_FINAL", "DOCKET_WARNING_NOT_ACKNOWLEDGED", "DOCKET_WITHDRAWAL_FINAL", "DOCKET_WRONG_SHELF",
    "MACHINE_CANNOT_FILE_DOCKET", "MACHINE_CANNOT_MARK_DOCKET_PRESSURE", "MACHINE_CANNOT_PLACE_DOCKET", "NO_SUCH_DOCKET_ENTRY",
    "DOCKET_PRESSURE_MARKED", "DOCKET_PRESSURE_REFUSED", "DOCKET_ORDER_UNREADABLE", "DOCKET_NOTHING_SEALED",
    "DOCKET_OUTCOME_UNREADABLE"].sort());
  const checks = Object.values(DOCKET_CHECKS).map((r) => r.check);
  assert.equal(new Set(checks).size, checks.length, "one row per code");
  for (const c of checks) assert.match(c, /^C-129\.\d+$/, "one family");
  assert.deepEqual(checks.map((c) => Number(c.split(".")[1])).sort((a, b) => a - b), codes.map((_, i) => i + 1));
  for (const r of Object.values(DOCKET_CHECKS)) {
    assert.match(r.where, /^src\/docket\/index\.mjs [#\w]+ > is-docket-[a-z]+$/);
    assert.ok(r.translation.length > 20);
  }
  assert.equal("NO_SUCH_CASE" in DOCKET_CHECKS, false);
});

test("R22 no code of this module's table is a code another module's table holds (one code, one row; K1291, K1331)", async () => {
  /* every DEC-49 table any other product module exports (a `*_CHECKS` export, flat `{code: row}` or by family
     `{FAMILY: {code: row}}`), read through its exports */
  const src = fileURLToPath(new URL("../../../src/", import.meta.url));
  const files = readdirSync(src, { recursive: true }).map(String)
    .filter((f) => f.endsWith(".mjs") && !f.startsWith(`docket${sep}`) && /export[^\n]*_CHECKS/.test(readFileSync(join(src, f), "utf8")));
  /** @param {unknown} v @returns {v is {check: string}} */
  const isRow = (v) => typeof v === "object" && v !== null && "check" in v && typeof v.check === "string";
  /** @type {Map<string, string>} */
  const held = new Map(/** @type {[string, string][]} */ ([]));
  for (const f of files) {
    /** @type {{readonly [name: string]: unknown}} */
    const ns = await import(pathToFileURL(join(src, f)).href);
    for (const [name, table] of Object.entries(ns)) {
      if (!name.endsWith("_CHECKS") || !table || typeof table !== "object" || table === DOCKET_CHECKS) continue;
      const rows = valuesOf(table).every((v) => isRow(v) || !v || typeof v !== "object") ? [table] : valuesOf(table);
      for (const t of rows) for (const [code, row] of entriesOf(t))
        if (isRow(row) && !/^C-129\./.test(row.check)) held.set(code, `${f} ${name} ${row.check}`);
    }
  }
  assert.ok(held.size > 500, `the other tables were read (${held.size} codes)`);
  assert.ok(held.has("PRESSURE_MARKED") && held.has("PRESSURE_REFUSED") && held.has("MACHINE_CANNOT_MARK_PRESSURE"),
            "negative control: action-grammar's pressure codes, which docket once shared, are seen");
  for (const code of Object.keys(DOCKET_CHECKS)) assert.equal(held.get(code), undefined, `${code} is held by another module's table`);
  assert.deepEqual([DOCKET_CHECKS.DOCKET_PRESSURE_MARKED.check, DOCKET_CHECKS.DOCKET_PRESSURE_REFUSED.check], ["C-129.12", "C-129.13"],
                   "the two rows keep their numbers (N533)");
});

test("R23 every address the module answers is the house form `op=…` with no `?`; inside the feed each href is `?op=…`, resolving against the feed's own address", async () => {
  const w = seeded();
  const ODD = "CASE-2026-0303 a&b=c?#";   /* a case id the query must encode */
  w.publish(w.P, ODD, 1, [{ id: w.F1, role: "load_bearing" }]);
  for (const c of [CASE, ODD]) {
    const q = `case=${encodeURIComponent(c)}`;
    assert.equal(docketAddress(c), `op=docketpublic&${q}`);
    assert.equal(feedAddress(c), `op=docketfeed&${q}`);
    assert.equal(new URLSearchParams(docketAddress(c)).get("case"), c, "the case reads back from the address");
  }
  await fileAndPlace(w);
  const rec = filed(file(w)).entry;
  await post(w, { kind: "receipt", entry: rec, reason: "names a neighbour" });
  /* every address in every answer, found by walking each answer whole: an `op=` value anywhere */
  /** @type {string[]} */
  const found = [];
  /** @param {unknown} v @returns {void} */
  const walk = (v) => {
    if (typeof v === "string") { if (/(^|[?&])op=/.test(v) && !v.includes("<")) found.push(v); }
    else if (isList(v)) v.forEach(walk);
    else if (v && typeof v === "object") valuesOf(v).forEach(walk);
  };
  const answers = [await w.docket.docketPublic({ case: CASE }), await w.docket.docketPublic({ case: ODD }),
                   w.docket.docketInvitation({ entry: rec, viewer: A }), w.docket.docketOf({ case: CASE, viewer: A }),
                   w.docket.coreDue({ viewer: A }), w.docket.withdrawalOf({ case: CASE, edition: 1 }),
                   there(w.reeval.registrations[0], "the registration").fns.withdrawals({}),
                   there(w.reeval.registrations[0], "the registration").fns.contested({}), w.docket.docketSigners()];
  answers.forEach(walk);
  assert.deepEqual(found.sort(), [feedAddress(CASE), feedAddress(ODD), docketAddress(CASE)].sort(),
                   "the feed's address (R14) and the invitation's docket (R8), and no other");
  for (const a of found) assert.match(a, /^op=docket(public|feed)&case=[^?#&]+$/, `${a}: the query alone, no leading ?`);
  assert.equal(there(await w.docket.docketPublic({ case: CASE }), "the public read").feed, feedAddress(CASE));
  assert.equal(invited(w.docket.docketInvitation({ entry: rec, viewer: A })).invitation.docket, docketAddress(CASE));
  /* negative control: the walk sees an address written with a leading ? */
  /** @type {string[]} */
  const bad = [];
  ((v) => { const f = found.length; walk(v); bad.push(...found.splice(f)); })({ feed: `?${feedAddress(CASE)}` });
  assert.ok(bad.length === 1 && !/^op=/.test(String(bad[0])), "a `?op=` address is found and is not the house form");
  /* inside the feed: every href is `?op=…`, and resolves against the feed's own address to the house-form address */
  for (const c of [CASE, ODD]) {
    const feed = there(await w.docket.docketFeed({ case: c }), "the feed");
    const hrefs = [...feed.matchAll(/href="([^"]*)"/g)].map((m) => String(m[1]).replace(/&amp;/g, "&").replace(/&quot;/g, '"'));
    assert.ok(hrefs.length >= 2, "the self link and the docket link");
    const base = new URL(`https://group.example/pub?${feedAddress(c)}`);
    for (const h of hrefs) {
      assert.match(h, /^\?op=docket(public|feed)&case=/, `${h}: a query-only relative reference (RFC 3986 §4.2)`);
      const u = new URL(h, base);
      assert.equal(`${u.origin}${u.pathname}`, "https://group.example/pub", "it resolves on the feed's own path");
      assert.ok([docketAddress(c), feedAddress(c)].includes(u.search.slice(1)), "to the house-form address");
      assert.equal(u.searchParams.get("case"), c);
    }
    assert.ok(hrefs.includes(feedHref(feedAddress(c))), "rel=self is the feed's own address");
    assert.ok(hrefs.includes(feedHref(docketAddress(c))), "the entries link to the case's docket");
  }
  /* negative control: a bare house-form href would resolve to another path, which the check above refuses */
  const bare = new URL(docketAddress(CASE), new URL(`https://group.example/pub?${feedAddress(CASE)}`));
  assert.notEqual(`${bare.origin}${bare.pathname}`, "https://group.example/pub");
});

test("R6 R1 R2 R4 the vocabularies and the ops map pass a call's fields through, the stamps from the query only", async () => {
  assert.deepEqual(DOCKET_VOCABULARIES, { docket_shelves: SHELVES, docket_entry_kinds: ENTRY_KINDS, docket_proposals: PROPOSALS,
                                          docket_pressure_kinds: PRESSURE_KINDS });
  const w = seeded();
  /** @param {{[field: string]: string}} q @returns {URL} */
  const url = (q) => new URL(`https://x/?${new URLSearchParams(q)}`);
  /** @param {{[field: string]: string}} q @param {unknown} [body] */
  const ops = (q, body) => docketOps(w.docket, url(q), body);
  const f = filed(ops({ author: "member:bob", viewer: "member:bob" },
                { case: CASE, edition: 1, kind: "response", from: { kind: "subject", entity: SUBJECT }, capture: w.cap.sha, proposed: "both",
                  reason: "r", author: "member:alice" }).docketfile());
  assert.equal(f.ok, true);
  const filedEntry = read(w.docket.docketOf({ case: CASE, viewer: A })).entries.find((e) => e.entry === f.entry);
  if (filedEntry === undefined || !("author" in filedEntry)) assert.fail("the filed entry is on the read");
  assert.equal(filedEntry.author, "bob", "the stamp, never the body");
  const fromQuery = filed(ops({ author: "member:bob", viewer: "member:bob", case: CASE, edition: "1", kind: "response",
                          from: JSON.stringify({ kind: "subject", entity: SUBJECT }), capture: w.cap.sha, proposed: "record", reason: "r" }).docketfile());
  assert.equal(fromQuery.ok, true);
  const p = prepared(ops({ by: A, viewer: A }, { case: CASE, kind: "response", entry: f.entry, shelf: "listed" }).docketprepare());
  assert.equal(p.ok, true);
  assert.equal(ops({ viewer: A, case: CASE }).docket().ok, true);
  assert.equal(typeof ops({ by: A, viewer: A }, { digest: p.digest, signature: "x", acknowledged: true }).docketpost === "function", true);
  assert.equal(refused(await ops({ by: A, viewer: A }, { digest: p.digest, signature: "x", acknowledged: true }).docketpost()).reason, "DOCKET_SIGNATURE_REFUSED");
  assert.equal(ops({ author: "member:bob", viewer: "member:bob" }, { entry: fromQuery.entry, pressure: { kind: "other" } }).docketpressure().ok, true);
  assert.equal(ops({ by: A, viewer: A }, { entry: fromQuery.entry, reason: "redactions" }).docketdecline().ok, true);
  assert.equal(refused(ops({ viewer: A, entry: String(fromQuery.entry) }).docketinvitation()).reason, "NO_SUCH_DOCKET_ENTRY");
  /* the ops map is the module's own declaration (K3268): the seven ops the exercise above drove, each a handler */
  const declared = ops({});
  assert.equal(Object.keys(declared).length, 7);
  for (const [name, handler] of Object.entries(declared)) assert.equal(typeof handler, "function", `${name} is a handler`);
});

test("R30 (T51; DEC-340) docketOf answers each pressure mark with who made it; the plane-level reads still name no member", () => {
  const w = seeded();
  const marked = filed(file(w)).entry, plain = filed(file(w)).entry;
  w.docket.docketPressure({ entry: marked, pressure: { kind: "legal", note: "Counsel wrote." }, author: V("bob"), viewer: V("bob") });
  for (const viewer of [A, V("bob")]) {
    const d = read(w.docket.docketOf({ case: CASE, viewer }));
    /** @param {string | null} id @returns {RecordView} */
    const rec = (id) => recordOf(d, id);
    assert.deepEqual(rec(marked).pressure, { kind: "legal", note: "Counsel wrote.", at: "2026-10-01T12:00:00Z",
                                            by: { member: "bob", handle: "h_bob" } }, "a participant is told who marked it");
    assert.equal(rec(plain).pressure, null, "control: an unmarked entry has no mark");
  }
  /* control: a viewer who does not see the project in full is told nothing */
  assert.equal(refused(w.docket.docketOf({ case: CASE, viewer: V("dave") })).reason, "NO_SUCH_CASE");
  /* control: R27's reads still name no member */
  const flat = JSON.stringify([w.docket.docketPressureMarks({}), w.docket.docketPressureOf({ entry: marked, viewer: A })]);
  assert.doesNotMatch(flat, /bob|"by"/);
  assert.ok(marksPage(w.docket.docketPressureMarks({})).marks.every((m) => !("by" in m)));
});

test("R30 (T51; DEC-340) a mark whose author is no longer a member answers by null; the mark itself is kept", () => {
  const w = seeded();
  w.member("erin", { role: "admin" });
  const marked = filed(file(w)).entry;
  w.docket.docketPressure({ entry: marked, pressure: { kind: "legal", note: "Counsel wrote." }, author: V("bob"), viewer: V("bob") });
  const markOf = () => there(recordOf(read(w.docket.docketOf({ case: CASE, viewer: A })), marked).pressure, "the mark");
  /* control: while bob is a member, the mark names her */
  assert.deepEqual(markOf().by, { member: "bob", handle: "h_bob" }, "a member's mark names her");
  /* bob is revoked by membership's own act; the mark stays, its author no longer a member */
  assert.equal(w.membership.memberSet({ memberId: "bob", status: "revoked", by: "erin" }).ok, true);
  assert.equal(markOf().by, null, "by is null for a mark whose author is not a member");
  assert.equal(markOf().kind, "legal", "the mark itself is kept");
});
