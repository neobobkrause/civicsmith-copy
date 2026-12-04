/* events: what the machine writes (R4, R22–R25, R38). Only what a source identifies at both ends by its own ids is
   written: a meeting by its `EventId`, an item by its `EventItemId` within its meeting, a participant whose `PersonId`
   resolves to a registered entity through a scheme identifier (grade A). Nothing is inferred: no cause, no relation but
   `within`, no participant from office holding (R41). A meeting concerns the body it was imported for (R22). Each row
   is stamped as the machine's, cites its capture, and is correctable by a member (R13, R14, R20). An import is
   idempotent by source id (R25). */
import { readDate } from "./time.mjs";
import { noSha } from "../extraction/index.mjs";
import { noEntity, noSuchEntity } from "../entities/index.mjs";
import { joinLocal } from "../civil-time/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { Kernel, Refusal, RefusalExtra, TxRefusal, Given, HeldCapture, DatedFactView, AttestationDraft, ParticipantRow } from './index.mjs' */
/** @import { StatedDate, BadDate } from './time.mjs' */
/** @import { JsonValue } from '../record-core/index.mjs' */
/** @import { IdentifierScheme } from '../../../jurisdictions/types.mjs' */
/** @import { Reason } from '../civil-time/kinds.mjs' */

/* ---- the kinds this file states ---- */

/** R4: a date a reading states, with the reader's method. @typedef {{kind: string, date: StatedDate, method: string}} DateOfReading */
/** What `followedImport` takes; each is checked before it is read. @typedef {{captureSha?: unknown, body?: unknown, period?: unknown, by?: unknown}} ImportArgs */
/** What `followedRegister` takes; each is checked before it is read. @typedef {{captureSha?: unknown, proceeding?: unknown, by?: unknown}} RegisterArgs */
/**
 * The one answer of another module to one condition (`extraction`'s `noSha`, `entities`' `noEntity` and `noSuchEntity`),
 * handed on as given (`ok` false; boolean is what their code now states), with `noSuchEntity`'s `entity_id` and the
 * caller's fields beside; its kind is that module's, once converted.
 * @typedef {{ok: boolean, reason: string, code: string, check: string | null, translation: string, detail: string}} OneAnswer
 */
/** R22: a source row written: the event, and a participant of a vote. @typedef {{key: string, event_id: string, when_why?: string | Reason, participant_id?: number}} Written */
/** R25: a source row whose held facts changed. @typedef {{key: string, event_id: string | null}} Updated */
/** A Legistar person as a row names one. @typedef {{PersonId?: JsonValue}} PersonRef */
/** R22: a source row not written, with why. @typedef {{row: number | null, key: string, why: string, role?: string, source_row?: PersonRef, refusal?: string}} Unresolved */
/** @typedef {{written: Written[], updated: Updated[], unchanged: number, unresolved: Unresolved[], outside: number}} ImportOut */
/** R22: what an import wrote. @typedef {ImportOut & {ok: true, capture_sha: string, endpoint: JsonValue, body: string, period: {from: string | null, to: string | null}, why?: string}} FollowedImport */
/** R38: a register row written. @typedef {{entry_id: JsonValue, event_id: string, kind: "order" | "filing", when_why?: string}} RegisterWritten */
/** R38: what a register import wrote. @typedef {{ok: true, capture_sha: string, proceeding: string, written: RegisterWritten[], unchanged: number, skipped: {row: number, why: string}[]}} FollowedRegister */

/* What this file reads of a reading `extraction` holds: legistar-reader's and court-doctypes' rows, the fields it reads,
   as their readers hand them (their kinds are those modules', once they state them). */
