/* court-doctypes: what the three register readers share (`build/requirements/court-doctypes.md`).
 *
 * A REGISTER is a proceeding's list of entries as its forum publishes it. Each reader below this file
 * reads one publishing system's page of it; this file holds what any of them needs: markup read as text
 * with its offsets kept, the address test against the view, the proceeding number through `id-spaces`,
 * the sealing statement, and the row diff `assess` (R10–R12).
 *
 * PURE (R13): no store, no network, no clock; nothing is fetched, a document link included. NO PLACE IN
 * CODE (R15): an address is matched only against the view's `systems` entries under this module's keys,
 * and a number only against the view's `proceeding` forms; what stays here is each publishing system's own
 * page structure, which is the same wherever it is published. AS WRITTEN (R14): every value is the page's
 * own text with its markup removed and its white space collapsed; nothing is inferred, completed or
 * corrected, and a value the page does not state is `null` with why. */
/** @import { Entity, EntityFact, ReaderView, ReadingSource } from "../docprofile/doctypes/index.mjs" */
/** @import { CatalogueEvent, Confidence, EventType, Significance } from "../docprofile/registry.mjs" */
/** @import { Recognised, SystemOf } from "../bio-plane/src/idspaces.mjs" */
/**
 * Where a capture came from (R2): `"member"`, or an object whose `kind` is `"member"`, for a member's own capture made in their
 * own browser; anything else (a fetch, none) is not one.
 * @typedef {string | { readonly kind?: unknown } | null} CaptureOrigin
 */
/**
 * The locator a reader is handed: the source of the part an offset into `ctx.text` falls in, or null (docprofile R34).
 * @typedef {(offset: number) => ReadingSource | null | undefined} Locate
 */
/**
 * What a type is handed: docprofile's reading context, as far as this module reads it (R1, R2, R3, R17).
 * @typedef {Object} RegisterCtx
 * @property {string | null | undefined} [text] the page's markup
 * @property {string | null | undefined} [locator] the address the capture was made at
 * @property {ReaderView | null | undefined} [view] the combined view of the active profiles
 * @property {Locate | undefined} [locate]
 * @property {string | null | undefined} [at]
 * @property {CaptureOrigin | undefined} [origin]
 */
/**
 * One element of a page, balanced: where it opens and ends, and its inner markup with where that starts.
 * @typedef {Object} PageElement
 * @property {number} start
 * @property {number} end
 * @property {number} innerStart
 * @property {string} inner
 */
/**
 * An element found where a pattern matched, with that match.
 * @typedef {Object} FoundElement
 * @property {number} start
 * @property {number} end
 * @property {number} innerStart
 * @property {string} inner
 * @property {RegExpExecArray} match
 */
/**
 * A link in a fragment: its label as written (null for one with no text), its address, and where it was read.
 * @typedef {Object} FoundLink
 * @property {string | null} label
 * @property {string} href
 * @property {number} at
 */
/**
 * A row's document link (R5): the document and description it belongs to, its label as written, its address, and whether
 * following it costs money.
 * @typedef {Object} RowLink
 * @property {string | null} document
 * @property {string | null} description
 * @property {string} label
 * @property {string} href
 * @property {boolean} fee
 */
/**
 * A document a row lists (R5): its own label and its description, each as written.
 * @typedef {Object} RowDocument
 * @property {string | null} document
 * @property {string | null} description
 */
/**
 * What a row's text states about a document being sealed (R9): never this module's finding.
 * @typedef {"sealed" | "unsealed" | null} Sealing
 */
/**
 * One register row (R5, R6, R9): its key, the entry number the source assigns, and every field as written.
 * @typedef {Object} RegisterRow
 * @property {string} key
 * @property {string | null} entry_id
 * @property {string | null} date
 * @property {string | null} text
 * @property {string | null} filer
 * @property {string | null} kind_as_written
 * @property {RowLink[]} links
 * @property {RowDocument[]} documents
 * @property {Sealing} sealing
 * @property {ReadingSource | null} source
 */
/**
 * A row as a reader hands it to `row`: its key, and each field it read.
 * @typedef {Object} RowInput
 * @property {string} key
 * @property {string | null} [entry_id]
 * @property {string | null} [date]
 * @property {string | null} [text]
 * @property {string | null} [filer]
 * @property {string | null} [kind_as_written]
 * @property {RowLink[]} [links]
 * @property {RowDocument[]} [documents]
 * @property {ReadingSource | null} [source]
 */
/**
 * Why a proceeding's field is not given, by field (R3, R17).
 * @typedef {Object} ProceedingWhy
 * @property {string} [number]
 * @property {string} [caption]
 * @property {string} [forum_as_written]
 * @property {string} [kind_as_written]
 * @property {string} [status_as_written]
 * @property {string} [filed]
 * @property {string} [docket_number_core]
 */
/**
 * The proceeding as the page states it (R3): its number recognised through id-spaces or null, each field as written or null,
 * every labelled field as written, and why a field is not given.
 * @typedef {Object} Proceeding
 * @property {Recognised | null} number
 * @property {string | null} number_as_written
 * @property {string | null} caption
 * @property {string | null} forum_as_written
 * @property {string | null} kind_as_written
 * @property {string | null} status_as_written
 * @property {string | null} filed
 * @property {ReadingSource | null} source
 * @property {null} [docket_number_core]
 * @property {{ [label: string]: string | null }} fields_as_written
 * @property {ProceedingWhy} [why]
 */
