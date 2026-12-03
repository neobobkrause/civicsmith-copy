/* legistar-reader: captured Legistar Web API JSON read as content (T33-14; requirements
 * `build/requirements/legistar-reader.md`).
 *
 * A Legistar Web API capture is a publishing system's own structured record: bodies, persons,
 * office records, events, event items, votes and matters, each row carrying the system's own
 * identifiers at both ends. What this module reads from it is therefore a SYSTEM-RULE assertion
 * the machine may write (DEC-52; K1443), dated "as recorded by Legistar" and never as truth: no
 * date, holder, seat or vote is inferred, completed or corrected here (R15), and a row's absence
 * is never read as a seat's or a meeting's absence.
 *
 * It is one content type of `docprofile`'s registry, of the MEMBERSHIP contract (a list whose
 * entries come and go and each of which still says, or no longer says, what it said), registered
 * through the seam the way `doctypes` registers its seven (`registerLegistar(register)`).
 *
 * Every field is read from a closed list per endpoint, so a field this file does not name is never
 * read, and the contact fields (e-mail, phone, fax, street and web addresses of a person or body)
 * are named below only to be refused (R3; K1485 row 9). Every local word (the cancellation,
 * special and concurrent markers a clerk writes into a body's name; which body names are variants
 * of one organisation) comes from the jurisdiction view, never from here (R4, R14). The module is
 * pure: it reads the bytes and locator it is given, and nothing else (R13). */
import {
  CONTRACT, CONFIDENCE, diffEntities, vocabulary, vocabRegex,
  event, isMeaningful, worstSignificance, bySeverity,
} from "../docprofile/registry.mjs";
import { localize } from "../bio-plane/src/setup-words/index.mjs";
/** @import { CatalogueEvent, Confidence, EventType, ReaderView, Significance } from "../docprofile/registry.mjs" */
/** @import { Json, JsonObject, VocabularyEntry } from "../jurisdictions/types.mjs" */

/**
 * One endpoint of the Legistar Web API this reader reads (R1).
 * @typedef {"bodies" | "persons" | "officerecords" | "events" | "eventitems" | "votes" | "matters"} Endpoint
 */
/**
 * The kind of row an endpoint gives (R2).
 * @typedef {"body" | "person" | "seat" | "event" | "event_item" | "vote" | "matter"} RowKind
 */
/**
 * An endpoint's id field, which every row of it carries, and the kind of row it gives (R1, R2).
 * @typedef {Object} EndpointSpec
 * @property {string} id
 * @property {RowKind} kind
 */
/**
 * What a caller hands `detect` and `parse`, docprofile's reading context: the capture's address, its text or its bytes,
 * the capture's own date, and the jurisdiction view docprofile reads the Legistar vocabulary from (R4, R13).
 * @typedef {Object} LegistarCtx
 * @property {unknown} [locator] the capture's address; anything but a string is no address
 * @property {unknown} [text] the capture's text; read before `bytes` when it is a string
 * @property {unknown} [bytes] the capture's bytes, read as UTF-8 when a `Uint8Array`
 * @property {unknown} [at] the capture's own date or instant; read only when a string
 * @property {ReaderView | null | undefined} [view] the jurisdiction view, as docprofile's `readerView` reads it
 */
/**
 * What an address names: a Legistar Web API address of an endpoint this module reads (R1, R11).
 * @typedef {Object} Address
 * @property {string} client the client, read from the address, never matched against a held list (R14)
 * @property {Endpoint} endpoint
 * @property {number | null} record the trailing id of a one-record address (`events/9016`), else null
 * @property {string | null} query the address's query as written, else null
 * @property {undefined} [why] never present: an address that names nothing gives a `Refusal`
 */
/**
 * Why something could not be read, in one sentence people read.
 * @typedef {Object} Refusal
 * @property {string} why
 */
/**
 * A page of an endpoint's list (R11).
 * @typedef {Object} Page
 * @property {number} skip the rows skipped before this page
 * @property {number} top the page's size: 1,000 unless the address asks fewer
 * @property {boolean} may_continue whether a further page may exist: the page is full
 * @property {string | null} [next] the next page's address, null when there is none
 * @bound top: whole number, 1 to 1000
 */
/**
 * A body's name read against the view (R4).
 * @typedef {Object} BodyName
 * @property {string} base the name with every marked word, and the separators left beside them, removed
 * @property {string[]} markers the markers the name carries
 * @property {"cancelled" | null} status
 * @property {"special" | "concurrent" | null} meeting_kind
 * @property {string | null} organisation the organisation the view's body-variant map names for it
 */
/**
 * The members every row of a reading carries (R2).
 * @typedef {Object} RowCore
 * @property {RowKind} kind
 * @property {string} key `legistar:<kind>:<id>`
 * @property {Json} label
 * @property {JsonObject} ids the source's own identifiers
 * @property {JsonObject} facts the row's facts, from its endpoint's closed list (R4 to R10)
 * @property {number} source the row's index in the capture
 * @property {"system"} assertion
 * @property {string} basis `as recorded by Legistar`
 */
/**
 * One row of a reading (R2): its core, and the members its endpoint adds beside its facts (a body's `markers`, a
 * seat's `end_planned` and `end_planned_why`, an event's `labels`, a person's `same_name_as`), each plain JSON.
 * @typedef {RowCore & JsonObject} Row
 */
/**
 * The facts of a whole capture (R2).
 * @typedef {Object} CaptureFacts
 * @property {string} client
 * @property {Endpoint} endpoint
 * @property {number | null} record
 * @property {number} count
 * @property {string | null} at
 * @property {"system"} assertion
 * @property {string} basis
 */