/** @typedef {{BodyId?: JsonValue, date?: JsonValue, time?: JsonValue, status?: JsonValue, agenda_last_published?: JsonValue, minutes_last_published?: JsonValue, EventId?: JsonValue, passed?: JsonValue, action?: JsonValue, mover?: PersonRef | null, seconder?: PersonRef | null, EventItemId?: JsonValue, PersonId?: JsonValue, value?: JsonValue}} LegistarFacts */
/** @typedef {{key: string, kind?: JsonValue, source: number | null, facts?: LegistarFacts | null, entry_id?: JsonValue, date?: JsonValue, text?: JsonValue, kind_as_written?: JsonValue}} SourceRow */
/** @typedef {{rows?: SourceRow[], endpoint?: JsonValue, facts?: {at?: JsonValue} | null}} FollowedFacts */
/** @typedef {{content_type: JsonValue | undefined, at: JsonValue | undefined, facts: FollowedFacts | null | undefined}} FollowedReading */

/* The facts this file keeps of a source row in `event_sources.facts` (its own channel), by what the row is. */
/** @typedef {{date: string, time: JsonValue, status: string, agenda: JsonValue, minutes: JsonValue}} MeetingFacts */
/** @typedef {{first: string, last: string}} PublishedFacts */
/** @typedef {{passed: JsonValue, action: JsonValue}} ItemFacts */
/** @typedef {{value: JsonValue | undefined}} VoteFacts */
/** @typedef {{entry_id: JsonValue, date: JsonValue}} EntryFacts */
/** @typedef {{source_key: string, target: string, target_id: string, facts: string, capture_sha: string, at: string}} EventSourceRow */
/** @typedef {{date: string, time: JsonValue, status: string}} MeetingMoment */
/** A change `event_changes.detail` holds. @typedef {{participant: number, was: string | null, now: string | null} | {key: string, was: MeetingMoment, now: MeetingMoment} | {key: string, was: ItemFacts, now: ItemFacts}} ChangeDetail */

/** The machine's actor stamp on every row this file writes. @type {string} */
export const MACHINE = "class:daemon";
/** @param {unknown} v @returns {boolean} */
const said = (v) => typeof v === "string" && v.trim() !== "";
/** @param {unknown} v @returns {v is Given} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {string} reason @param {string} detail @param {RefusalExtra} [extra] @returns {Refusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });

/* ---- R4: the dates a reading states ---- */

/* The fields of a reading's facts that state a date, by content type, and the dated-fact kind each is. A field named
   for a dated kind is that kind in every reading; `date` is a meeting's day in a minutes or agenda reading and a
   report's issue in a staff report. Any other field, or a value that is no date, is not held. */
/** @type {{readonly [type: string]: {readonly [field: string]: string}}} */
const DATE_FIELD = { meeting_minutes: { date: "meeting" }, meeting_agenda: { date: "meeting" }, staff_report: { date: "issued" } };
const NAMED = ["meeting", "adopted", "effective", "signed", "entered", "issued", "published", "received", "hearing"];
/** The capture classes whose readings state dates this file reads (R4). @type {readonly string[]} */
export const READ_DATE_CLASSES = Object.freeze(["meeting_minutes", "meeting_agenda", "staff_report", "regulation",
  "meeting_calendar"]);

/** R4: each `{kind, date, method}` a reading states, with the reader's method (its content type, version and field).
 * @param {unknown} reading a reading as reading-pipeline hands it; any other value states none
 * @param {string | null | undefined} zone the view's zone, used where a date gives none
 * @returns {DateOfReading[]} */
export function datesOfReading(reading, zone) {
  if (!isObj(reading) || !isObj(reading.facts)) return [];
  /** @type {DateOfReading[]} */
  const out = [];
  /* `String(type)` is the key `DATE_FIELD[type]` reads (a member key is its value as text, a symbol excepted, which names none here) */
  const type = reading.content_type, map = DATE_FIELD[String(type)] || {};
  for (const [field, v] of Object.entries(reading.facts)) {
    const kind = map[field] || (NAMED.includes(field) ? field : null);
    if (!kind || v == null) continue;
    const d = readDate(typeof v === "string" ? v.trim() : v, zone);
    if (typeof d.bad === "string") continue;   /* a date not read always says why, in words */
    out.push({ kind, date: d, method: localize("events.follow.reader_type_v1_the_field", "reader {type}{v1}: the field {field}, as the reader states it", { type: String(type), v1: String(reading.reader_version != null ? ` v${reading.reader_version}` : ""), field: String(field) }) });
  }
  return out;
}

