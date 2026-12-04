/* `rosterSource(reads)` (R12; N614, K1505 (6), K1683; `people` R18, R19): the roster source `people.staffingAt`
 * asks, in place of the one `plane` registered that answered "held as a table, not read".
 *
 * THIS MODULE HOLDS NO STORE (layer 1). `reads({organisation, viewer})` is the store's read, composed and handed in
 * by the composition root: it answers the held roster documents and roster tables of that organisation that the
 * viewer may see. Which captures and tables those are is `plane`'s choice (its composition), never this module's;
 * this source only reads what it is handed, a document by R2 (`staff_roster`'s `parse`) and a table's columns by R6
 * (`rosterColumns`), and answers each as `{source, as_of, rows}`.
 *
 * WHAT `reads` ANSWERS, read leniently because the store's shape is `plane`'s: a list of items, or `{items, view}`
 * (or `{rosters, view}`), or a refusal `{ok: false, why}`. An item is
 *   - a TABLE when it carries `header` (its header cells) and `rows` (each a list of cells in the header's order,
 *     or an object keyed by header text): `{source, header, rows, as_of?, view?}`;
 *   - a DOCUMENT otherwise: `{source, text, type?, view?, at?}`, `text` a string or interface I2's text shape, read
 *     as docprofile's `readText` reads it (`flattenText`, `makeLocator`). `type: "org_chart"` is read by R3: a
 *     post that names its holder on its own line is a row `{name, title}`; a box with no name is not a row.
 * The view an item is read under is its own `view`, else the answer's, else docprofile's reader view (K39).
 *
 * EVERYTHING IS A READING (R10). Each roster states its own `as_of`; nothing here says that a row's person held
 * the post at `at`, which is answered back only as the date asked. A contact column is never read and a contact
 * point inside a cell is left unread (R4). Nothing is written. It never throws: a `reads` that is absent, throws,
 * answers a promise or answers nothing usable gives the level "held as a table, not read" with why, and an item
 * that cannot be read is named in `unread` with why (R11). */
import { flattenText, makeLocator, readerView } from "../docprofile/registry.mjs";
import staffRoster from "./staff-roster.mjs";
import orgChart from "./org-chart.mjs";
import { rosterColumns } from "./columns.mjs";
import { withoutContacts } from "./lines.mjs";
import { word, localize } from "../bio-plane/src/setup-words/index.mjs";
/** @import { ReadingSource, ReaderView, DoctypeContext } from "../docprofile/doctypes/index.mjs" */
/** @import { StaffRosterReading } from "./staff-roster.mjs" */
/** @import { OrgChartReading } from "./org-chart.mjs" */
/** @import { Role } from "./columns.mjs" */

/**
 * What a roster source is asked (`people` R19): the organisation, the date asked and the viewer.
 * @typedef {Object} RosterQuery
 * @property {string | null} [organisation]
 * @property {string | null} [at]
 * @property {string | null} [viewer]
 */
/**
 * What the store's read is asked: the organisation and the viewer.
 * @typedef {Object} ReadsQuery
 * @property {string | null} organisation
 * @property {string | null} viewer
 */
/**
 * The store's read the composition root hands in (R12): it answers the held roster documents and roster tables of the
 * organisation the viewer may see, in the item shapes this module reads, read leniently.
 * @typedef {(q: ReadsQuery) => unknown} RosterReads
 */
/**
 * What `reads` answers, as this module reads it (R12's own format): a list of items, or `{items, view}` or
 * `{rosters, view}`, or a refusal `{ok: false, why}`; a promise is not waited for.
 * @typedef {Object} ReadsAnswerShape
 * @property {unknown} [then]
 * @property {unknown} [ok]
 * @property {unknown} [why]
 * @property {unknown} [reason]
 * @property {unknown} [items]
 * @property {unknown} [rosters]
 * @property {ReaderView | null} [view]
 */
/**
 * One held item, as this module reads it (R12's own format): a table carries `header` and `rows` (each a list of cells
 * in the header's order, or an object keyed by header text); a document carries `text`.
 * @typedef {Object} HeldItemShape
 * @property {unknown} [source]
 * @property {unknown} [header]
 * @property {(unknown[] | {[header: string]: unknown} | null | undefined)[]} [rows]
 * @property {unknown} [text]
 * @property {unknown} [type]
 * @property {string | null} [at]
 * @property {unknown} [as_of]
 * @property {ReaderView | null} [view]
 */