/**
 * What `parse` answers (R2, R11).
 * @typedef {Object} LegistarReading
 * @property {Endpoint} endpoint
 * @property {string} client
 * @property {Row[]} rows
 * @property {Page | null} page null at a one-record address
 * @property {CaptureFacts} facts
 */
/**
 * A key read twice with different facts (R11).
 * @typedef {Object} PageConflict
 * @property {string} key
 * @property {JsonObject} kept the first reading's facts, which are kept
 * @property {JsonObject} other
 * @property {string} why
 */
/**
 * A page of another endpoint or client, refused (R11).
 * @typedef {Object} RefusedPage
 * @property {Endpoint} endpoint
 * @property {string} client
 * @property {string} why
 */
/**
 * What `readPages` answers: the pages of one endpoint of one client joined by row key (R11).
 * @typedef {Object} JoinedPages
 * @property {Endpoint | null} endpoint
 * @property {string | null} client
 * @property {Row[]} rows
 * @property {PageConflict[]} conflicts
 * @property {RefusedPage[]} refused
 * @property {number} pages
 * @property {boolean} complete whether a page given was short, so no further page exists
 * @property {string} [why] present when no page was given or every page given was full
 */
/**
 * What `detect` answers (R1): a match at CERTAIN with its signals, or no match at NONE with why.
 * @typedef {{ match: true, confidence: Confidence, signals: string[], why?: undefined } | { match: false, confidence: Confidence, signals: string[], why: string }} LegistarDetection
 */
/**
 * What two readings `assess` compares hold: the rows, and the list they are of (R12).
 * @typedef {Object} Listing
 * @property {unknown} endpoint
 * @property {unknown} client
 * @property {Row[]} rows
 */
/**
 * One fact of a row that moved between two readings (docprofile's `diffEntities`).
 * @typedef {Object} Move
 * @property {string} fact
 * @property {Json | undefined} was
 * @property {Json | undefined} now
 */
/**
 * A row whose facts moved between two readings (docprofile's `diffEntities`).
 * @typedef {Object} Altered
 * @property {Row} entity the row as now read
 * @property {Row} was the row as read before
 * @property {Move[]} moved
 */
/**
 * What docprofile's `diffEntities` answers over two readings' rows.
 * @typedef {Object} RowDiff
 * @property {Row[]} gone
 * @property {Row[]} appeared
 * @property {Altered[]} altered
 */
/**
 * A meeting's date and time together, before or after it moved (R12).
 * @typedef {{ readonly date: Json | undefined, readonly time: Json | undefined }} Moment
 */
/**
 * What an event of `assess` says beside its kind and grade (R12): the row's `key` and `label`, `why`, what `was` and is
 * `now`, the `fact` that moved (`outcome_changed`, `item_changed`), and for `agenda_published` and `minutes_published`
 * what the time is (`label_of_time`).
 * @typedef {{ readonly key: string, readonly label: Json, readonly why: string, readonly was?: Json | Moment | undefined, readonly now?: Json | Moment | undefined, readonly fact?: string, readonly label_of_time?: string }} EventDetail
 */
/**
 * An event of `assess`: one of site-profiles' catalogue, with its detail (R12).
 * @typedef {CatalogueEvent & EventDetail} LegistarEvent
 */
/**
 * What `assess` answers (R12).
 * @typedef {Object} LegistarAssessment
 * @property {boolean | null} meaningful
 * @property {Significance | null} significance
 * @property {LegistarEvent[]} events
 * @property {{ entries: number, intact: number } | null} confirmed
 * @property {string} why
 */

/** The content type's key in docprofile's registry and the view's vocabulary (R1). */
export const KEY = "legistar_api";
/** What every row is dated as (R2; K1443). */
export const BASIS = "as recorded by Legistar";
/** The Legistar Web API's page size (R11). */
export const PAGE_SIZE = 1000;
/** What a last-published time is labelled (R8). */
export const PUBLISHED_LABEL = localize("legistar-reader.index.last_publication_an_upper_bound", "last publication, an upper bound");

/* The endpoints read, each with the id field every row of it carries and the row kind it gives. */
/** @type {{ bodies: EndpointSpec, persons: EndpointSpec, officerecords: EndpointSpec, events: EndpointSpec, eventitems: EndpointSpec, votes: EndpointSpec, matters: EndpointSpec }} */
export const ENDPOINTS = {
  bodies:        { id: "BodyId",         kind: "body" },
  persons:       { id: "PersonId",       kind: "person" },
  officerecords: { id: "OfficeRecordId", kind: "seat" },
  events:        { id: "EventId",        kind: "event" },
  eventitems:    { id: "EventItemId",    kind: "event_item" },
  votes:         { id: "VoteId",         kind: "vote" },
  matters:       { id: "MatterId",       kind: "matter" },
};
/** @param {string} name @returns {name is Endpoint} */
const isEndpoint = (name) => Object.hasOwn(ENDPOINTS, name);

/* The contact fields K1485 bars from any import, named so the test can hold each one; a field of
   another name that names an e-mail, phone, fax, street or web address is refused by CONTACT_NAME.
   Neither is consulted to decide what to READ (that is each endpoint's closed list below); they
   are the second guard, so a future field added to a list by mistake is still dropped. */