/* ---- R22: whose id resolves ---- */

/* The one registered entity a source id names through the view's schemes of the right space or kind (grade A), or null
   when none or two different ones do. */
/** @param {Kernel} k @param {unknown} id @param {(s: IdentifierScheme) => unknown} test */
function byScheme(k, id, test) {
  const ents = k.entities;
  if (!ents || typeof ents.entityByIdentifier !== "function") return null;
  const listed = k.view().identifier_schemes;
  const schemes = (Array.isArray(listed) ? listed : []).filter(test);
  /** @type {Set<string>} */
  const found = new Set();
  for (const s of schemes) {
    /** @type {{entity_id?: string | null, entity?: {entity_id?: string} | null} | string | null} */
    let r = null;
    try { r = ents.entityByIdentifier({ scheme: s.scheme, id: String(id) }); } catch { r = null; }
    const eid = r && typeof r === "object" ? r.entity_id ?? (r.entity && r.entity.entity_id) : typeof r === "string" ? r : null;
    if (eid) found.add(eid);
  }
  return found.size === 1 ? [...found][0] : null;
}
/** @param {Kernel} k @param {unknown} id */
const personOf = (k, id) => byScheme(k, id, (s) => s && s.space === "person");
/** @param {Kernel} k @param {unknown} id */
const bodyOf = (k, id) => byScheme(k, id, (s) => s && Array.isArray(s.entity_kinds) && s.entity_kinds.includes("body"));

/* The reading of a capture, through extraction (its R30's `readingOf`). */
/** @param {Kernel} k @param {string} sha */
function readingOf(k, sha) {
  try {
    /* no extraction reads nothing (as the TypeError of reading through none was caught, before) */
    const x = k.extraction;
    if (!x) return null;
    const r = x.readingOf(sha); return /** @type {FollowedReading | null} */ (r && r.reading ? r.reading : null); } catch { return null; }
}
/** @param {FollowedReading} reading */
function rowsOf(reading) {
  const f = reading && reading.facts;
  if (f && Array.isArray(f.rows)) return { rows: f.rows, endpoint: f.endpoint ?? null, at: (f.facts && f.facts.at) || reading.at || null };
  return { rows: [], endpoint: null, at: null };
}

/* R25: a source row's held record, and its facts as last written. */
/* A held row's facts, as this file wrote them (`keepSource`), by what the row is. */
/** @param {EventSourceRow} r @returns {MeetingFacts} */
const meetingFacts = (r) => /** @type {MeetingFacts} */ (JSON.parse(r.facts));
/** @param {EventSourceRow} r @returns {PublishedFacts} */
const publishedFacts = (r) => /** @type {PublishedFacts} */ (JSON.parse(r.facts));
/** @param {EventSourceRow} r @returns {ItemFacts} */
const itemFacts = (r) => /** @type {ItemFacts} */ (JSON.parse(r.facts));
/** @param {Kernel} k @param {string} key */
function source(k, key) { return /** @type {EventSourceRow | null} */ (k.one(`SELECT * FROM event_sources WHERE source_key=?`, key)); }
/**
 * @param {Kernel} k @param {string} key @param {string} target @param {string | null} targetId
 * @param {MeetingFacts | PublishedFacts | ItemFacts | VoteFacts | EntryFacts} facts @param {string} sha */
function keepSource(k, key, target, targetId, facts, sha) {
  k.rows(`INSERT OR REPLACE INTO event_sources (source_key, target, target_id, facts, capture_sha, at) VALUES (?,?,?,?,?,?)`,
         key, target, targetId, JSON.stringify(facts), sha, k.now());
}

/* One attestation of the capture's row, on an event (found, never repeated). */
/**
 * @param {Kernel} k @param {string | null} eventId @param {HeldCapture} held @param {{source: number | null}} row
 * @param {DatedFactView | null} [datedFact] */