/**
 * The proceeding's fields `assess` compares (R10), any of them absent.
 * @typedef {{ readonly number_as_written?: string | null, readonly caption?: string | null, readonly forum_as_written?: string | null, readonly kind_as_written?: string | null, readonly status_as_written?: string | null, readonly filed?: string | null }} ProceedingFacts
 */
/**
 * A party, judge, commissioner or staff member the page names (R4): the name and the role only as written.
 * @typedef {Object} Party
 * @property {string} name
 * @property {string | null} role_as_written
 * @property {string | null} [assigned_as_written]
 * @property {ReadingSource | null} source
 */
/**
 * The register's pagination as it states it (R8).
 * @typedef {Object} RegisterPage
 * @property {number | null} n
 * @property {number | null} of
 * @property {boolean} may_continue
 */
/**
 * A page's pagination and whether the reading is complete, with why not (R8, R17).
 * @typedef {Object} Pagination
 * @property {RegisterPage} page
 * @property {boolean} complete
 * @property {string | null} complete_why
 */
/**
 * A register entry a reader could not key, and why (R17).
 * @typedef {Object} Unkeyed
 * @property {number} at
 * @property {string} why
 */
/**
 * What a reader notes beside its reading.
 * @typedef {Object} ReadingNotes
 * @property {Unkeyed[]} unkeyed
 */
/**
 * A reading of one register page (R3 to R8, R12, R17): the proceeding, its parties, its rows and how they are keyed, the
 * pagination, whether the reading is provisional, whether the page holds a register, the rows' entities, and `failed` with
 * why when the page held no register rows.
 * @typedef {Object} RegisterReading
 * @property {string} type
 * @property {Proceeding} proceeding
 * @property {Party[]} parties
 * @property {RegisterRow[]} rows
 * @property {string} key_basis
 * @property {boolean} complete
 * @property {string | null} complete_why
 * @property {RegisterPage} page
 * @property {boolean} provisional
 * @property {boolean} register
 * @property {Entity[]} entities
 * @property {string | null} at
 * @property {string} [failed]
 * @property {ReadingNotes} [notes]
 */
/**
 * What a reader hands `reading` to assemble.
 * @typedef {Object} ReadingInput
 * @property {string} type
 * @property {Proceeding} proceeding
 * @property {Party[]} parties
 * @property {RegisterRow[]} rows
 * @property {string} key_basis
 * @property {Pagination} pagination
 * @property {boolean} provisional
 * @property {boolean} [register]
 * @property {string | null} [at]
 * @property {string | null} [failed]
 * @property {ReadingNotes | null} [notes]
 */
/**
 * A reading as `assess` reads it (R10 to R12): any part of it may be absent, and nothing of it is written.
 * @typedef {{ readonly type?: string, readonly proceeding?: ProceedingFacts | null, readonly parties?: Party[], readonly rows?: RegisterRow[], readonly key_basis?: string, readonly complete?: boolean, readonly register?: boolean, readonly entities?: Entity[], readonly failed?: string }} AssessedReading
 */
/**
 * A fact of a row before or after (R10): the links and documents as lists, any other fact as held.
 * @typedef {EntityFact | undefined | RowLink[] | RowDocument[]} RowFact
 */
/**
 * What an event of the register diff says beside its kind and grade (R10, R11).
 * @typedef {Object} RegisterEventDetail
 * @property {string} [key]
 * @property {string | null} [entry_id]
 * @property {string | null} [date]
 * @property {string | null} [text]
 * @property {string} [field]
 * @property {string} [party]
 * @property {string | null} [role_as_written]
 * @property {RowFact | null} [was]
 * @property {RowFact | null} [now]
 * @property {string} [counterpart]
 * @property {string} why
 */
/**
 * An event of the register diff (R10): a catalogue kind and grade (`site-profiles`), and what it says.
 * @typedef {Object} RegisterEvent
 * @property {EventType} type
 * @property {Significance} significance
 * @property {string} [key]
 * @property {string | null} [entry_id]
 * @property {string | null} [date]
 * @property {string | null} [text]
 * @property {string} [field]
 * @property {string} [party]
 * @property {string | null} [role_as_written]
 * @property {RowFact | null} [was]
 * @property {RowFact | null} [now]
 * @property {string} [counterpart]
 * @property {string} why
 */
/**
 * `assess`'s answer (R10 to R12), docprofile's L5 shape: whether the change is meaningful (derived from the events), the worst
 * grade, the events, what it confirmed unchanged, and why; a failed read claims nothing.
 * @typedef {Object} RegisterAssessment
 * @property {boolean | null} meaningful
 * @property {Significance | null} significance
 * @property {RegisterEvent[]} events
 * @property {{ rows: number, intact: number } | null} confirmed
 * @property {string} why
 */
/**
 * A type's `detect` answer (R1, R2, R17): whether it matched, at what confidence, the signals, and why when it is not CERTAIN.
 * @typedef {Object} RegisterDetection
 * @property {boolean} match
 * @property {Confidence} confidence
 * @property {string[]} signals
 * @property {string} [why]
 */
/**
 * The address test's answer (R1, R15): the system's name, or why the address is not one of it.
 * @typedef {{ ok: true, name: string } | { ok: false, why: string }} AddressAnswer
 */