/** @type {readonly string[]} */
export const CONTACT_FIELDS = Object.freeze([
  "PersonEmail", "PersonEmail2", "PersonPhone", "PersonPhone2", "PersonFax", "PersonAddress1",
  "PersonAddress2", "PersonCity1", "PersonCity2", "PersonState1", "PersonState2", "PersonZip1",
  "PersonZip2", "PersonWWW", "OfficeRecordEmail",
]);
const CONTACT_NAME = /e-?mail|phone|fax|address|street|city\d|state\d|zip|www|website/i;
/** Is this field name a contact field (R3)? One of `CONTACT_FIELDS`, or a name that names an e-mail, phone, fax,
 *  street or web address.
 *  @param {unknown} name
 *  @returns {boolean} */
export function isContactField(name) {
  return (typeof name === "string" && CONTACT_FIELDS.includes(name)) || CONTACT_NAME.test(String(name));
}

/* ------------------------------------------------------------------------- *
 * The address.
 * ------------------------------------------------------------------------- */

const ADDRESS = /^(?:https?:\/\/)?webapi\.legistar\.com\/v1\/([^/?#]+)\/([^?#]*?)\/?(?:\?([^#]*))?(?:#.*)?$/i;

/** What a locator names: `{client, endpoint, record, query}` for a Legistar Web API address of an
 *  endpoint this module reads, `record` the trailing id of a one-record address (`events/9016`),
 *  else `{why}`. The client is read from the address, never matched against a held list (R14).
 *  @param {unknown} locator
 *  @returns {Address | Refusal}
 *  @throws {URIError} when the client part of the address is not a well-formed percent-encoding */
export function readAddress(locator) {
  if (typeof locator !== "string" || !locator)
    return { why: "no address was given, so whether this is a Legistar Web API capture cannot be said" };
  const m = ADDRESS.exec(locator.trim());
  if (!m) return { why: "the address is not a Legistar Web API address (webapi.legistar.com/v1/<client>/<endpoint>)" };
  const segs = (m[2] ?? "").split("/").filter(Boolean);
  if (!segs.length) return { why: localize("legistar-reader.index.the_address_names_a_client", "the address names a Legistar client but no endpoint") };
  /** @type {number | null} */
  let record = null;
  const last = segs[segs.length - 1] ?? "";
  let name = last.toLowerCase();
  if (/^\d+$/.test(last)) {
    if (segs.length < 2) return { why: localize("legistar-reader.index.the_address_names_a_record", "the address names a record id but no endpoint") };
    record = Number(last);
    name = (segs[segs.length - 2] ?? "").toLowerCase();
  }
  if (!isEndpoint(name))
    return { why: localize("legistar-reader.index.the_address_names_the_legistar", "the address names the Legistar endpoint \"{name}\", which this reader does not read", { name: String(name) }) };
  return { client: decodeURIComponent(m[1] ?? ""), endpoint: name, record, query: m[3] ?? null };
}

/* One query parameter's value as written, its name compared after decoding (`%24skip` is `$skip`). */
/** @param {string | null} query @param {string} name @returns {string | null} */
function queryParam(query, name) {
  if (!query) return null;
  for (const part of query.split("&")) {
    const i = part.indexOf("=");
    const k = i < 0 ? part : part.slice(0, i);
    /** @type {string} */
    let dk;
    try { dk = decodeURIComponent(k.replace(/\+/g, " ")); } catch { dk = k; }
    if (dk.toLowerCase() === name) return i < 0 ? "" : part.slice(i + 1);
  }
  return null;
}

/* ------------------------------------------------------------------------- *
 * The bytes.
 * ------------------------------------------------------------------------- */

/** @param {LegistarCtx | null | undefined} ctx @returns {string | null} */
function textOf(ctx) {
  if (typeof ctx?.text === "string") return ctx.text;
  const b = ctx?.bytes;
  if (b instanceof Uint8Array) return new TextDecoder("utf-8").decode(b);
  return null;
}

/**
 * The bytes decoded: the JSON they hold, or why they hold none.
 * @typedef {{ json: Json, why?: undefined } | Refusal} Decoded
 */
/* The last bytes decoded, kept so `detect` and `parse` of one capture decode it once. Pure: the
   answer depends only on the text. */
/** @type {{ text: string | null, value: Decoded | null }} */
let LAST = { text: null, value: null };
/** @param {string} text @returns {Decoded} */
function decode(text) {
  if (LAST.text === text && LAST.value) return LAST.value;
  /** @type {Decoded} */
  let value;
  try { value = { json: /** @type {Json} decodes the capture's own JSON */ (JSON.parse(text)) }; }
  catch (e) { value = { why: localize("legistar-reader.index.the_bytes_are_not_json", "the bytes are not JSON ({String})", { String: String(String(e instanceof Error && e.message ? e.message : e)) }) }; }
  LAST = { text, value };
  return value;
}

/**
 * A capture read into its address and its objects (R1).
 * @typedef {Address & { objects: JsonObject[] }} Captured
 */
/** Read a capture into its endpoint and its objects, or say why it is not one: the address must
 *  name an endpoint (R1), the bytes must parse as a JSON array of objects each carrying that
 *  endpoint's id field, or, at a one-record address, as one such object.
 *  @param {LegistarCtx | null | undefined} ctx
 *  @returns {Captured | Refusal} */
function capture(ctx) {
  const addr = readAddress(ctx?.locator);
  if (addr.why !== undefined) return addr;
  const text = textOf(ctx);
  if (text === null) return { why: localize("legistar-reader.index.no_text_was_supplied_with", "no text was supplied with the address, so there is nothing to read") };
  const d = decode(text);
  if (d.why !== undefined) return d;
  const { id } = ENDPOINTS[addr.endpoint];
  /** @type {Json[]} */
  let objects;
  if (Array.isArray(d.json)) objects = d.json;
  else if (addr.record !== null && d.json && typeof d.json === "object") objects = [d.json];
  else return { why: addr.record !== null
    ? "the bytes are JSON but not an object or an array of objects"
    : localize("legistar-reader.index.the_bytes_are_json_but", "the bytes are JSON but not an array, as a list of {endpoint} is", { endpoint: String(addr.endpoint) }) };
  /** @type {JsonObject[]} */
  const read = [];
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    if (!o || typeof o !== "object" || Array.isArray(o))
      return { why: localize("legistar-reader.index.entry_i_of_the_array", "entry {i} of the array is not an object", { i: String(i) }) };
    if (!Number.isInteger(o[id]))
      return { why: localize("legistar-reader.index.entry_i_carries_no_id", "entry {i} carries no {id}, the id field of every {endpoint} row", { i: String(i), id: String(id), endpoint: String(addr.endpoint) }) };
    read.push(o);
  }
  const only = read[0];
  if (addr.record !== null && read.length === 1 && only && only[id] !== addr.record)
    return { why: localize("legistar-reader.index.the_record_carries_id_v1", "the record carries {id} {v1}, not the {record} its address names", { id: String(id), v1: String(only[id]), record: String(addr.record) }) };
  return { ...addr, objects: read };
}

/* ------------------------------------------------------------------------- *
 * The view's words (R4, R14).
 * ------------------------------------------------------------------------- */

const MEETING_MARKERS = ["cancelled", "special", "concurrent"];
/** @param {LegistarCtx | null | undefined} ctx @returns {{ marker: string, re: RegExp }[]} */
function markers(ctx) {
  /** @type {{ marker: string, re: RegExp }[]} */
  const out = [];
  /** @type {VocabularyEntry[]} docprofile's `vocabulary` answers the view's entries */
  const entries = vocabulary(ctx, "meeting_markers");
  for (const e of entries) {
    if (e.marker === undefined || !MEETING_MARKERS.includes(e.marker)) continue;
    /** @type {RegExp | null} docprofile's `vocabRegex` answers the compiled pattern */
    const re = vocabRegex(e.pattern, null, "g");
    if (re) out.push({ marker: e.marker, re });
  }
  return out;
}
/** @param {LegistarCtx | null | undefined} ctx @returns {{ organisation: string, re: RegExp }[]} */
function variants(ctx) {
  /** @type {{ organisation: string, re: RegExp }[]} */
  const out = [];
  /** @type {VocabularyEntry[]} docprofile's `vocabulary` answers the view's entries */
  const entries = vocabulary(ctx, "body_variants");
  for (const e of entries) {
    if (typeof e.organisation !== "string" || !e.organisation) continue;
    /** @type {RegExp | null} docprofile's `vocabRegex` answers the compiled pattern */
    const re = vocabRegex(e.pattern);
    if (re) out.push({ organisation: e.organisation, re });
  }
  return out;
}

/** A body's name read against the view: the markers it carries, its base name (the name with the
 *  marked words, and the separators left beside them, removed), its status and kind of meeting, and
 *  the organisation the body-variant map names for it. With no marker or map in the view, the name
 *  is its own base and nothing is marked (a view without the fact means no local recognition).
 *  @param {unknown} name anything but a string is read as no name
 *  @param {LegistarCtx | null | undefined} ctx
 *  @returns {BodyName} */
export function readBodyName(name, ctx) {
  const words = typeof name === "string" ? name : "";
  /** @type {Set<string>} */
  const found = new Set();
  let base = words;
  for (const { marker, re } of markers(ctx)) {
    re.lastIndex = 0;
    if (!re.test(words)) continue;
    found.add(marker);
    re.lastIndex = 0;
    base = base.replace(re, " ");
  }
  base = base.replace(/\s+/g, " ").trim().replace(/\s*[-–—,:;]+$/u, "").replace(/^[-–—,:;]+\s*/u, "").trim();
  /** @type {string | null} */
  let organisation = null;
  for (const { organisation: o, re } of variants(ctx)) {
    re.lastIndex = 0;
    if (re.test(words)) { organisation = o; break; }
  }
  return {
    base: found.size ? base : words.replace(/\s+/g, " ").trim(),
    markers: [...found],
    status: found.has("cancelled") ? "cancelled" : null,
    meeting_kind: found.has("special") ? "special" : found.has("concurrent") ? "concurrent" : null,
    organisation,
  };
}

/* ------------------------------------------------------------------------- *
 * Each endpoint's closed list of fields (R4–R10).
 * ------------------------------------------------------------------------- */

/** @param {Json | undefined} v @returns {Json} */
const given = (v) => (v === undefined ? null : v);
const DAY = /^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.0+)?)?$/;
/** A date as the source gives it: its day when it is a midnight timestamp (`2024-01-09T00:00:00`), else
 *  the value as written; never shifted to a zone.
 *  @param {Json | undefined} v
 *  @returns {Json} absent is null */