function rowAttestation(k, eventId, held, row, datedFact = null) {
  /** @type {AttestationDraft} */
  const att = { form: datedFact ? "dated_fact" : "extent", dated_fact_id: datedFact ? datedFact.dated_fact_id : null,
    capture_sha: held.sha, extent: JSON.stringify({ kind: "document" }), source_row: Number.isInteger(row.source) ? row.source : null,
    statement: null, value: datedFact ? datedFact.value : null, precision: datedFact ? datedFact.precision : null,
    zone: datedFact ? datedFact.zone : null, bundle_id: held.bundleId, grade: k.captureGrade(held.sha) };
  return k.sameAttestation(eventId, att) ?? k.addAttestation(eventId, att, MACHINE);
}

/** @param {Kernel} k @param {string} kind @param {string} status */
function newEvent(k, kind, status) {
  const id = k.allocEvent();
  /* `typeof`: an id drawn is a string, and a refusal carries none */
  if (!id || typeof id.id !== "string" || !id.id) throw Object.assign(new Error("mint"), { refusal: id });
  k.insert("events", { event_id: id.id, kind, status, where_text: null, by_actor: MACHINE, at: k.now(), alias_of: null });
  return id.id;
}
/** @param {Kernel} k @param {string | null} sub @param {string | null} larger @param {number} attestationId */
function within(k, sub, larger, attestationId) {
  if (k.one(`SELECT 1 AS x FROM event_relations WHERE from_event=? AND to_event=? AND kind='within' AND withdrawn_at IS NULL`, sub, larger)) return;
  k.insert("event_relations", { from_event: sub, to_event: larger, kind: "within", attestation_id: attestationId, by_actor: MACHINE, at: k.now() });
}
/** @param {Kernel} k @param {string | null} eventId @param {ChangeDetail} detail */
function change(k, eventId, detail) {
  k.rows(`INSERT INTO event_changes (event_id, kind, detail, reason, by_actor, at) VALUES (?,?,?,?,?,?)`, eventId, "source_changed",
         JSON.stringify(detail), word("events.rows.source_value_changed"), MACHINE, k.now());
}
/**
 * @param {Kernel} k @param {string} eventId @param {string} entityId @param {string} role @param {number} attestationId
 * @param {string | null} [voteValue] */
function participant(k, eventId, entityId, role, attestationId, voteValue = null) {
  const live = /** @type {ParticipantRow | null} */ (k.one(`SELECT * FROM event_participants WHERE event_id=? AND role=? AND entity_id=? AND superseded_by IS NULL`, eventId, role, entityId));
  if (live && (live.vote_value ?? null) === (voteValue ?? null)) return { id: Number(live.participant_id), added: false };
  const pid = k.insert("event_participants", { event_id: eventId, entity_id: entityId, role, vote_value: voteValue,
    attestation_id: attestationId, by_actor: MACHINE, at: k.now() });
  if (live) {
    k.rows(`UPDATE event_participants SET superseded_by=?, superseded_actor=?, superseded_at=?, superseded_why=? WHERE participant_id=?`,
           pid, MACHINE, k.now(), word("events.rows.source_value_changed"), live.participant_id);
    change(k, eventId, { participant: Number(live.participant_id), was: live.vote_value, now: voteValue });
  }
  return { id: pid, added: true };
}

/* ---- R22–R25: Legistar following ---- */

/** R22: the machine's writes from one Legistar capture of a followed body and period.
 * @param {Kernel} k
 * @param {ImportArgs} [args]
 * @returns {FollowedImport | TxRefusal | OneAnswer} */
