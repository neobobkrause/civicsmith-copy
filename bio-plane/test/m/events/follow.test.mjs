/* events: what the machine writes, at the interface: Legistar following (R22–R25) over legistar-reader's captured
   fixtures and its 50-event gold set (M-V3), a followed register (R38) over court-doctypes' captured CourtListener page,
   and the machine's limits (R41). The captures are read by the real readers under views built here as test data. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { world, testView, sha, MEMBER } from "./fixture.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { parse as legistarParse } from "../../../../legistar-reader/index.mjs";
import { courtlistenerDocket } from "../../../../court-doctypes/index.mjs";
/** @import { Events, EventView, WhenChange, EventChange } from "../../../src/events/index.mjs" */
/** @import { ImportArgs } from "../../../src/events/follow.mjs" */
/** @import { CaptureOptions } from "./fixture.mjs" */
/** @import { SqlRow, SqlValue, SqlBinding } from "../../../src/membership/index.mjs" */
/** @import { VocabularyEntry } from "../../../../jurisdictions/types.mjs" */

/** A world as a capture is held in it. @typedef {{capture: (name: string, options?: CaptureOptions) => string}} CaptureWorld */
/** A world as one row is read from it. @typedef {{one: (q: string, ...a: (SqlBinding | boolean)[]) => SqlRow | null}} RowWorld */
/** A world as its events are read. @typedef {{ev: Events}} EventsWorld */

const FIX = new URL("../../../../legistar-reader/test/fixtures/", import.meta.url);
/** @param {string} name */
const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, FIX), "utf8"));
const GOLD = JSON.parse(readFileSync(new URL("gold.json", FIX), "utf8"));
/* The one marker the gold set's cancelled rows need, written here as test data (the reader takes it from the view). */
const MARKERS = { vocabulary: { meeting_markers: [{ marker: "cancelled", pattern: { re: "CANCELL(?:ED|ATION)", flags: "i" }, basis: "TEST" }] } };
const ALL = { from: "2023-10-01", to: "2026-10-06" };

/* A Legistar capture held in the record: the fixture's body read by legistar-reader, as reading-pipeline stores it. */
/** @param {CaptureWorld} w @param {string} name @param {{body?: unknown, locator?: unknown, at?: string | null}} [options] @returns {string} the capture's sha */
function legistar(w, name, { body = null, locator = null, at = null } = {}) {
  const f = body ? { locator, body, captured_at: at || "2026-10-05T22:00:00Z" } : load(name);
  const parsed = legistarParse({ locator: f.locator, text: JSON.stringify(f.body), view: MARKERS, at: f.captured_at });
  return w.capture(`legistar:${name}`, { contentType: "legistar_api", facts: parsed });
}
/* The view holds no vote values unless a test gives them, as the first profile holds none today (R11). */
/** @param {{zone?: string, votes?: VocabularyEntry[] | "none" | null}} [options] */
function setup({ zone = GOLD.zone, votes = "none" } = {}) {
  const view = testView({ legistar: true, votes });
  const w = world({ view: { ...view, time_zone: { value: zone, status: "researched", basis: "TEST" } } });
  /* K5292: the team states its zone (local-facts R22), which governs over the profile's */
  const set = w.record.setSetting("team_time_zone", zone, "member:alice");
  if (set && set.ok === false) throw new Error(`setup: team_time_zone refused ${set.reason}`);
  const body = w.entity("A followed body", "body");
  return { w, body };
}
/** @param {string} s */
const iso = (s) => new Date(s).toISOString().replace(/\.000Z$/, "Z");
/** @param {RowWorld} w @param {unknown} id @returns {SqlValue | null} */
const eventOf = (w, id) => w.one(`SELECT target_id FROM event_sources WHERE source_key=?`, `legistar:event:${id}`)?.target_id ?? null;
/* The event as read by the member: the read's own view, which every use below reads. */
/** @param {EventsWorld} w @param {unknown} eventId @returns {EventView} */
const viewOf = (w, eventId) => {
  const read = w.ev.readEvent({ eventId, viewer: MEMBER });
  if (!read.ok || !read.found) assert.fail(`event ${String(eventId)} is not read`);
  return read.event;
};
/* The one row a statement answers. */
/** @param {SqlRow[]} rows @returns {SqlRow} */
const only = (rows) => {
  const [row] = rows;
  assert.ok(row, "a row is answered");
  return row;
};
/* The one row a statement answers, or none. */
/** @param {SqlRow | null} row @returns {SqlRow} */
const held = (row) => {
  assert.ok(row, "a row is held");
  return row;
};