/**
 * The proceeding's number as recognised, or null with why (R3, R17).
 * @typedef {Object} ProceedingNumber
 * @property {Recognised | null} number
 * @property {string | null} why
 */
/**
 * One of the three content types (R1 to R12), in docprofile's content-type shape: its key, label and version, its watching
 * contract, and its three answers.
 * @typedef {Object} CourtType
 * @property {string} key
 * @property {string} label
 * @property {number} version
 * @property {string} contract
 * @property {(ctx: RegisterCtx | null | undefined) => RegisterDetection} detect
 * @property {(ctx: RegisterCtx | null | undefined) => RegisterReading} parse
 * @property {(before: AssessedReading | null | undefined, after: AssessedReading | null | undefined) => RegisterAssessment} assess
 */
/**
 * What `detectAnswer` is handed by a reader.
 * @typedef {Object} DetectInput
 * @property {RegisterCtx | null | undefined} ctx
 * @property {string} key
 * @property {string} label
 * @property {boolean} structure
 * @property {string[]} structureSignals
 * @property {string} what
 */
import { CONFIDENCE, CONTRACT, entity, diffEntities, readerView } from "../docprofile/doctypes/index.mjs";
import { event, worstSignificance, isMeaningful, bySeverity } from "../docprofile/registry.mjs";
import { recognise, systemOf } from "../bio-plane/src/idspaces.mjs";
import { localize } from "../bio-plane/src/setup-words/index.mjs";

export { CONFIDENCE, CONTRACT };

/* ------------------------------------------------------------------ markup, read as text */

/* One tag, its attributes read so that a `>` inside a quoted value (a tooltip holding markup) does not
   end it. */
export const TAG = String.raw`(?:[^>"']|"[^"]*"|'[^']*')*`;

/** @type {ReadonlyMap<string, string>} */
const NAMED = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["nbsp", " "], ["shy", ""]]);

/** Character references decoded, the numeric ones and the few named ones these pages use.
 *  @param {unknown} s any value; null or absent is no text
 *  @returns {string} */
export function decode(s) {
  return String(s == null ? "" : s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, /** @param {string} m @param {string} r @returns {string} */ (m, r) => {
    if (r[0] === "#") {
      const n = r[1] === "x" || r[1] === "X" ? parseInt(r.slice(2), 16) : parseInt(r.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return NAMED.get(r.toLowerCase()) ?? m;
  });
}

/* Tags that end a run of text: a line break or a block. Every other tag (a span, a link, emphasis) joins
   the text on either side as written, so "Doc<span>&shy;ument</span>" reads "Document". */
const BLOCK = /^(?:br|p|div|td|th|tr|li|ul|ol|table|tbody|thead|h[1-6]|dd|dt|dl|section|article|header|footer|form|label)$/i;

/** A fragment of markup as the text a member reads: scripts and styles dropped, tags removed (a block or
 *  a line break reads as a space), references decoded, white space collapsed.
 *  @param {unknown} html any value; null or absent is no text
 *  @returns {string} */
export function textOf(html) {
  const s = String(html == null ? "" : html)
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(new RegExp(`<\\/?([a-zA-Z][a-zA-Z0-9]*)${TAG}>`, "g"), /** @param {string} m @param {string} name @returns {string} */ (m, name) => (BLOCK.test(name) ? " " : ""));
  return decode(s).replace(/\s+/g, " ").trim();
}

/** A value as written, or null when the page gives no text for it.
 *  @param {unknown} html a fragment of markup; any other value reads as its text
 *  @returns {string | null} */
export const written = (html) => {
  const t = textOf(html);
  return t ? t : null;
};

/** The element that opens at `start` in `html` (a `<div …>` or any other tag), up to its balancing close
 *  tag, as `{start, end, inner, innerStart}`; null when it is not balanced. Only tags of the same name are
 *  counted, which is all a well-formed page needs.
 *  @param {string} html
 *  @param {number} start
 *  @returns {PageElement | null} */
export function element(html, start) {
  const open = new RegExp(`<([a-zA-Z][a-zA-Z0-9]*)${TAG}>`, "y");
  open.lastIndex = start;
  const m = open.exec(html);
  if (!m) return null;
  const name = (m[1] ?? "").toLowerCase();
  const innerStart = start + m[0].length;
  const any = new RegExp(`<(\\/?)${name}(?![a-zA-Z0-9])${TAG}>`, "gi");
  any.lastIndex = innerStart;
  let depth = 1;
  for (let t = any.exec(html); t; t = any.exec(html)) {
    if (t[0].endsWith("/>")) continue;
    depth += t[1] ? -1 : 1;
    if (depth === 0) return { start, end: t.index + t[0].length, innerStart, inner: html.slice(innerStart, t.index) };
  }
  return null;
}

/** Every element opening where `re` (global, matching at a tag's `<`) matches, balanced, in page order.
 *  @param {string} html
 *  @param {RegExp} re
 *  @returns {FoundElement[]} */
export function elements(html, re) {
  /** @type {FoundElement[]} */
  const out = [];
  re.lastIndex = 0;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const e = element(html, m.index);
    if (e) { out.push({ ...e, match: m }); re.lastIndex = e.end; }
  }
  return out;
}

/** The links in a fragment, each `{label, href}` with its label as written, in order, one per address.
 *  A link with no text (an icon) is kept only when no labelled link to that address is held.
 *  @param {unknown} html a fragment of markup
 *  @param {number} [base] the fragment's offset in the page, added to each link's `at`
 *  @returns {FoundLink[]} */
export function linksIn(html, base = 0) {
  /** @type {FoundLink[]} */
  const out = [];
  const seen = new Map(/** @type {Array<[string, number]>} */ ([]));
  const re = new RegExp(`<a\\b(${TAG})>([\\s\\S]*?)<\\/a\\s*>`, "gi");
  for (const m of String(html).matchAll(re)) {
    const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[1] ?? "");
    if (!href) continue;
    const url = decode(href[1] ?? href[2]).trim();
    if (!url || url.startsWith("#") || /^javascript:/i.test(url)) continue;
    const label = written(m[2]);
    const heldAt = seen.get(url);
    if (heldAt !== undefined) {
      const held = out[heldAt];
      if (held && !held.label && label) held.label = label;
      continue;
    }
    seen.set(url, out.length);
    out.push({ label, href: url, at: base + (m.index ?? 0) });
  }
  return out;
}