export function followedImport(k, { captureSha, body, period, by = MACHINE } = {}) {
  if (typeof body !== "string" || !said(body)) return refuse("NO_BODY", localize("events.follow.following_names_the_one_body", "following names the one body a member follows, by its entity id"));
  if (!isObj(period) || (!said(period.from) && !said(period.to)))
    return refuse("NO_PERIOD", localize("events.follow.following_names_the_period_a", "following names the period a member follows, by its first and last day"));
  if (!said(captureSha)) return noSha(localize("events.follow.an_import_reads_one_captured", "an import reads one captured Legistar list, named by its capture sha256"));
  const held = k.heldCapture(captureSha, null);
  if (!held) return refuse("CAPTURE_NOT_HELD", word("events.why.record_holds_capture"));
  const reading = readingOf(k, held.sha);
  if (!reading || reading.content_type !== "legistar_api")
    return refuse("NOT_LEGISTAR", localize("events.follow.the_capture_is_not_one", "the capture is not one legistar-reader read"));
  if (!k.entities || !k.entities.has(body)) return noSuchEntity(body, { end: "body" });
  const zone = k.zone();
  const from = typeof period.from === "string" && said(period.from) ? period.from.trim() : null,
    to = typeof period.to === "string" && said(period.to) ? period.to.trim() : null;
  const { rows, endpoint } = rowsOf(reading);
  /** @type {ImportOut} */
  const out = { written: [], updated: [], unchanged: 0, unresolved: [], outside: 0 };
  const res = k.tx(/** @returns {{ok: true}} */ () => {
    for (const row of rows) {
      /** @type {LegistarFacts} */
      const f = row.facts || {};
      if (endpoint === "events" || row.kind === "event") meeting(k, held, row, f, { body, from, to, zone }, out);
      else if (endpoint === "eventitems" || row.kind === "event_item") item(k, held, row, f, out);
      else if (endpoint === "votes" || row.kind === "vote") vote(k, held, row, f, out);
    }
    return { ok: true };
  });
  if (res && res.ok === false) return res;
  return { ok: true, capture_sha: held.sha, endpoint, body, period: { from, to }, ...out,
           ...(ENDPOINTS.includes(endpoint) ? {} : { why: word("events.why.list_holds_event", { endpoint }) }) };
}

/** The endpoints whose rows an import writes. @type {readonly unknown[]} */
const ENDPOINTS = ["events", "eventitems", "votes"];

/**
 * @param {Kernel} k @param {HeldCapture} held @param {SourceRow} row @param {LegistarFacts} f
 * @param {{body: string, from: string | null, to: string | null, zone: string | null}} scope @param {ImportOut} out */