/**
 * Where a table's row stands: the held table's source and the row's place in it.
 * @typedef {Object} TableRowSource
 * @property {{} | null} roster
 * @property {number} row
 */
/**
 * A row of a held roster, as the roster states it (R12): a document's row as R2 reads it, a chart's post that names
 * its holder, or a table's row read through its columns' roles; a contact column is never read.
 * @typedef {Object} HeldRow
 * @property {string} [name]
 * @property {string} [title]
 * @property {string} [unit]
 * @property {string} [start]
 * @property {string} [end]
 * @property {string} [employee_id]
 * @property {string} [as_of]
 * @property {string} [line]
 * @property {string} [why]
 * @property {ReadingSource | TableRowSource | null} [source]
 */
/**
 * A table's column as the answer names it.
 * @typedef {Object} HeldColumn
 * @property {number} index
 * @property {{} | null} header
 * @property {Role | null} role
 */
/**
 * One held roster, read (R12): its source as `reads` gave it, its own stated date, its rows, and why where it has none.
 * @typedef {Object} HeldRoster
 * @property {{} | null} source
 * @property {string | null} as_of
 * @property {HeldRow[]} rows
 * @property {string} [as_of_text]
 * @property {string | null} [as_of_why]
 * @property {string | null} [organisation]
 * @property {string} [rows_why]
 * @property {string} [why]
 * @property {HeldColumn[]} [columns]
 * @property {string} [columns_why]
 */
/**
 * A held item that could not be read, and why (R11).
 * @typedef {Object} Unread
 * @property {{} | null} source
 * @property {string | null} why
 */
/**
 * What a roster source answers (R12): the level, the rosters read, the organisation and date asked, the items that
 * could not be read, and why where no roster was read.
 * @typedef {Object} RosterAnswer
 * @property {string} level
 * @property {HeldRoster[]} rosters
 * @property {string | null} organisation
 * @property {string | null} at
 * @property {Unread[]} [unread]
 * @property {string} [why]
 */
/**
 * A roster source (`people` R19): asked for an organisation and a date (a `RosterQuery`), it answers at once and never
 * throws, whatever it is asked.
 * @typedef {(q?: unknown) => RosterAnswer} RosterSourceFn
 */
/**
 * One item read: a roster, or why it could not be read.
 * @typedef {{unread: Unread, roster?: undefined} | {roster: HeldRoster, unread?: undefined}} ItemRead
 */
/**
 * A column a table's row is read through: a row role or the row's own date.
 * @typedef {Object} ReadColumn
 * @property {number} index
 * @property {string} header
 * @property {"name" | "title" | "unit" | "start" | "end" | "employee_id" | "as_of"} role
 */

export const LEVEL_READ = localize("roster-reader.source.held_as_a_table_read", "held as a table, read by roster-reader");
export const LEVEL_NOT_READ = word("people.held_as_a_table_not");
/* The roles a row carries into the answer, in R12's order. `as_of` is a table's stated date, `contact` never read. */
/** @type {readonly ("name" | "title" | "unit" | "start" | "end" | "employee_id")[]} */
const ROW_ROLES = ["name", "title", "unit", "start", "end", "employee_id"];

/** @param {{organisation: string | null, at: string | null}} base @param {string} why @returns {RosterAnswer} */
const notRead = (base, why) => {
  /** @type {HeldRoster[]} */
  const none = [];
  return { level: LEVEL_NOT_READ, rosters: none, organisation: base.organisation, at: base.at, why };
};
/** @param {unknown} e @returns {string} */
const msg = (e) => String(((typeof e === "object" || typeof e === "function") && e !== null && "message" in e ? e.message : e) || e).slice(0, 200);

/** @param {RosterReads | null | undefined} reads the store's read the composition root hands in
 *  @returns {RosterSourceFn} */