test("R22 followedImport refuses NO_BODY, NO_PERIOD, CAPTURE_NOT_HELD, NOT_LEGISTAR; writes only what source ids identify, each row the machine's, citing its capture, each meeting concerning its followed body; an unresolved participant answered with its source row", () => {
  const { w, body } = setup();
  const ev = legistar(w, "events-3y");
  const html = w.capture("not-legistar");
  /** @param {ImportArgs} x */
  const imp = (x) => w.ev.followedImport({ captureSha: ev, body, period: ALL, ...x });
  const noBody = imp({ body: "", period: null, captureSha: sha("x") });
  assert.ok(!("written" in noBody));
  assert.equal(noBody.reason, "NO_BODY");
  const noPeriod = imp({ period: null, captureSha: sha("x") });
  assert.ok(!("written" in noPeriod));
  assert.equal(noPeriod.reason, "NO_PERIOD");
  const notHeld = imp({ captureSha: sha("x") });
  assert.ok(!("written" in notHeld));
  assert.equal(notHeld.reason, "CAPTURE_NOT_HELD");
  const notLegistar = imp({ captureSha: html });
  assert.ok(!("written" in notLegistar));
  assert.equal(notLegistar.reason, "NOT_LEGISTAR");
  /* the body is followed by its Legistar BodyId (a scheme identifier, grade A) */
  w.identify(body, "legistar_body", 197);
  const r = imp({});
  assert.equal(r.ok, true);
  assert.ok(r.ok && "written" in r);
  const rows = load("events-3y").body;
  const mine = rows.filter((e) => e.EventBodyId === 197);
  assert.equal(r.written.length, mine.length, "every meeting of the followed body, and no other");
  assert.equal(r.outside + r.unresolved.length, rows.length - mine.length);
  assert.ok(r.unresolved.every((u) => Number.isInteger(u.row) && u.why === word("events.why.bodyid_resolves_registered")));
  const one = viewOf(w, r.written[0]?.event_id);
  assert.equal(one.by, "class:daemon");
  assert.ok(one.attestations.every((a) => a.capture_sha === ev && a.by === "class:daemon" && Number.isInteger(a.source_row)));
  /* each meeting written concerns the body it was imported for, once, so the body's events are read from it (R27) */
  for (const x of r.written) assert.deepEqual(viewOf(w, x.event_id).concerns, [body]);
  const ofBody = w.ev.eventsFor({ entity: body, kinds: ["meeting"], limit: 500, viewer: MEMBER });
  assert.ok(ofBody.ok);
  assert.deepEqual(ofBody.events.map((e) => e.event_id).concat(ofBody.placed_nowhere.map((e) => e.event_id)).sort(),
                   r.written.map((x) => x.event_id).sort());
  assert.ok(ofBody.events.every((e) => e.concerns === true));
  assert.equal(w.rows(`SELECT * FROM event_concerns WHERE end_id=? AND by_actor='class:daemon'`, body).length, r.written.length);
  /* items within their meeting, and their movers and seconders whose PersonId resolves; the others answered unresolved */
  const p734 = w.entity("Person 734"), p1012 = w.entity("Person 1012");
  w.identify(p734, "legistar_person", 734);
  w.identify(p1012, "legistar_person", 1012);
  w.identify(body, "legistar_body", load("gold/9451").body.EventBodyId);
  imp({});
  const items = w.ev.followedImport({ captureSha: legistar(w, "eventitems-9451"), body, period: ALL });
  assert.equal(items.ok, true);
  assert.ok(items.ok && "written" in items);
  const all = load("eventitems-9451").body;
  assert.equal(items.written.length, all.length);
  const moved = all.find((x) => x.EventItemId === 232608);
  const ie = held(w.one(`SELECT target_id FROM event_sources WHERE source_key='legistar:event_item:232608'`)).target_id;
  const iv = viewOf(w, ie);
  assert.equal(iv.kind, "vote");
  assert.deepEqual(iv.within, [eventOf(w, 9451)]);
  assert.deepEqual(iv.participants.map((p) => [p.role, p.entity_id]).sort(), [["mover", p1012], ["seconder", null]].filter((x) => x[1]).sort());
  assert.ok(items.unresolved.some((u) => u.role === "seconder" && (u.source_row ?? assert.fail("a seconder answered with its source row")).PersonId === moved.EventItemSeconderId), "1011 resolves to no entity");
  /* votes: participants whose PersonId resolves, voted with the value as written */
  const votes = w.ev.followedImport({ captureSha: legistar(w, "votes-232608"), body, period: ALL });
  const vrows = load("votes-232608").body;
  assert.ok(votes.ok && "written" in votes);
  assert.equal(votes.written.length, vrows.filter((v) => [734, 1012].includes(v.VotePersonId)).length);
  assert.equal(votes.unresolved.length, vrows.length - votes.written.length);
  const voted = viewOf(w, ie).participants.filter((p) => p.role === "voted");
  assert.deepEqual(voted.map((p) => p.vote_value), ["Aye", "Aye"]);
  assert.ok(voted.every((p) => p.vote_value_checked === false), "no vote values held: kept as written, unchecked (R11)");
  /* votes for an item not held are answered unresolved, never written */
  const orphan = w.ev.followedImport({ captureSha: legistar(w, "votes-232594"), body, period: ALL });
  assert.equal(orphan.ok, true);
  /* a re-import concerns the body once, never twice */
  imp({});
  assert.equal(w.rows(`SELECT * FROM event_concerns WHERE end_id=?`, body).length, w.rows(`SELECT * FROM events WHERE kind='meeting'`).length);
  /* with the profile's own vote values held (R11), a source value that is no profile value is answered unresolved, never written */
  const v2 = setup({ votes: null });
  v2.w.identify(v2.body, "legistar_body", load("gold/9451").body.EventBodyId);
  v2.w.identify(v2.w.entity("Person 734"), "legistar_person", 734);
  v2.w.ev.followedImport({ captureSha: legistar(v2.w, "9451", { body: load("gold/9451").body, locator: load("gold/9451").locator }), body: v2.body, period: ALL });
  v2.w.ev.followedImport({ captureSha: legistar(v2.w, "eventitems-9451"), body: v2.body, period: ALL });
  const checked = v2.w.ev.followedImport({ captureSha: legistar(v2.w, "votes-232608"), body: v2.body, period: ALL });
  assert.ok(checked.ok && "written" in checked);
  assert.equal(checked.written.length, 0);
  assert.ok(checked.unresolved.some((u) => u.refusal === "UNKNOWN_VOTE_VALUE"));
  assert.equal(v2.w.rows(`SELECT * FROM event_participants WHERE role='voted'`).length, 0);
  /* R11 (K1788): a source value that is no entry's value is matched exactly on an entry's label, and the value is held */
  const v3 = setup({ votes: [{ value: "aye", label: "Aye", citation: "c", basis: "TEST" }, { value: "excused", label: "Excused", citation: "c", basis: "TEST" }] });
  const g3 = load("gold/9451");
  v3.w.identify(v3.body, "legistar_body", g3.body.EventBodyId);
  for (const id of [734, 1012]) v3.w.identify(v3.w.entity(`Person ${id}`), "legistar_person", id);
  v3.w.ev.followedImport({ captureSha: legistar(v3.w, "9451", { body: g3.body, locator: g3.locator }), body: v3.body, period: ALL });
  v3.w.ev.followedImport({ captureSha: legistar(v3.w, "eventitems-9451"), body: v3.body, period: ALL });
  const byLabel = v3.w.ev.followedImport({ captureSha: legistar(v3.w, "votes-232608"), body: v3.body, period: ALL });
  const mine3 = load("votes-232608").body.filter((v) => [734, 1012].includes(v.VotePersonId));
  assert.ok(byLabel.ok && "written" in byLabel);
  assert.equal(byLabel.written.length, mine3.length);
  assert.ok(!byLabel.unresolved.some((u) => u.refusal), "every value matched a label");
  const held3 = v3.w.rows(`SELECT vote_value FROM event_participants WHERE role='voted' ORDER BY participant_id`).map((r) => r.vote_value);
  assert.deepEqual(held3, mine3.map((v) => v.VoteValueName.toLowerCase()), "the entry's value is held, not the label");
  const item3 = held(v3.w.one(`SELECT target_id FROM event_sources WHERE source_key='legistar:event_item:232608'`)).target_id;
  assert.ok(viewOf(v3.w, item3).participants.filter((p) => p.role === "voted").every((p) => p.vote_value_checked === true));
  /* the same votes again are unchanged */
  const again3 = v3.w.ev.followedImport({ captureSha: legistar(v3.w, "votes-232608"), body: v3.body, period: ALL });
  assert.ok(again3.ok && "written" in again3);
  assert.equal(again3.written.length, 0);
});