function meeting(k, held, row, f, scope, out) {
  const bodyId = Number.isInteger(f.BodyId) ? bodyOf(k, f.BodyId) : null;
  if (bodyId !== scope.body) {
    if (bodyId === null) out.unresolved.push({ row: row.source, key: row.key, why: word("events.why.bodyid_resolves_registered") });
    else out.outside++;
    return;
  }
  const day = typeof f.date === "string" ? f.date.slice(0, 10) : null;
  if (!day || (scope.from && day < scope.from) || (scope.to && day > scope.to)) { out.outside++; return; }
  /* R23: the source's day and its separate local time joined in the profile's zone (no EventDate carries a zone). */
  /** @type {StatedDate | BadDate | null} */
  let date = null;
  /** @type {string | Reason | null} */
  let why = null;
  if (!scope.zone) why = word("events.why.active_profile_gives");
  else if (typeof f.time === "string" && said(f.time)) {
    const j = joinLocal(day, f.time, scope.zone);
    /* a refusal's `refused` is always its code and an undetermined answer's `undetermined` always true (civil-time) */
    if ("refused" in j || "undetermined" in j) why = j.why; else date = { value: j.value, precision: "minute", zone: j.zone };
  } else date = readDate(day, scope.zone);
  if (date && typeof date.bad === "string") { why = date.bad; date = null; }   /* a date not read always says why, in words */
  const status = f.status === "cancelled" ? "EventCancelled" : "EventScheduled";
  const facts = { date: day, time: f.time ?? null, status, agenda: f.agenda_last_published ?? null, minutes: f.minutes_last_published ?? null };
  const fact = date ? k.holdFact({ sha: held.sha, bundleId: held.bundleId, extent: { kind: "document" }, kind: "meeting", date,
    method: localize("events.follow.legistar_reader_eventdate_and_eventtime", "legistar-reader: EventDate and EventTime joined in the profile's zone"), by: MACHINE, sourceRow: row.source }).dated_fact : null;
  const prior = source(k, row.key);
  /** @type {string | null} */
  let eventId;
  if (!prior) {
    eventId = newEvent(k, "meeting", status);
    rowAttestation(k, eventId, held, row, fact);
    k.setWhen(eventId);
    /** @type {Written} */
    const w = { key: row.key, event_id: eventId };
    if (why) w.when_why = why;
    out.written.push(w);
  } else {
    eventId = k.resolve(prior.target_id);
    const was = meetingFacts(prior);
    const moved = was.date !== facts.date || was.time !== facts.time;
    const aid = rowAttestation(k, eventId, held, row, fact);
    if (moved && fact) k.rows(`INSERT INTO event_choices (event_id, attestation_id, reason, by_actor, at) VALUES (?,?,?,?,?)`,
                              eventId, aid, word("events.rows.source_date_time"), MACHINE, k.now());
    if (was.status !== status) k.rows(`UPDATE events SET status=? WHERE event_id=?`, status, eventId);
    if (moved || was.status !== status) { change(k, eventId, { key: row.key, was: { date: was.date, time: was.time, status: was.status }, now: { date: facts.date, time: facts.time, status } }); out.updated.push({ key: row.key, event_id: eventId }); }
    else out.unchanged++;
    k.setWhen(eventId);
  }
  /* R22 (N606): the meeting concerns the body it was imported for, so the followed body's events are read from it (R27);
     a meeting held before T34 gains it at its next import */
  if (!k.one(`SELECT 1 AS x FROM event_concerns WHERE event_id=? AND end_id=?`, eventId, scope.body))
    k.insert("event_concerns", { event_id: eventId, end_id: scope.body, by_actor: MACHINE, at: k.now() });
  keepSource(k, row.key, "event", eventId, { ...facts, agenda: (prior && meetingFacts(prior).agenda) || facts.agenda,
    minutes: (prior && meetingFacts(prior).minutes) || facts.minutes }, held.sha);
  /* R24: a posting time is the agenda's or the minutes' publication, within the meeting, on or before the first value seen. */
  for (const [which, v] of [["agenda", f.agenda_last_published], ["minutes", f.minutes_last_published]]) {
    if (typeof v !== "string" || !said(v)) continue;
    const key = `${row.key}:${which}_published`;
    const p = source(k, key);
    const seen = p ? publishedFacts(p).first : null;
    const first = seen && seen <= v ? seen : v;
    const d = readDate(first, "UTC");
    if (typeof d.bad === "string") continue;
    const pf = k.holdFact({ sha: held.sha, bundleId: held.bundleId, extent: { kind: "document" }, kind: "published", date: d,
      method: localize("events.follow.legistar_reader_event_v1_lastpublishedutc", "legistar-reader: Event{v1}LastPublishedUTC, the last publication, an upper bound", { v1: String(which === "agenda" ? "Agenda" : "Minutes") }),
      by: MACHINE, sourceRow: row.source, upperBound: true }).dated_fact;
    /** @type {string | null} */
    let pub;
    if (!p) {
      pub = newEvent(k, "publication", "EventScheduled");
      const aid = rowAttestation(k, pub, held, row, pf);
      within(k, pub, eventId, aid);
    } else {
      pub = k.resolve(p.target_id);
      const aid = rowAttestation(k, pub, held, row, pf);
      if (first !== seen) k.rows(`INSERT INTO event_choices (event_id, attestation_id, reason, by_actor, at) VALUES (?,?,?,?,?)`,
                                 pub, aid, word("events.rows.earlier_publication_value"), MACHINE, k.now());
    }
    k.setWhen(pub);
    keepSource(k, key, "event", pub, { first, last: v }, held.sha);
  }
}