/** Whether a link's label says following it costs money: a purchase, or a price above zero ("Buy on
 *  PACER ($1.50)", "Purchase ($1.00 per page)"); a link priced at nothing ("$0.00") is not fee-bearing.
 *  @param {unknown} label a link's label; any value not text reads as none
 *  @returns {boolean} */
export function feeBearing(label) {
  const t = String(label || "");
  if (/\b(?:buy|purchase)\b/i.test(t)) return true;
  return [...t.matchAll(/\$\s?([0-9][0-9,]*(?:\.[0-9]+)?)/g)].some((m) => Number((m[1] ?? "").replace(/,/g, "")) > 0);
}

/* ------------------------------------------------------------------ where a reading was read (IC-86) */

/** The position a reader may give a part it read at `offset` of `ctx.text`: only what `ctx.locate` says,
 *  never composed (docprofile R34); null when the locator cannot say or none was handed.
 *  @param {RegisterCtx | null | undefined} ctx
 *  @param {number} offset
 *  @returns {ReadingSource | null} */
export function sourceAt(ctx, offset) {
  if (!ctx || typeof ctx.locate !== "function" || !Number.isInteger(offset)) return null;
  try { return ctx.locate(offset) || null; } catch { return null; }
}

/* ------------------------------------------------------------------ the address, from the view (R1, R15) */

/** Whether the capture's locator is an address of the publishing system the view names under `key`
 *  (a `systems` entry whose `origin` is the key, matched on host and path by `id-spaces.systemOf`).
 *  @param {RegisterCtx | null | undefined} ctx
 *  @param {string} key the type's key, under which the view names the system's addresses
 *  @param {string} label the type's label, for why
 *  @returns {AddressAnswer} */
export function addressOf(ctx, key, label) {
  const locator = ctx && ctx.locator != null ? String(ctx.locator) : "";
  if (!locator) return { ok: false, why: localize("court-doctypes.common.the_capture_names_no_address", "the capture names no address, so whether it is {label} is not established by its address", { label: String(label) }) };
  /** @type {SystemOf | { origin: null, why: string }} */
  let r;
  try { r = systemOf(readerView(ctx), [locator]); } catch { r = { origin: null, why: localize("court-doctypes.common.its_address_could_not_be_read", "its address could not be read") }; }
  if (r.origin !== null && r.origin === key) return { ok: true, name: r.name || key };
  if (r.origin !== null && r.origin) return { ok: false, why: localize("court-doctypes.common.its_address_is_one_of", "its address is one of {v1}, not an address the active profiles name for {label}", { v1: String(r.name || r.origin), label: String(label) }) };
  return { ok: false, why: localize("court-doctypes.common.no_active_profile_names_its", "no active profile names its address as {label}'s ({v1})", { label: String(label), v1: String(("why" in r && r.why) || "no system matches") }) };
}

/* ------------------------------------------------------------------ what a page is when it is not a register */

/** Why a page of the right address is not the register: a sign-in page, a search form, an error page, or
 *  simply a page without the register's structure. Read from the page's own words and forms.
 *  @param {unknown} html the page's markup; any value not text reads as none
 *  @param {string} what what the register is, for why
 *  @returns {string} */