export function dayOf(v) {
  if (typeof v !== "string") return given(v);
  const m = DAY.exec(v.trim());
  return m ? m[1] ?? v : v;
}
const STAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]00:?00)?$/;
/** A `…UTC` field as the UTC instant its name says it is, though its value carries no `Z` (R8).
 *  @param {Json | undefined} v
 *  @returns {string | null} null for anything but a non-blank string; a string of no instant's form as written */
export function utcOf(v) {
  if (typeof v !== "string" || !v.trim()) return null;
  const m = STAMP.exec(v.trim());
  return m ? m[1] + "Z" : v;
}
/** @param {Json | undefined} v @returns {Json} */
const flag = (v) => (v === 1 || v === true ? true : v === 0 || v === false ? false : given(v));

/**
 * What one endpoint's reader makes of one object: its identifiers, label and facts, and the members beside them.
 * @typedef {Object} Reading
 * @property {JsonObject} ids
 * @property {Json} label
 * @property {JsonObject} facts
 * @property {JsonObject} [extra]
 */
/** @typedef {(o: JsonObject, ctx: LegistarCtx | null | undefined, at: string | null) => Reading} Reader */

/** @type {{ bodies: Reader, persons: Reader, officerecords: Reader, events: Reader, eventitems: Reader, votes: Reader, matters: Reader }} */
const READERS = {
  bodies(o, ctx) {
    const n = readBodyName(o.BodyName, ctx);
    return {
      ids: { BodyId: given(o.BodyId) },
      label: given(o.BodyName),
      facts: { BodyId: given(o.BodyId), name: given(o.BodyName), type: given(o.BodyTypeName), base: n.base,
               status: n.status, meeting_kind: n.meeting_kind, organisation: n.organisation },
      extra: { markers: [...n.markers] },
    };
  },
  persons(o) {
    const name = given(o.PersonFullName);
    return {
      ids: { PersonId: given(o.PersonId) },
      label: name,
      facts: { PersonId: given(o.PersonId), name, name_normal: typeof name === "string" ? name.replace(/\s+/g, " ").trim() : name,
               active: flag(o.PersonActiveFlag) },
    };
  },
  officerecords(o, ctx, at) {
    const end = o.OfficeRecordEndDate == null || o.OfficeRecordEndDate === "" ? null : dayOf(o.OfficeRecordEndDate);
    const day = typeof at === "string" && /^\d{4}-\d{2}-\d{2}/.test(at) ? at.slice(0, 10) : null;
    const planned = end === null ? false : day === null || !/^\d{4}-\d{2}-\d{2}$/.test(String(end)) ? null : String(end) > day;
    /** @type {JsonObject} */
    const extra = { end_planned: planned };
    if (planned === null) extra.end_planned_why = localize("legistar-reader.index.the_captures_own_date_was", "the capture's own date was not given, so whether this end is still to come cannot be said");
    return {
      ids: { OfficeRecordId: given(o.OfficeRecordId), PersonId: given(o.OfficeRecordPersonId), BodyId: given(o.OfficeRecordBodyId) },
      label: null,
      facts: { OfficeRecordId: given(o.OfficeRecordId), PersonId: given(o.OfficeRecordPersonId), BodyId: given(o.OfficeRecordBodyId),
               role: given(o.OfficeRecordMemberType), start: dayOf(given(o.OfficeRecordStartDate)), end },
      extra,
    };
  },
  events(o, ctx) {
    const n = readBodyName(o.EventBodyName, ctx);
    const date = o.EventDate;
    return {
      ids: { EventId: given(o.EventId), BodyId: given(o.EventBodyId) },
      label: given(o.EventBodyName),
      facts: { EventId: given(o.EventId), BodyId: given(o.EventBodyId), body: given(o.EventBodyName),
               date: typeof date === "string" ? date.trim().slice(0, 10) : given(date),
               time: given(o.EventTime),
               status: n.status, meeting_kind: n.meeting_kind, organisation: n.organisation,
               agenda_status: given(o.EventAgendaStatusName), minutes_status: given(o.EventMinutesStatusName),
               agenda_file: given(o.EventAgendaFile), minutes_file: given(o.EventMinutesFile),
               agenda_last_published: utcOf(o.EventAgendaLastPublishedUTC),
               minutes_last_published: utcOf(o.EventMinutesLastPublishedUTC),
               in_site: given(o.EventInSiteURL) },
      extra: { labels: { agenda_last_published: PUBLISHED_LABEL, minutes_last_published: PUBLISHED_LABEL } },
    };
  },
  eventitems(o) {
    /** @param {Json | undefined} id @param {Json | undefined} name @returns {JsonObject | null} */
    const named = (id, name) => {
      if (Number.isInteger(id)) { /** @type {JsonObject} */ const byId = { PersonId: given(id) }; return byId; }
      if (name == null || name === "") return null;
      /** @type {JsonObject} */
      const byName = { name };
      return byName;
    };
    return {
      ids: { EventItemId: given(o.EventItemId), EventId: given(o.EventItemEventId), MatterId: given(o.EventItemMatterId) },
      label: given(o.EventItemTitle),
      facts: { EventItemId: given(o.EventItemId), EventId: given(o.EventItemEventId), agenda_number: given(o.EventItemAgendaNumber),
               MatterId: given(o.EventItemMatterId), MatterFile: given(o.EventItemMatterFile), title: given(o.EventItemTitle),
               action: given(o.EventItemActionName), passed: flag(o.EventItemPassedFlag),
               mover: named(o.EventItemMoverId, o.EventItemMover), seconder: named(o.EventItemSeconderId, o.EventItemSeconder) },
    };
  },
  votes(o) {
    return {
      ids: { VoteId: given(o.VoteId), EventItemId: given(o.VoteEventItemId), PersonId: given(o.VotePersonId) },
      label: null,
      facts: { VoteId: given(o.VoteId), EventItemId: given(o.VoteEventItemId), PersonId: given(o.VotePersonId),
               value: given(o.VoteValueName), result: given(o.VoteResult) },
    };
  },
  matters(o) {
    return {
      ids: { MatterId: given(o.MatterId) },
      label: given(o.MatterFile),
      facts: { MatterId: given(o.MatterId), MatterFile: given(o.MatterFile), type: given(o.MatterTypeName),
               status: given(o.MatterStatusName), intro_date: dayOf(given(o.MatterIntroDate)),
               passed_date: dayOf(given(o.MatterPassedDate)), enactment_number: given(o.MatterEnactmentNumber),
               enactment_date: dayOf(given(o.MatterEnactmentDate)) },
    };
  },
};