export function rosterSource(reads) {
  /** @param {unknown} [q] a `RosterQuery` @returns {RosterAnswer} */
  return function source(q) {
    /** @type {RosterQuery} */
    const query = q && typeof q === "object" ? /** @type {RosterQuery} */ (q) : {};
    const { organisation = null, at = null, viewer = null } = query;
    const base = { organisation, at };
    if (typeof reads !== "function")
      return notRead(base, localize("roster-reader.source.no_read_of_the_store", "no read of the store was handed to roster-reader, so no held roster is read"));
    /** @type {unknown} */
    let answered;
    try { answered = reads({ organisation, viewer }); }
    catch (e) { return notRead(base, localize("roster-reader.source.the_stores_read_of_held", "the store's read of held rosters failed ({msg}), so no held roster is read", { msg: String(msg(e)) })); }
    const got = /** @type {ReadsAnswerShape | null | undefined} */ (answered);
    if (got && typeof got.then === "function") {
      got.then(null, () => {});
      return notRead(base, localize("roster-reader.source.the_stores_read_answered_later", "the store's read answered later (a promise), and a roster source answers at once, so no held roster is read"));
    }
    if (got && typeof got === "object" && !Array.isArray(got) && got.ok === false)
      return notRead(base, localize("roster-reader.source.the_stores_read_refused_v1", "the store's read refused{v1}, so no held roster is read", { v1: String(got.why || got.reason ? ` (${got.why || got.reason})` : "") }));
    const items = Array.isArray(got) ? got : got && typeof got === "object" ? (got.items || got.rosters) : null;
    if (!Array.isArray(items))
      return notRead(base, localize("roster-reader.source.the_stores_read_answered_no", "the store's read answered no list of held rosters, so no held roster is read"));
    const fallbackView = got && !Array.isArray(got) && got.view && typeof got.view === "object" ? got.view : null;
    /** @type {HeldRoster[]} */
    const rosters = [];
    /** @type {Unread[]} */
    const unread = [];
    for (const item of items) {
      /** @type {ItemRead} */
      let r;
      try { r = readItem(item, fallbackView); }
      catch (e) { r = { unread: { source: sourceOf(item), why: localize("roster-reader.source.reading_it_failed_msg", "reading it failed ({msg})", { msg: String(msg(e)) }) } }; }
      if (r.unread) unread.push(r.unread); else if (r.roster) rosters.push(r.roster);
    }
    /** @type {RosterAnswer} */
    const out = { level: LEVEL_READ, rosters, organisation, at };
    if (unread.length) out.unread = unread;
    if (!rosters.length)
      out.why = items.length
        ? localize("roster-reader.source.length_held_roster_s_of", "{length} held roster(s) of this organisation the viewer may see, none of which could be read as a roster", { length: String(items.length) })
        : localize("roster-reader.source.no_roster_document_or_roster", "no roster document or roster table of this organisation is held that the viewer may see");
    return out;
  };
}

/** @param {unknown} item @returns {{} | null} */
const sourceOf = (item) => (item && typeof item === "object" && "source" in item ? item.source ?? null : null);
/** @param {HeldItemShape} item @param {ReaderView | null} fallback @returns {ReaderView} */
const viewOf = (item, fallback) => readerView({ view: item.view && typeof item.view === "object" ? item.view : fallback });

/** @param {unknown} value @param {ReaderView | null} fallbackView @returns {ItemRead} */
function readItem(value, fallbackView) {
  if (!value || typeof value !== "object") return { unread: { source: null, why: localize("roster-reader.source.the_item_is_not_a", "the item is not a held roster: it is not an object") } };
  const item = /** @type {HeldItemShape} */ (value);
  if (Array.isArray(item.header) || "rows" in item) return readTable(item, viewOf(item, fallbackView));
  return readDocument(item, viewOf(item, fallbackView));
}

/* A document, by R2 (or R3 for a chart): its rows as its lines state them, placed where its own text's segment
   map says, and its own stated date. */