export function notRegisterWhy(html, what) {
  const t = String(html || "");
  const title = written((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(t) || [])[1] || "") || "";
  if (/<input\b[^>]*type\s*=\s*["']?password/i.test(t) || /\b(?:sign|log)[\s-]?in\b/i.test(title))
    return localize("court-doctypes.common.this_page_is_a_sign", "this page is a sign-in page, not {what}", { what: String(what) });
  if (/\b(?:404|403|500|not found|error|forbidden|unavailable)\b/i.test(title))
    return localize("court-doctypes.common.this_page_is_an_error", "this page is an error page (\"{title}\"), not {what}", { title: String(title), what: String(what) });
  const headings = [...t.matchAll(/<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]\s*>/gi)].map((m) => textOf(m[1])).join(" ");
  const searchButton = /<(?:input|button)\b[^>]*\bvalue\s*=\s*["']\s*search\s*["']/i.test(t) || /<button\b[^>]*>\s*search\s*<\/button>/i.test(t);
  if (/\bsearch\b/i.test(title + " " + headings) || (/<form\b/i.test(t) && searchButton))
    return localize("court-doctypes.common.this_page_is_a_search", "this page is a search page, not {what}", { what: String(what) });
  return localize("court-doctypes.common.this_page_lacks_what_s", "this page lacks {what}'s own structure", { what: String(what) });
}

/* ------------------------------------------------------------------ the proceeding number (R3) */

/** The proceeding's number as `id-spaces.recognise(view, "proceeding", written)` gives it, or null with
 *  why when no form of the view's `proceeding` space matches (R3, R17).
 *  @param {RegisterCtx | null | undefined} ctx
 *  @param {string | null} asWritten the number as the page writes it
 *  @returns {ProceedingNumber} */
export function proceedingNumber(ctx, asWritten) {
  if (!asWritten) return { number: null, why: localize("court-doctypes.common.the_page_states_no_proceeding", "the page states no proceeding number") };
  /** @type {Recognised | null} */
  let r = null;
  try { r = recognise(readerView(ctx), "proceeding", asWritten); } catch { r = null; }
  if (r) return { number: r, why: null };
  return { number: null, why: localize("court-doctypes.common.aswritten_has_the_shape_of", "\"{asWritten}\" has the shape of no form of the active profiles' proceeding space, so it is held as written and not recognised", { asWritten: String(asWritten) }) };
}

/* ------------------------------------------------------------------ sealing, as the row states it (R9) */

/* Held in code in place-free legal voice: the words any register uses to state that a document is sealed
   or unsealed. A request ("motion to seal", "leave to file under seal") states nothing about a document
   being sealed and reads null; "sealed" written of a document or "document under seal" granted does. It is
   the row's statement, never this module's finding (K1480). */
const UNSEALED = /\bunsealed\b/i;
const SEALED_WORD = /(?<![a-z])sealed\b/i;
const UNDER_SEAL = /\bunder\s+seal\b/i;
const A_REQUEST = /^\s*(?:(?:joint|unopposed|consent|emergency|sealed)\s+)*(?:motion|request|application|petition)\b/i;

/** What a row's text states about a document being sealed (R9).
 *  @param {unknown} text the row's text; any value not text reads as none
 *  @returns {Sealing} */
export function sealingOf(text) {
  const t = String(text || "");
  if (UNSEALED.test(t)) return "unsealed";
  if (SEALED_WORD.test(t)) return "sealed";
  if (UNDER_SEAL.test(t)) return A_REQUEST.test(t) && !/\bgranted\b/i.test(t) ? null : "sealed";
  return null;
}

/* ------------------------------------------------------------------ rows and their keys (R5, R6) */

/** A register row, every field as written.
 *  @param {RowInput} input
 *  @returns {RegisterRow} */
export function row({ key, entry_id = null, date = null, text = null, filer = null, kind_as_written = null, links = [], documents = [], source = null }) {
  return { key, entry_id, date, text, filer, kind_as_written, links, documents, sealing: sealingOf([text, ...documents.map((d) => d.description)].filter(Boolean).join(" ")), source };
}

/** Rows whose keys collide on one reading (two entries the register writes identically) are told apart
 *  by their order among their twins, so each is still one row; the first keeps its key unmarked.
 *  @param {RegisterRow[]} rows
 *  @returns {RegisterRow[]} the same list */
export function distinctKeys(rows) {
  const seen = new Map(/** @type {Array<[string, number]>} */ ([]));
  for (const r of rows) {
    const n = (seen.get(r.key) || 0) + 1;
    seen.set(r.key, n);
    if (n > 1) r.key = `${r.key}#${n}`;
  }
  return rows;
}

/** The entity a row is for docprofile's diff and for a caller reading `entities` (docprofile `entity`).
 *  @param {RegisterRow} r
 *  @returns {Entity} */
function rowEntity(r) {
  return entity(r.key, "register_row", [r.date, r.text].filter(Boolean).join(" · ").slice(0, 160), {
    date: r.date, text: r.text, filer: r.filer, kind: r.kind_as_written,
    links: JSON.stringify((r.links || []).map(({ label, href, fee, document, description }) =>
      ({ document: document ?? null, description: description ?? null, label, href, fee: fee === true }))),
    documents: JSON.stringify((r.documents || []).map(({ document, description }) => ({ document: document ?? null, description: description ?? null }))),
    sealing: r.sealing,
  }, r.source);
}

/** The pagination as the register states it (R8), `{n, of, may_continue}` (nulls when it states none),
 *  and whether the reading is complete: true only when it is the register's one and only page.
 *  @param {number | null} n
 *  @param {number | null} of
 *  @returns {Pagination} */
export function pageOf(n, of) {
  if (n == null || of == null) return { page: { n: null, of: null, may_continue: false }, complete: false,
    complete_why: localize("court-doctypes.common.the_page_states_no_pagination", "the page states no pagination, so whether it holds every row of the register is not established") };
  const complete = n === 1 && of === 1;
  return { page: { n, of, may_continue: n < of }, complete,
    complete_why: complete ? null : localize("court-doctypes.common.this_is_page_n_of", "this is page {n} of the register's {of}, so it holds only some of its rows", { n: String(n), of: String(of) }) };
}

/** A reading, assembled: `{proceeding, parties, rows, key_basis, complete, page, provisional}`, with the
 *  rows' entities, and `failed` with why when the page held no register rows (R12, R17).
 *  @param {ReadingInput} input
 *  @returns {RegisterReading} */
export function reading({ type, proceeding, parties, rows, key_basis, pagination, provisional, register = true, at = null, failed = null, notes = null }) {
  distinctKeys(rows);
  /** @type {RegisterReading} */
  const out = {
    type, proceeding, parties, rows, key_basis,
    complete: pagination.complete, complete_why: pagination.complete_why, page: pagination.page,
    provisional, register, entities: rows.map(rowEntity), at,
  };
  if (failed) out.failed = failed;
  else if (register && !rows.length) out.failed = localize("court-doctypes.common.no_register_row_could_be_read", "no register row could be read on this page");
  if (notes) out.notes = notes;
  return out;
}

/* ------------------------------------------------------------------ assess: the register row diff (R10–R12) */

/** @type {ReadonlyArray<readonly [string, string]>} */
const ROW_FIELDS = [["date", "date"], ["text", "text"], ["filer", "filer"], ["kind", "kind_as_written"], ["links", "links"], ["documents", "documents"], ["sealing", "sealing"]];
const JSON_FACTS = new Set(["links", "documents"]);
/** @type {ReadonlyArray<"number_as_written" | "forum_as_written" | "kind_as_written" | "filed">} */
const PROCEEDING_FIELDS = ["number_as_written", "forum_as_written", "kind_as_written", "filed"];

/** @param {string} why @returns {RegisterAssessment} */
const failedRead = (why) => ({ meaningful: null, significance: null, events: [], confirmed: null,
  why: localize("court-doctypes.common.why_so_nothing_is_claimed", "{why}, so nothing is claimed about the register either way (a failed read is never a register emptied)", { why: String(why) }) });

/** Under a composite key, the row gone and the row added that are most likely one row with a key field
   edited: they share the most key fields, at least all but one of them, or the same document link.
   @param {RegisterRow[]} gone @param {RegisterRow[]} appeared @returns {Map<string, string>} */
function counterparts(gone, appeared) {
  const pairs = new Map(/** @type {Array<[string, string]>} */ ([]));
  /** @param {RegisterRow} r @returns {Array<string | null>} */
  const parts = (r) => [r.date, r.kind_as_written, r.filer, r.text, ...(r.links || []).map((l) => l.href)];
  /** @type {Set<string>} */
  const used = new Set();
  for (const g of gone) {
    /** @type {RegisterRow | null} */
    let best = null;
    let bestScore = 0;
    const gp = parts(g);
    for (const a of appeared) {
      if (used.has(a.key)) continue;
      const ap = parts(a);
      const sameLink = (g.links || []).some((l) => (a.links || []).some((m) => m.href === l.href));
      let score = 0;
      for (let i = 0; i < 4; i++) if (gp[i] != null && gp[i] === ap[i]) score++;
      if (sameLink) score += 4;
      if (score > bestScore && (score >= 3 || sameLink)) { best = a; bestScore = score; }
    }
    if (best) { pairs.set(g.key, best.key); pairs.set(best.key, g.key); used.add(best.key); }
  }
  return pairs;
}

/** @param {Party} p @returns {string} */
const partyKey = (p) => `${p.role_as_written ?? ""}\u0000${p.name ?? ""}`;
/** @param {unknown} v @returns {string} */
const show = (v) => (v == null ? "nothing" : `"${String(v).slice(0, 120)}"`);

/** An event of the catalogue (`site-profiles`' `event`, which grades it), with what it says.
 *  @param {string} type a kind the catalogue holds
 *  @param {RegisterEventDetail} detail
 *  @returns {RegisterEvent}
 *  @throws {Error} when the catalogue holds no `type` (`event`'s) */
function eventOf(type, detail) {
  const e = event(type, detail);
  return { type: e.type, significance: e.significance, ...detail };
}

/** The row a reading holds under `key`: every entity of a reading is one of its rows (`reading`).
 *  @param {Map<string, RegisterRow>} byKey @param {string} key @returns {RegisterRow}
 *  @throws {TypeError} when a reading's entities name a row its rows do not hold */
function heldRow(byKey, key) {
  const r = byKey.get(key);
  if (!r) throw new TypeError(`court-doctypes: a reading's entities name a row (${key}) its rows do not hold`);
  return r;
}

/** Every labelled field of a page, each value as written (R3), by its label.
 *  @param {ReadonlyMap<string, { value: string | null }>} fields
 *  @returns {{ [label: string]: string | null }} */
export function fieldsAsWritten(fields) {
  /** @type {{ [label: string]: string | null }} */
  const out = {};
  for (const [label, f] of fields) out[label] = f.value;
  return out;
}

/** A row's fact as the row stated it: its links and documents decoded from the JSON this module wrote into the row's
 *  entity (`rowEntity`), any other fact as held.
 *  @param {string} fact @param {EntityFact | undefined} v @returns {RowFact} */
function factOf(fact, v) {
  if (!JSON_FACTS.has(fact)) return v;
  return /** @type {RowLink[] | RowDocument[]} decodes this module's own JSON of a row's links or documents */ (JSON.parse(String(v)));
}

/** Compare two readings of one register (R10–R12). The result is docprofile's L5 shape:
 *  `{meaningful, significance, events, confirmed, why}`, `meaningful` derived from the catalogue's events.
 *  @param {AssessedReading | null | undefined} before
 *  @param {AssessedReading | null | undefined} after
 *  @returns {RegisterAssessment}
 *  @throws {TypeError} when a reading's entities name a row its rows do not hold */
export function assessRegister(before, after) {
  /** @type {AssessedReading} */
  const a = before || {};
  /** @type {AssessedReading} */
  const b = after || {};
  if (a.failed || b.failed)
    return failedRead(localize("court-doctypes.common.a_reading_failed_v1", "a reading failed ({v1})", { v1: String(a.failed ? "before: " + a.failed : "after: " + b.failed) }));
  if (a.type && b.type && a.type !== b.type)
    return failedRead(localize("court-doctypes.common.the_two_readings_are_of_kinds", "the two readings are of different kinds of register"));
  const na = a.proceeding && a.proceeding.number_as_written, nb = b.proceeding && b.proceeding.number_as_written;
  if (na && nb && na !== nb)
    return failedRead(localize("court-doctypes.common.the_two_readings_are_of", "the two readings are of different proceedings ({na} and {nb})", { na: String(na), nb: String(nb) }));
  const rowsA = Array.isArray(a.rows) ? a.rows : [], rowsB = Array.isArray(b.rows) ? b.rows : [];
  const registers = a.register !== false || b.register !== false;
  if (registers && (!rowsA.length || !rowsB.length))
    return failedRead(!rowsA.length && !rowsB.length ? localize("court-doctypes.common.no_register_row_was_read_either", "no register row was read in either reading") : localize("court-doctypes.common.no_register_row_was_read", "no register row was read in the {v1} reading", { v1: String(!rowsA.length ? "earlier" : "later") }));

  /** @type {RegisterEvent[]} */
  const events = [];
  /* Each change to the proceeding is counted as it is told: an event with a field and no row key. */
  let other = 0;
  /* The proceeding: its status, its caption and its parties, as written. */
  /** @type {ProceedingFacts} */
  const pa = a.proceeding || {};
  /** @type {ProceedingFacts} */
  const pb = b.proceeding || {};
  if ((pa.status_as_written ?? null) !== (pb.status_as_written ?? null))
    other++, events.push(eventOf("status_changed", { field: "status_as_written", was: pa.status_as_written ?? null, now: pb.status_as_written ?? null,
      why: localize("court-doctypes.common.the_proceedings_status_as_written", "the proceeding's status as written changed from {show} to {show_2}", { show: String(show(pa.status_as_written)), show_2: String(show(pb.status_as_written)) }) }));
  if ((pa.caption ?? null) !== (pb.caption ?? null))
    other++, events.push(eventOf("item_changed", { field: "caption", was: pa.caption ?? null, now: pb.caption ?? null,
      why: localize("court-doctypes.common.the_proceedings_caption_as_written", "the proceeding's caption as written changed") }));
  for (const f of PROCEEDING_FIELDS)
    if ((pa[f] ?? null) !== (pb[f] ?? null))
      other++, events.push(eventOf("item_changed", { field: f, was: pa[f] ?? null, now: pb[f] ?? null,
        why: localize("court-doctypes.common.the_proceedings_replace_as_written", "the proceeding's {replace} as written changed from {show} to {show_2}", { replace: String(f.replace(/_as_written$/, "").replace(/_/g, " ")), show: String(show(pa[f])), show_2: String(show(pb[f])) }) }));
  /** @param {AssessedReading} r @returns {Map<string, Party>} */
  const parties = (r) => new Map((Array.isArray(r.parties) ? r.parties : []).map(/** @param {Party} p @returns {[string, Party]} */ (p) => [partyKey(p), p]));
  const ptA = parties(a), ptB = parties(b);
  for (const [k, p] of ptA) if (!ptB.has(k))
    other++, events.push(eventOf("item_changed", { field: "parties", party: p.name, role_as_written: p.role_as_written, was: p.name, now: null,
      why: localize("court-doctypes.common.v1_show_is_no_longer", "{v1}{show} is no longer named on the page", { v1: String(p.role_as_written ? p.role_as_written + " " : ""), show: String(show(p.name)) }) }));
  for (const [k, p] of ptB) if (!ptA.has(k))
    other++, events.push(eventOf("item_changed", { field: "parties", party: p.name, role_as_written: p.role_as_written, was: null, now: p.name,
      why: localize("court-doctypes.common.v1_show_is_newly_named", "{v1}{show} is newly named on the page", { v1: String(p.role_as_written ? p.role_as_written + " " : ""), show: String(show(p.name)) }) }));

  /* The rows, by their key (R6): page order, white space and markup were already read away. */
  const d = diffEntities(a.entities || [], b.entities || []);
  /** @param {RegisterRow} r @returns {[string, RegisterRow]} */
  const byKey = (r) => [r.key, r];
  const byKeyA = new Map(rowsA.map(byKey)), byKeyB = new Map(rowsB.map(byKey));
  const composite = /composite/.test(String(b.key_basis || a.key_basis || ""));
  /** @type {Map<string, string>} */
  const pairs = composite ? counterparts(d.gone.map((e) => heldRow(byKeyA, e.key)), d.appeared.map((e) => heldRow(byKeyB, e.key))) : new Map(/** @type {Array<[string, string]>} */ ([]));
  const bothComplete = a.complete === true && b.complete === true;
  /* R10 and R11: each why is one whole sentence, the counterpart named inside it, never a clause added to another. */
  /** @param {string} key @returns {string} */
  const goneWhy = (key) => {
    const counterpart = pairs.get(key);
    if (bothComplete)
      return counterpart === undefined
        ? localize("court-doctypes.common.row_gone_both_complete", "a row the register listed is no longer listed, and both readings hold the whole register")
        : localize("court-doctypes.common.row_gone_both_complete_counterpart", "a row the register listed is no longer listed, and both readings hold the whole register; the row added under key {key} is likely this row with a key field edited, and the two are reported together, never paired silently", { key: String(counterpart) });
    const v1 = String(a.complete === true ? "the later" : b.complete === true ? "the earlier" : "neither");
    return counterpart === undefined
      ? localize("court-doctypes.common.a_row_is_not_in", "a row is not in the later reading, and {v1} reading holds the whole register, so whether it was removed or is on a page not read is not established", { v1 })
      : localize("court-doctypes.common.a_row_is_not_in_counterpart", "a row is not in the later reading, and {v1} reading holds the whole register, so whether it was removed or is on a page not read is not established; the row added under key {key} is likely this row with a key field edited, and the two are reported together, never paired silently", { v1, key: String(counterpart) });
  };
  for (const e of d.gone) {
    const r = heldRow(byKeyA, e.key);
    /** @type {RegisterEventDetail} */
    const detail = { key: e.key, entry_id: r.entry_id, date: r.date, text: r.text, why: goneWhy(e.key) };
    const counterpart = pairs.get(e.key);
    if (counterpart !== undefined) detail.counterpart = counterpart;
    events.push(eventOf(bothComplete ? "delisted" : "possibly_delisted", detail));
  }
  for (const e of d.appeared) {
    const r = heldRow(byKeyB, e.key);
    const counterpart = pairs.get(e.key);
    /** @type {RegisterEventDetail} */
    const detail = { key: e.key, entry_id: r.entry_id, date: r.date, text: r.text,
      why: counterpart === undefined
        ? localize("court-doctypes.common.row_added", "a row was added to the register")
        : localize("court-doctypes.common.row_added_counterpart", "a row was added to the register; it is likely the row no longer listed under key {key} with a key field edited", { key: String(counterpart) }) };
    if (counterpart !== undefined) detail.counterpart = counterpart;
    events.push(eventOf("item_added", detail));
  }
  for (const alt of d.altered) {
    for (const m of alt.moved) {
      const named = ROW_FIELDS.find(([f]) => f === m.fact);
      const field = named ? named[1] : m.fact;
      const r = byKeyB.get(alt.entity.key);
      events.push(eventOf("outcome_changed", { key: alt.entity.key, entry_id: r ? r.entry_id : null, field,
        was: factOf(m.fact, m.was), now: factOf(m.fact, m.now),
        why: localize("court-doctypes.common.the_row_key_changed_its", "the row {key} changed its {replace}", { key: String(alt.entity.key), replace: String(field.replace(/_as_written$/, "").replace(/_/g, " ")) }) }));
    }
  }
  bySeverity(events);
  const intact = rowsB.length - d.appeared.length - d.altered.length;
  /** @type {string[]} */
  const parts = [];
  if (d.appeared.length) parts.push(`${d.appeared.length} row(s) added`);
  if (d.gone.length) parts.push(localize("court-doctypes.common.length_row_s_no_longer", "{length} row(s) no longer listed", { length: String(d.gone.length) }));
  if (d.altered.length) parts.push(`${d.altered.length} row(s) changed`);
  if (other) parts.push(localize("court-doctypes.common.other_change_s_to_the", "{other} change(s) to the proceeding", { other: String(other) }));
  return {
    meaningful: isMeaningful(events), significance: worstSignificance(events), events,
    confirmed: intact > 0 ? { rows: rowsB.length, intact } : null,
    why: parts.length ? `${intact} of ${rowsB.length} rows unchanged; ${parts.join(", ")}`
      : registers ? localize("court-doctypes.common.all_length_rows_of_this", "all {length} rows of this register are unchanged", { length: String(rowsB.length) }) : "the proceeding is unchanged",
  };
}

/** The detect answer for a page: CERTAIN with the address and the structure, LIKELY on the structure
 *  alone (with why), never a match without the structure (R1, R17).
 *  @param {DetectInput} input
 *  @returns {RegisterDetection} */
export function detectAnswer({ ctx, key, label, structure, structureSignals, what }) {
  if (!structure) return { match: false, confidence: CONFIDENCE.NONE, signals: [], why: notRegisterWhy(ctx && ctx.text, what) };
  const addr = addressOf(ctx, key, label);
  if (addr.ok) return { match: true, confidence: CONFIDENCE.CERTAIN, signals: [localize("court-doctypes.common.an_address_of_name", "an address of {name}", { name: String(addr.name) }), ...structureSignals] };
  return { match: true, confidence: CONFIDENCE.LIKELY, signals: structureSignals, why: localize("court-doctypes.common.what_s_structure_is_present", "{what}'s structure is present, but {why}", { what: String(what), why: String(addr.why) }) };
}