/* The second guard of R3: a fact (or a part of one) named as a contact field never leaves. */
/** @param {Json} v @returns {Json} */
function scrub(v) {
  if (Array.isArray(v)) return v.map(scrub);
  if (!v || typeof v !== "object") return v;
  return scrubObject(v);
}
/** @param {JsonObject} v @returns {JsonObject} */
function scrubObject(v) {
  /** @type {JsonObject} */
  const out = {};
  for (const [k, x] of Object.entries(v)) if (!isContactField(k)) out[k] = scrub(x);
  return out;
}

/* ------------------------------------------------------------------------- *
 * Paging (R11).
 * ------------------------------------------------------------------------- */

/** @param {Address} addr @param {number} count @returns {Page | null} */
function pageOf(addr, count) {
  if (addr.record !== null) return null;
  return pageFor(addr.query, count);
}
/** @param {string | null} query @param {number} count @returns {Page} */
function pageFor(query, count) {
  const skipRaw = queryParam(query, "$skip");
  const topRaw = queryParam(query, "$top");
  const skip = skipRaw !== null && /^\d+$/.test(skipRaw) ? Number(skipRaw) : 0;
  const asked = topRaw !== null && /^\d+$/.test(topRaw) ? Number(topRaw) : null;
  const top = asked !== null && asked > 0 && asked < PAGE_SIZE ? asked : PAGE_SIZE;
  return { skip, top, may_continue: count >= top };
}