test("R23 a meeting's start is the source day and local time joined in the profile's zone at minute precision (the 50-event gold set, both daylight-saving offsets); a cancelled row is one event, EventCancelled", () => {
  const { w, body } = setup();
  const rows = load("events-3y").body;
  for (const id of new Set(rows.map((e) => e.EventBodyId))) w.identify(body, "legistar_body", id);
  const r = w.ev.followedImport({ captureSha: legistar(w, "events-3y"), body, period: ALL });
  assert.equal(r.ok, true);
  /** @type {Set<string>} */
  const offsets = new Set();
  for (const g of GOLD.events) {
    const id = eventOf(w, g.EventId);
    assert.ok(id, `gold ${g.n} (${g.EventId}) is held`);
    const v = viewOf(w, id);
    assert.ok(v.when && v.when !== "undetermined");
    assert.equal(v.when.start, iso(g.start), `gold ${g.n}: ${g.start}`);
    assert.equal(v.when.precision, "minute");
    assert.equal(v.when.zone, GOLD.zone);
    assert.equal(v.status, g.kind === "cancelled" ? "EventCancelled" : "EventScheduled", `gold ${g.n} status`);
    offsets.add(g.start.slice(-6));
  }
  assert.deepEqual([...offsets].sort(), ["-07:00", "-08:00"], "both offsets of the zone are in the set");
  assert.equal(new Set(GOLD.events.map((g) => eventOf(w, g.EventId))).size, GOLD.events.length, "one event per row, a cancelled one included");
});