/** The roles an item's row names a person in. @type {readonly ("mover" | "seconder")[]} */
const ROLES = ["mover", "seconder"];
/** @param {Kernel} k @param {HeldCapture} held @param {SourceRow} row @param {LegistarFacts} f @param {ImportOut} out */
function item(k, held, row, f, out) {
  const m = Number.isInteger(f.EventId) ? source(k, `legistar:event:${f.EventId}`) : null;
  const meetingId = m ? k.resolve(m.target_id) : null;
  if (!meetingId) { out.unresolved.push({ row: row.source, key: row.key, why: word("events.why.meeting_held_import") }); return; }
  const prior = source(k, row.key);
  let eventId = prior ? k.resolve(prior.target_id) : null;
  const facts = { passed: f.passed ?? null, action: f.action ?? null };
  if (!eventId) {
    eventId = newEvent(k, "vote", "EventScheduled");
    out.written.push({ key: row.key, event_id: eventId });
  } else if (prior && JSON.stringify(itemFacts(prior)) !== JSON.stringify(facts)) {   /* an id held has its row */
    change(k, eventId, { key: row.key, was: itemFacts(prior), now: facts });
    out.updated.push({ key: row.key, event_id: eventId });
  } else out.unchanged++;
  const aid = rowAttestation(k, eventId, held, row);
  within(k, eventId, meetingId, aid);
  for (const role of ROLES) {
    const who = f[role];
    if (!who) continue;
    const ent = Number.isInteger(who.PersonId) ? personOf(k, who.PersonId) : null;
    if (!ent) { out.unresolved.push({ row: row.source, key: row.key, role, source_row: who, why: word("events.why.source_names_personid") }); continue; }
    participant(k, eventId, ent, role, aid);
  }
  k.setWhen(eventId);
  keepSource(k, row.key, "event", eventId, facts, held.sha);
}

/** @param {Kernel} k @param {HeldCapture} held @param {SourceRow} row @param {LegistarFacts} f @param {ImportOut} out */
function vote(k, held, row, f, out) {
  const it = Number.isInteger(f.EventItemId) ? source(k, `legistar:event_item:${f.EventItemId}`) : null;
  const eventId = it ? k.resolve(it.target_id) : null;
  if (!eventId) { out.unresolved.push({ row: row.source, key: row.key, why: word("events.why.item_held_import") }); return; }
  const ent = Number.isInteger(f.PersonId) ? personOf(k, f.PersonId) : null;
  if (!ent) { out.unresolved.push({ row: row.source, key: row.key, source_row: { PersonId: f.PersonId ?? null }, why: word("events.why.personid_resolves_registered") }); return; }
  /* R11 (K1788): the source's value matched on an entry's value, else exactly on its label; the entry's value is held */
  const m = k.voteMatch(typeof f.value === "string" ? f.value : f.value == null ? "" : String(f.value));
  if (!m.ok) { out.unresolved.push({ row: row.source, key: row.key, why: m.detail, refusal: m.reason }); return; }
  const aid = rowAttestation(k, eventId, held, row);
  const p = participant(k, eventId, ent, "voted", aid, m.value);
  if (p.added) out.written.push({ key: row.key, event_id: eventId, participant_id: p.id }); else out.unchanged++;
  keepSource(k, row.key, "participant", String(p.id), { value: f.value }, held.sha);
}

/* ---- R38: a followed proceeding's register ---- */