/** The address of the page after this one: the same address, every other part of its query kept as
 *  written, `$skip` advanced by the page's size (1,000 unless the address asks fewer). `page` is
 *  the parse's own; given and showing a short page, there is no next page and the answer is null.
 *  @param {unknown} locator
 *  @param {unknown} [page] a parse's `page`; its `skip` and `top` are read when both are whole numbers
 *  @returns {string | null} null for an address that names no list, or after a short page
 *  @throws {URIError} as `readAddress` */
export function nextPage(locator, page) {
  if (typeof locator !== "string") return null;
  const addr = readAddress(locator);
  if (addr.why !== undefined || addr.record !== null) return null;
  if (page && typeof page === "object" && "may_continue" in page && page.may_continue === false) return null;
  const p = page && typeof page === "object" && "skip" in page && "top" in page
    && typeof page.skip === "number" && Number.isInteger(page.skip) && typeof page.top === "number" && Number.isInteger(page.top)
    ? { skip: page.skip, top: page.top } : pageFor(addr.query, Infinity);
  const next = p.skip + p.top;
  const [head, rest = null] = splitQuery(locator.trim());
  const parts = rest === null || rest === "" ? [] : rest.split("&");
  let set = false;
  const out = parts.map((part) => {
    const i = part.indexOf("=");
    const k = i < 0 ? part : part.slice(0, i);
    /** @type {string} */
    let dk;
    try { dk = decodeURIComponent(k); } catch { dk = k; }
    if (dk.toLowerCase() !== "$skip") return part;
    set = true;
    return `${k}=${next}`;
  });
  if (!set) out.push(`$skip=${next}`);
  return `${head}?${out.join("&")}`;
}
/** @param {string} s @returns {[string, string | null]} */
function splitQuery(s) {
  const h = s.indexOf("#");
  const t = h < 0 ? s : s.slice(0, h);
  const q = t.indexOf("?");
  return q < 0 ? [t, null] : [t.slice(0, q), t.slice(q + 1)];
}

/* A page `readPages` joins: an entry that carries a list of rows, as `parse` answers. */
/** @param {unknown} p @returns {p is LegistarReading} */
const isReading = (p) => !!p && (typeof p === "object" || typeof p === "function") && "rows" in p && Array.isArray(p.rows);

/** Join the pages of ONE endpoint of one client by row key. A key read twice with the same facts is
 *  one row; with different facts it is reported in `conflicts` and the first reading kept, never
 *  silently overwritten. Pages of another endpoint or client are refused, each named in `refused`.
 *  @param {unknown} parses a list of `parse`'s answers; an entry that carries no list of rows is passed over
 *  @returns {JoinedPages} */
