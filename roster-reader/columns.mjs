/* `rosterColumns(header, view)` (R6): the roles of a captured roster or payroll table's columns, named
 * from the header words the view supplies (`roster_headers`, each `{role, pattern, basis}`).
 *
 * "ROSTERS STAY TABLES" (ladders §2 PEOPLE). This reads the HEADER only: it never reads, copies or
 * returns a row, so a reader that holds the table reads its rows through these roles, in place. A
 * contact column (phone, address, personal e-mail) is named `contact` so that reader can leave it unread
 * (R4). */
import { vocabulary, vocabRegex } from "../docprofile/registry.mjs";
import { localize } from "../bio-plane/src/setup-words/index.mjs";

/**
 * One column of a captured table, as `rosterColumns` names it (R6): its place, its header cell (its text where it has
 * text, else the cell as captured, or null), its role or null, and why it has none.
 * @typedef {NamedColumn | UnnamedColumn} ColumnRole
 */
/**
 * A column whose header names one role.
 * @typedef {Object} NamedColumn
 * @property {number} index
 * @property {string} header
 * @property {Role} role
 * @property {null} why
 */
/**
 * A column no role is named for, and why.
 * @typedef {Object} UnnamedColumn
 * @property {number} index
 * @property {{} | null} header
 * @property {null} role
 * @property {string} why
 */
/**
 * A role `rosterColumns` names a column (R6).
 * @typedef {"name" | "title" | "unit" | "start" | "end" | "as_of" | "employee_id" | "contact"} Role
 */
/**
 * What `rosterColumns` answers (R6, R11): whether the table is a roster, its columns' roles, and why it is not one;
 * `skipped_why` where some of the view's header entries were not used.
 * @typedef {Object} RosterColumns
 * @property {boolean} roster
 * @property {ColumnRole[]} roles
 * @property {string | null} why
 * @property {string} [skipped_why]
 */
/**
 * One of the view's roster header words, compiled, with the role it names.
 * @typedef {Object} HeaderWord
 * @property {Role} role
 * @property {RegExp} re
 */

/** @import { ReaderView, ViewContext } from "../docprofile/doctypes/index.mjs" */
/** @type {readonly Role[]} */
export const ROLES = Object.freeze(["name", "title", "unit", "start", "end", "as_of", "employee_id", "contact"]);

/** The roles of a header's columns. `header` is the list of the table's header cells as captured. */
/** @param {unknown} header the table's header cells as captured, a list
 *  @param {ReaderView | null} [view] the reader view whose `roster_headers` name the roles
 *  @returns {RosterColumns} */
export function rosterColumns(header, view) {
  if (!Array.isArray(header))
    return { roster: false, roles: [], why: localize("roster-reader.columns.no_header_was_given", "no header was given: a table's roles are named from its header cells, a list") };
  /** @type {ViewContext} */
  const ctx = { view: view && typeof view === "object" ? view : undefined };
  /** @type {HeaderWord[]} */
  const entries = [];
  let skipped = 0;
  for (const e of vocabulary(ctx, "roster_headers")) {
    const role = ROLES.find((r) => r === e.role);
    const re = role !== undefined ? vocabRegex(e.pattern) : null;
    if (re && role !== undefined) entries.push({ role, re }); else skipped++;
  }
  /** @type {readonly unknown[]} */
  const cells = header;
  /** @type {ColumnRole[]} */
  const roles = cells.map((cell, index) => {
    const text = typeof cell === "string" ? cell.replace(/\s+/g, " ").trim() : "";
    if (!text) return { index, header: cell ?? null, role: null, why: localize("roster-reader.columns.the_column_has_no_header", "the column has no header text, so no role is named") };
    const hit = [...new Set(entries.filter((x) => { x.re.lastIndex = 0; return x.re.test(text); }).map((x) => x.role))];
    const only = hit[0];
    if (hit.length === 1 && only !== undefined) return { index, header: text, role: only, why: null };
    if (hit.length > 1) return { index, header: text, role: null, why: localize("roster-reader.columns.its_header_matches_the_views", "its header matches the view's words for more than one role ({hit}), so no role is named by guess", { hit: String(hit.join(", ")) }) };
    return { index, header: text, role: null,
             why: entries.length ? localize("roster-reader.columns.no_header_word_in_the_view", "no header word in the view names a role for it")
                                 : localize("roster-reader.columns.the_view_supplies_no_roster", "the view supplies no roster header words, so no column's role can be named") };
  });
  /** @param {Role} r @returns {boolean} */
  const has = (r) => roles.some((c) => c.role === r);
  const roster = has("name") || has("employee_id");
  /** @type {RosterColumns} */
  const out = {
    roster,
    roles,
    why: roster ? null : localize("roster-reader.columns.no_column_is_named_name", "no column is named `name` or `employee_id`, so this table is not read as a roster{v1}", { v1: String(entries.length ? "" : " (the view supplies no roster header words)") }),
  };
  if (skipped) out.skipped_why = localize("roster-reader.columns.skipped_roster_header_entr_v1", "{skipped} roster header entr{v1} in the view name no known role or do not compile, and were not used", { skipped: String(skipped), v1: String(skipped === 1 ? "y" : "ies") });
  return out;
}