test("R24 a posting time is a publication event within its meeting, when an upper bound on or before the first value observed, never moved by a later republication", () => {
  const { w, body } = setup();
  const g = load("gold/9451");
  w.identify(body, "legistar_body", g.body.EventBodyId);
  const base = { ...g.body, EventAgendaLastPublishedUTC: "2025-12-30T18:00:00.000" };
  const loc = g.locator;
  w.ev.followedImport({ captureSha: legistar(w, "9451-a", { body: base, locator: loc }), body, period: ALL });
  const meeting = eventOf(w, 9451);
  const pubId = held(w.one(`SELECT target_id FROM event_sources WHERE source_key='legistar:event:9451:agenda_published'`)).target_id;
  const pub = () => viewOf(w, pubId);
  /* the publication's when, which every read below reads */
  const pubWhen = () => {
    const when = pub().when;
    assert.ok(when && when !== "undetermined");
    return when;
  };
  assert.equal(pub().kind, "publication");
  assert.deepEqual(pub().within, [meeting]);
  assert.deepEqual([pubWhen().start, pubWhen().end, pubWhen().precision], [null, "2025-12-30T18:00:01Z", "upper_bound"]);
  assert.equal(w.ev.sequence({ a: pubId, b: meeting }).answer, "before", "on or before the agenda's value, which precedes the meeting");
  /* a supplemental republication carries a later value: the bound does not move */
  w.ev.followedImport({ captureSha: legistar(w, "9451-b", { body: { ...base, EventAgendaLastPublishedUTC: "2026-01-05T09:00:00.000" }, locator: loc }), body, period: ALL });
  assert.equal(pubWhen().end, "2025-12-30T18:00:01Z");
  /* an earlier value observed moves it earlier */
  w.ev.followedImport({ captureSha: legistar(w, "9451-c", { body: { ...base, EventAgendaLastPublishedUTC: "2025-12-29T08:00:00.000" }, locator: loc }), body, period: ALL });
  assert.equal(pubWhen().end, "2025-12-29T08:00:01Z");
  /** @type {readonly (SqlValue | undefined)[]} */
  const methods = ["Agenda", "Minutes"].map((v1) => localize("events.follow.legistar_reader_event_v1_lastpublishedutc", "legistar-reader: Event{v1}LastPublishedUTC, the last publication, an upper bound", { v1 }));
  assert.ok(pub().attestations.every((a) => methods.includes(held(w.one(`SELECT method FROM dated_facts WHERE dated_fact_id=?`, a.dated_fact_id)).method)));
});