export function readPages(parses) {
  const list = Array.isArray(parses) ? parses.filter(isReading) : [];
  const first = list[0];
  if (!list.length || !first) return { endpoint: null, client: null, rows: [], conflicts: [], refused: [], pages: 0,
                             complete: false, why: "no page was given" };
  const { endpoint, client } = first;
  /** @type {Row[]} */
  const rows = [];
  const byKey = new Map(/** @type {[string, Row][]} */ ([]));
  /** @type {PageConflict[]} */
  const conflicts = [];
  /** @type {RefusedPage[]} */
  const refused = [];
  let pages = 0, complete = false;
  for (const p of list) {
    if (p.endpoint !== endpoint || p.client !== client) {
      refused.push({ endpoint: p.endpoint, client: p.client,
                     why: localize("legistar-reader.index.a_page_of_client_endpoint", "a page of {client}/{endpoint} is not a page of {client_2}/{endpoint_2}", { client: String(p.client), endpoint: String(p.endpoint), client_2: String(client), endpoint_2: String(endpoint) }) });
      continue;
    }
    pages++;
    if (!p.page || p.page.may_continue === false) complete = true;
    for (const r of p.rows) {
      const was = byKey.get(r.key);
      if (!was) { byKey.set(r.key, r); rows.push(r); continue; }
      if (JSON.stringify(was.facts) !== JSON.stringify(r.facts))
        conflicts.push({ key: r.key, kept: was.facts, other: r.facts,
                         why: localize("legistar-reader.index.the_same_row_was_read", "the same row was read twice with different facts; the first reading is kept") });
    }
  }
  /** @type {JoinedPages} */
  const joined = { endpoint, client, rows, conflicts, refused, pages, complete };
  if (!complete) joined.why = localize("legistar-reader.index.every_page_given_was_full", "every page given was full, so a further page may exist");
  return joined;
}

/* ------------------------------------------------------------------------- *
 * The content type.
 * ------------------------------------------------------------------------- */

/** Read a capture into rows (R2–R10). Throws only when the capture is not one `detect` matches.
 *  @param {LegistarCtx | null | undefined} ctx
 *  @returns {LegistarReading}
 *  @throws {Error} `legistar-reader: <why>` when the capture is not one `detect` matches */
export function parse(ctx) {
  const c = capture(ctx);
  if (c.why !== undefined) throw new Error(`legistar-reader: ${c.why}`);
  const spec = ENDPOINTS[c.endpoint];
  const read = READERS[c.endpoint];
  const at = typeof ctx?.at === "string" ? ctx.at : null;
  /** @type {Row[]} */
  const rows = c.objects.map((o, i) => {
    const r = read(o, ctx, at);
    const id = o[spec.id];
    return {
      kind: spec.kind, key: `legistar:${spec.kind}:${id}`, label: r.label,
      ids: scrubObject(r.ids), facts: scrubObject(r.facts), ...scrubObject(r.extra || {}),
      source: i, assertion: "system", basis: BASIS,
    };
  });
  if (c.endpoint === "persons") sameNames(rows);
  const page = pageOf(c, rows.length);
  if (page) page.next = page.may_continue ? nextPage(ctx?.locator, page) : null;
  return {
    endpoint: c.endpoint, client: c.client, rows, page,
    facts: { client: c.client, endpoint: c.endpoint, record: c.record, count: rows.length, at,
             assertion: "system", basis: BASIS },
  };
}

/* R5: two persons whose names fold to one are both read, each naming the other; nothing merges. */
/** @param {Row[]} rows */
function sameNames(rows) {
  const by = new Map(/** @type {[string, Row[]][]} */ ([]));
  for (const r of rows) {
    const n = r.facts.name_normal;
    if (typeof n !== "string" || !n) continue;
    let group = by.get(n);
    if (!group) { group = []; by.set(n, group); }
    group.push(r);
  }
  for (const group of by.values()) {
    if (group.length < 2) continue;
    for (const r of group) r.same_name_as = group.filter((x) => x !== r).map((x) => x.ids.PersonId ?? null);
  }
}

/** Is this a Legistar Web API capture of an endpoint this reader reads? (R1)
 *  @param {LegistarCtx | null | undefined} ctx
 *  @returns {LegistarDetection} */
export function detect(ctx) {
  const c = capture(ctx);
  if (c.why !== undefined) return { match: false, confidence: CONFIDENCE.NONE, signals: [], why: c.why };
  return { match: true, confidence: CONFIDENCE.CERTAIN,
           signals: [localize("legistar-reader.index.a_legistar_web_api_address", "a Legistar Web API address of {client}/{endpoint}", { client: String(c.client), endpoint: String(c.endpoint) }),
                     `${c.objects.length} ${c.endpoint} row${c.objects.length === 1 ? "" : "s"}, each carrying ${ENDPOINTS[c.endpoint].id}`] };
}

/** @type {{ [kind: string]: string[] | undefined }} */
const OUTCOME = { vote: ["value"], event_item: ["passed"] };
/** @type {{ [kind: string]: string[] | undefined }} */
const NAMES = { body: ["name"], person: ["name"] };
/** @type {{ kind: string, event: EventType }[]} */
const PUBLISHED = [{ kind: "agenda", event: "agenda_published" }, { kind: "minutes", event: "minutes_published" }];

/* An event of the catalogue with its detail, as `event` builds it (its kind and grade first). */
/** @param {EventType} type @param {EventDetail} detail @returns {LegistarEvent} */
const emit = (type, detail) => ({ ...event(type, detail), ...detail });

/** Compare two readings of one address by row key (R12).
 *  @param {Listing | null | undefined} before
 *  @param {Listing | null | undefined} after
 *  @returns {LegistarAssessment} */