/** @param {HeldItemShape} item @param {ReaderView} view @returns {ItemRead} */
function readDocument(item, view) {
  const source = sourceOf(item);
  const supplied = item.text;
  if (!(typeof supplied === "string" || (supplied && typeof supplied === "object")))
    return { unread: { source, why: localize("roster-reader.source.the_held_document_carries_no", "the held document carries no text to read its rows from") } };
  const f = flattenText(supplied);
  if (!f.text || !f.text.trim()) return { unread: { source, why: localize("roster-reader.source.no_text_was_read_from", "no text was read from the held document, so it has no rows to read") } };
  /** @type {DoctypeContext} */
  const ctx = { text: f.text, view, locate: makeLocator(f.segments), at: item.at ?? null };
  const chart = item.type === "org_chart";
  /** @type {StaffRosterReading | OrgChartReading} */
  const p = (chart ? orgChart : staffRoster).parse(ctx);
  /** @type {HeldRow[]} */
  const rows = "posts" in p
    ? p.posts.flatMap((x) => (x.name ? [{ name: x.name, title: x.label, source: x.source }] : []))
    : p.rows.map((r) => ({ ...r }));
  /** @type {HeldRoster} */
  const roster = { source, as_of: p.as_of ? p.as_of.date ?? null : null, rows };
  if (p.as_of) roster.as_of_text = p.as_of.text;
  else roster.as_of_why = p.as_of_why;
  const asOfWhy = p.as_of && "why" in p.as_of ? p.as_of.why : undefined;
  if (p.as_of && p.as_of.date == null && asOfWhy) roster.as_of_why = String(asOfWhy);
  roster.organisation = p.organisation ? p.organisation.text : null;
  if (chart) roster.rows_why = localize("roster-reader.source.an_organisation_chart_a_row", "an organisation chart: a row is a post whose holder is named on its own line; a box with no name, and any reporting line the drawing shows, are not rows");
  if (!rows.length) roster.why = chart ? localize("roster-reader.source.no_post_in_the_chart", "no post in the chart names its holder on its own line") : localize("roster-reader.source.no_line_of_the_document", "no line of the document reads as a roster row");
  return { roster };
}

/* A table, by R6: its columns' roles from its header, each row read through them in place; a column with no role
   or a contact column is never read. */
/** @param {HeldItemShape} item @param {ReaderView} view @returns {ItemRead} */
function readTable(item, view) {
  const source = sourceOf(item);
  if (!Array.isArray(item.header)) return { unread: { source, why: localize("roster-reader.source.the_held_table_carries_no", "the held table carries no header, so its columns' roles cannot be named") } };
  const cols = rosterColumns(item.header, view);
  if (!cols.roster) return { unread: { source, why: cols.why } };
  if (!Array.isArray(item.rows)) return { unread: { source, why: localize("roster-reader.source.the_held_table_carries_no_2", "the held table carries no rows") } };
  /** @type {ReadColumn[]} */
  const byRole = [];
  for (const c of cols.roles) { const role = c.role; if (role !== null && role !== "contact") byRole.push({ ...c, role }); }
  /** @param {unknown[] | {[header: string]: unknown} | null | undefined} row @param {ReadColumn} c @returns {string | null} */
  const cell = (row, c) => {
    const v = Array.isArray(row) ? row[c.index] : row && typeof row === "object" ? row[c.header] : undefined;
    if (v == null) return null;
    const t = withoutContacts(String(v)).text;
    return t ? t : null;
  };
  /** @type {HeldRow[]} */
  const rows = [];
  item.rows.forEach((row, i) => {
    /** @type {HeldRow} */
    const out = {};
    for (const c of byRole) {
      if (c.role === "as_of") continue;
      if (out[c.role] != null) continue;
      const v = cell(row, c);
      if (v != null) out[c.role] = v;
    }
    const asOf = byRole.filter((c) => c.role === "as_of").map((c) => cell(row, c)).find((v) => v != null);
    if (asOf != null) out.as_of = asOf;
    if (!ROW_ROLES.some((r) => out[r] != null)) return;
    out.source = { roster: source, row: i };
    rows.push(out);
  });
  /** @type {HeldRoster} */
  const roster = { source, as_of: typeof item.as_of === "string" && item.as_of ? item.as_of : null, rows };
  if (!roster.as_of) roster.as_of_why = localize("roster-reader.source.the_held_table_states_no", "the held table states no date of its own; a row's own `as_of` column, where it has one, is kept on the row");
  const unnamed = cols.roles.filter((c) => c.role === null).length, contact = cols.roles.filter((c) => c.role === "contact").length;
  roster.columns = cols.roles.map((c) => ({ index: c.index, header: c.header, role: c.role }));
  if (contact || unnamed)
    roster.columns_why = [contact ? localize("roster-reader.source.contact_contact_column_s_not", "{contact} contact column(s) not read", { contact: String(contact) }) : null, unnamed ? localize("roster-reader.source.unnamed_column_s_with_no", "{unnamed} column(s) with no role not read", { unnamed: String(unnamed) }) : null].filter(Boolean).join("; ");
  if (!rows.length) roster.why = localize("roster-reader.source.no_row_of_the_table", "no row of the table carries a value in a roster column");
  return { roster };
}