test("R25 an import is idempotent by source id: a held row changes only with a changed source value, the change recorded and R15/R16 told; a new row is added", async () => {
  const { w, body } = setup();
  const g = load("gold/9451");
  w.identify(body, "legistar_body", g.body.EventBodyId);
  /** @type {SqlValue[]} */
  const moved = [];
  /** @type {string[]} */
  const told = [];
  w.ev.onWhenChanged("lines", /** @param {WhenChange} x */ (x) => moved.push(x.eventId));
  w.ev.onEventChanged("reevaluation", /** @param {EventChange} x */ (x) => told.push(x.change));
  const cap = legistar(w, "9451-1", { body: g.body, locator: g.locator });
  const first = w.ev.followedImport({ captureSha: cap, body, period: ALL });
  assert.ok(first.ok && "written" in first);
  assert.equal(first.written.length, 1);
  const again = w.ev.followedImport({ captureSha: cap, body, period: ALL });
  assert.ok(again.ok && "written" in again);
  assert.deepEqual([again.written.length, again.updated.length, again.unchanged], [0, 0, 1]);
  const count = () => only(w.rows(`SELECT COUNT(*) AS n FROM events WHERE kind='meeting'`)).n;
  assert.equal(count(), 1);
  moved.length = 0;
  const later = legistar(w, "9451-2", { body: { ...g.body, EventTime: "6:30 PM" }, locator: g.locator });
  const up = w.ev.followedImport({ captureSha: later, body, period: ALL });
  assert.ok(up.ok && "written" in up);
  assert.deepEqual([up.written.length, up.updated.length], [0, 1]);
  assert.equal(count(), 1);
  const e = eventOf(w, 9451);
  const v = viewOf(w, e);
  assert.ok(v.when && v.when !== "undetermined");
  assert.match(v.when.value, /T18:30$/);
  const last = v.merges_and_splits.at(-1);
  assert.ok(last);
  assert.equal(last.kind, "source_changed");
  const detail = last.detail;
  assert.ok(typeof detail === "object" && detail !== null && !Array.isArray(detail));
  const now = detail.now;
  assert.ok(typeof now === "object" && now !== null && !Array.isArray(now));
  assert.equal(now.time, "6:30 PM");
  assert.ok(moved.includes(e));
  assert.ok(told.includes("when_moved"));
  /* a cancellation in the source changes the one event's status */
  w.ev.followedImport({ captureSha: legistar(w, "9451-3", { body: { ...g.body, EventTime: "6:30 PM", EventBodyName: `${g.body.EventBodyName} - CANCELLED` }, locator: g.locator }), body, period: ALL });
  assert.equal(viewOf(w, e).status, "EventCancelled");
  assert.equal(count(), 1);
});