export function assess(before, after) {
  const a = before && Array.isArray(before.rows) ? before.rows : null;
  const b = after && Array.isArray(after.rows) ? after.rows : null;
  if (!before || !after || !a || !b || !a.length || !b.length)
    return { meaningful: null, significance: null, events: [], confirmed: null,
             why: localize("legistar-reader.index.one_of_the_two_readings", "one of the two readings holds no rows, so an emptied list cannot be told from a failed read and nothing is claimed either way") };
  if (before.endpoint !== after.endpoint || before.client !== after.client)
    return { meaningful: null, significance: null, events: [], confirmed: null,
             why: localize("legistar-reader.index.the_two_readings_are_of", "the two readings are of different lists ({client}/{endpoint}, {client_2}/{endpoint_2})", { client: String(before.client), endpoint: String(before.endpoint), client_2: String(after.client), endpoint_2: String(after.endpoint) }) };
  /** @type {RowDiff} docprofile's `diffEntities` answers which rows went, came and moved */
  const d = diffEntities(a, b);
  /** @type {LegistarEvent[]} */
  const events = [];
  for (const e of d.gone)
    events.push(emit("delisted", { key: e.key, label: e.label ?? null, why: localize("legistar-reader.index.a_kind_row_legistar_listed", "a {kind} row Legistar listed is no longer listed", { kind: String(e.kind) }) }));
  for (const e of d.appeared)
    events.push(e.kind === "event"
      ? emit("scheduled", { key: e.key, label: e.label ?? null, why: localize("legistar-reader.index.a_meeting_was_added_to", "a meeting was added to Legistar's list") })
      : emit("item_added", { key: e.key, label: e.label ?? null, why: localize("legistar-reader.index.a_kind_row_was_added", "a {kind} row was added to Legistar's list", { kind: String(e.kind) }) }));
  for (const alt of d.altered) {
    const r = alt.entity, f = new Map(alt.moved.map((m) => [m.fact, m]));
    /** @param {string} k */
    const take = (k) => { const m = f.get(k); f.delete(k); return m; };
    if (r.kind === "event") {
      const st = take("status");
      if (st && st.now === "cancelled")
        events.push(emit("cancelled", { key: r.key, label: r.label ?? null, was: st.was, now: st.now, why: localize("legistar-reader.index.a_meeting_is_now_marked", "a meeting is now marked cancelled") }));
      else if (st) f.set("status", st);
      const dt = take("date"), tm = take("time");
      if (dt || tm)
        events.push(emit("rescheduled", { key: r.key, label: r.label ?? null, was: { date: alt.was.facts.date, time: alt.was.facts.time },
                      now: { date: r.facts.date, time: r.facts.time }, why: localize("legistar-reader.index.a_meetings_date_or_time", "a meeting's date or time moved") }));
      for (const { kind, event: published } of PUBLISHED) {
        const m = take(`${kind}_last_published`);
        if (!m) continue;
        if (m.now == null) { f.set(`${kind}_last_published`, m); continue; }
        events.push(emit(published, { key: r.key, label: r.label ?? null, was: m.was, now: m.now, label_of_time: PUBLISHED_LABEL,
                      why: localize("legistar-reader.index.legistars_kind_for_this_meeting", "Legistar's {kind} for this meeting carries a new last-publication time", { kind: String(kind) }) }));
      }
    }
    for (const k of OUTCOME[r.kind] || []) {
      const m = take(k);
      if (m) events.push(emit("outcome_changed", { key: r.key, label: r.label ?? null, fact: k, was: m.was, now: m.now,
                          why: localize("legistar-reader.index.a_recorded_v1_changed", "a recorded {v1} changed", { v1: String(r.kind === "vote" ? "vote" : "outcome") }) }));
    }
    for (const k of NAMES[r.kind] || []) {
      const m = take(k);
      if (m) events.push(emit("renamed", { key: r.key, label: r.label ?? null, was: m.was, now: m.now, why: `a ${r.kind}'s name changed` }));
    }
    for (const m of f.values())
      events.push(emit("item_changed", { key: r.key, label: r.label ?? null, fact: m.fact, was: m.was, now: m.now,
                    why: `a ${r.kind}'s ${m.fact} changed` }));
  }
  bySeverity(events);
  const changed = new Set([...d.altered.map((x) => x.entity.key)]);
  const intact = a.filter((r) => !changed.has(r.key) && b.some((x) => x.key === r.key)).length;
  return {
    meaningful: isMeaningful(events), significance: worstSignificance(events), events,
    confirmed: intact ? { entries: b.length, intact } : null,
    why: events.length ? localize("legistar-reader.index.intact_of_length_rows_unchanged", "{intact} of {length} rows unchanged; {length_2} change{v1}", { intact: String(intact), length: String(a.length), length_2: String(events.length), v1: String(events.length === 1 ? "" : "s") })
                       : localize("legistar-reader.index.all_length_rows_unchanged", "all {length} rows unchanged", { length: String(b.length) }),
  };
}

/** The content type (R1): its key, label and contract, and its three functions. */
export const legistar = Object.freeze({
  key: KEY, label: localize("legistar-reader.index.legistar_web_api_capture", "Legistar Web API capture"), version: 1, contract: CONTRACT.MEMBERSHIP,
  detect, parse, assess,
});
/** @typedef {typeof legistar} LegistarType */

/* Registering twice on one registry registers nothing the second time (as doctypes R2). */
/** @type {WeakSet<object>} */
const REGISTERED = new WeakSet();
/** Register this content type through `docprofile`'s registry seam (R1; as `doctypes` does).
 *  @param {(type: LegistarType) => unknown} register docprofile's `register`
 *  @returns {void}
 *  @throws {TypeError} when `register` is not a function */
export function registerLegistar(register) {
  if (typeof register !== "function") throw new TypeError("legistar-reader: registerLegistar needs docprofile's register");
  if (REGISTERED.has(register)) return;
  REGISTERED.add(register);
  register(legistar);
}

export default legistar;