/** @type {readonly unknown[]} */
const COURT_TYPES = ["courtlistener_docket", "cpuc_proceeding", "ecourt_roa"];
const US_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const LONG_DATE = /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),\s*(\d{4})$/;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/* A register's date as written (`MM/DD/YYYY`, `Mon D, YYYY` or `YYYY-MM-DD`) as a day, or the text as given. */
/* (each pattern's groups are all matched when it matches, so `?? ""` never answers) */
/** @param {string} raw @returns {string} */
function dayAsWritten(raw) {
  const us = US_DATE.exec(raw);
  if (us) return `${us[3]}-${(us[1] ?? "").padStart(2, "0")}-${(us[2] ?? "").padStart(2, "0")}`;
  const lg = LONG_DATE.exec(raw);
  const m = lg ? MONTHS.indexOf((lg[1] ?? "").toLowerCase()) : -1;
  if (lg && m >= 0) return `${lg[3]}-${String(m + 1).padStart(2, "0")}-${(lg[2] ?? "").padStart(2, "0")}`;
  return raw.slice(0, 10);
}
/* What the entry says it is: an order when its stated kind, or its own opening words, say order; else a filing. */
/** @param {SourceRow} row @returns {"order" | "filing"} */
const kindOf = (row) => (/order/i.test(String(row.kind_as_written ?? "")) || /^\s*(?:minute\s+)?order\b/i.test(String(row.text ?? ""))
  ? "order" : "filing");

/** R38: register rows with a source-assigned entry id, as `filing` or `order` events of a proceeding a member follows.
 * @param {Kernel} k
 * @param {RegisterArgs} [args]
 * @returns {FollowedRegister | TxRefusal | OneAnswer} */
export function followedRegister(k, { captureSha, proceeding, by = MACHINE } = {}) {
  if (typeof proceeding !== "string" || !said(proceeding)) return noEntity(localize("events.follow.following_a_register_names_the", "following a register names the proceeding a member follows, by its entity id"));
  if (!k.entities || !k.entities.has(proceeding)) return noSuchEntity(proceeding);
  if (!said(captureSha)) return noSha(localize("events.follow.a_register_import_reads_one", "a register import reads one captured register, named by its capture sha256"));
  const held = k.heldCapture(captureSha, null);
  if (!held) return refuse("CAPTURE_NOT_HELD", word("events.why.record_holds_capture"));
  const reading = readingOf(k, held.sha);
  if (!reading || !COURT_TYPES.includes(reading.content_type)) return refuse("NOT_A_REGISTER", localize("events.follow.the_capture_is_not_a", "the capture is not a register court-doctypes read"));
  const rows = reading.facts && Array.isArray(reading.facts.rows) ? reading.facts.rows : [];
  /** @type {{written: RegisterWritten[], unchanged: number, skipped: {row: number, why: string}[]}} */
  const out = { written: [], unchanged: 0, skipped: [] };
  const res = k.tx(/** @returns {{ok: true}} */ () => {
    rows.forEach((row, i) => {
      if (row.entry_id == null || row.entry_id === "") { out.skipped.push({ row: i, why: word("events.why.register_assigns_entry") }); return; }
      const key = `register:${reading.content_type}:${proceeding}:${row.entry_id}`;
      const p = source(k, key);
      if (p) { out.unchanged++; return; }
      const kind = kindOf(row);
      const eventId = newEvent(k, kind, "EventScheduled");
      /** @type {DatedFactView | null} */
      let fact = null;
      const d = readDate(dayAsWritten(typeof row.date === "string" ? row.date.trim() : ""), k.zone());
      if (typeof d.bad !== "string" && k.zone()) fact = k.holdFact({ sha: held.sha, bundleId: held.bundleId, extent: { kind: "document" }, kind: "entered",
        date: d, method: localize("events.follow.court_doctypes_content_type_the", "court-doctypes {content_type}: the entry's date as written", { content_type: String(reading.content_type) }), by: MACHINE, sourceRow: i }).dated_fact;
      rowAttestation(k, eventId, held, { source: i }, fact);
      k.insert("event_concerns", { event_id: eventId, end_id: proceeding, by_actor: MACHINE, at: k.now() });
      k.setWhen(eventId);
      keepSource(k, key, "event", eventId, { entry_id: row.entry_id, date: row.date ?? null }, held.sha);
      /** @type {RegisterWritten} */
      const w = { entry_id: row.entry_id, event_id: eventId, kind };
      if (!fact) w.when_why = word("events.when_why");
      out.written.push(w);
    });
    return { ok: true };
  });
  if (res && res.ok === false) return res;
  return { ok: true, capture_sha: held.sha, proceeding, ...out };
}