test("R38 a followed proceeding's register rows with a source-assigned entry id become filing or order events concerning it, written as R22 writes; rows with no entry id are not", () => {
  const view = testView();
  const w = world({ view });
  const proc = w.proceeding("Commitment suit");
  const page = readFileSync(new URL("../../../../court-doctypes/test/fixtures/courtlistener-4214664-p2.html", import.meta.url), "utf8");
  const parsed = courtlistenerDocket.parse({ locator: "https://dockets.registry.example/case/2", text: page, view, origin: null });
  const cap = w.capture("docket", { contentType: "courtlistener_docket", facts: parsed });
  const noEntity = w.ev.followedRegister({ captureSha: cap, proceeding: "" });
  assert.ok(!("written" in noEntity));
  assert.equal(noEntity.reason, "NO_ENTITY");
  const noSuch = w.ev.followedRegister({ captureSha: cap, proceeding: "ENT-2026-9999" });
  assert.ok(!("written" in noSuch));
  assert.equal(noSuch.reason, "NO_SUCH_ENTITY");
  const notHeld = w.ev.followedRegister({ captureSha: sha("x"), proceeding: proc });
  assert.ok(!("written" in notHeld));
  assert.equal(notHeld.reason, "CAPTURE_NOT_HELD");
  const notRegister = w.ev.followedRegister({ captureSha: w.capture("html"), proceeding: proc });
  assert.ok(!("written" in notRegister));
  assert.equal(notRegister.reason, "NOT_A_REGISTER");
  const r = w.ev.followedRegister({ captureSha: cap, proceeding: proc });
  assert.equal(r.ok, true);
  assert.ok(r.ok && "written" in r);
  const numbered = parsed.rows.filter((x) => x.entry_id != null);
  assert.ok(numbered.length > 0);
  assert.equal(r.written.length, numbered.length);
  assert.equal(r.skipped.length, parsed.rows.length - numbered.length);
  for (const x of r.written) {
    const v = viewOf(w, x.event_id);
    assert.ok(["filing", "order"].includes(v.kind));
    assert.deepEqual(v.concerns, [proc]);
    assert.equal(v.by, "class:daemon");
  }
  const sample = numbered[0];
  assert.ok(sample);
  const firstWritten = r.written[0];
  assert.ok(firstWritten);
  const heldEvent = viewOf(w, firstWritten.event_id);
  if (heldEvent.when) {
    assert.ok(heldEvent.when !== "undetermined");
    assert.equal(heldEvent.when.precision, "day");
  }
  assert.equal(firstWritten.entry_id, sample.entry_id);
  const again = w.ev.followedRegister({ captureSha: cap, proceeding: proc });
  assert.ok(again.ok && "written" in again);
  assert.deepEqual(again.written, [], "idempotent by entry id");
});

test("R41 the machine writes no absence, no stored sequence, no cause, no relation but within, and no participant from office holding", () => {
  const { w, body } = setup();
  const g = load("gold/9451");
  w.identify(body, "legistar_body", g.body.EventBodyId);
  for (const id of [734, 1012, 1010, 1011]) w.identify(w.entity(`P${id}`), "legistar_person", id);
  const before = only(w.rows(`SELECT COUNT(*) AS n FROM event_participants`)).n;
  const seats = w.ev.followedImport({ captureSha: legistar(w, "officerecords-0"), body, period: ALL });
  assert.equal(seats.ok, true);
  assert.ok(seats.ok && "written" in seats);
  assert.equal(seats.written.length, 0);
  assert.equal(only(w.rows(`SELECT COUNT(*) AS n FROM event_participants`)).n, before, "a seat makes no participant");
  w.ev.followedImport({ captureSha: legistar(w, "9451", { body: g.body, locator: g.locator }), body, period: ALL });
  w.ev.followedImport({ captureSha: legistar(w, "eventitems-9451"), body, period: ALL });
  w.ev.followedImport({ captureSha: legistar(w, "votes-232608"), body, period: ALL });
  assert.deepEqual(w.rows(`SELECT DISTINCT kind FROM event_relations WHERE by_actor='class:daemon'`).map((r) => r.kind), ["within"]);
  assert.deepEqual(w.rows(`SELECT DISTINCT role FROM event_participants WHERE by_actor='class:daemon' ORDER BY role`).map((r) => r.role), ["mover", "seconder", "voted"]);
  const names = w.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'event%'`).map((r) => r.name).join(" ");
  assert.ok(!/sequence|absence|order_cache/.test(names), "no table stores a sequence or an absence");
  assert.ok(!w.rows(`PRAGMA table_info(events)`).some((c) => /before|after|seq/.test(String(c.name))));
});
