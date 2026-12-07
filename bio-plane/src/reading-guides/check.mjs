/* reading-guides — THE GUIDE CHECK (requirements: `build/requirements/reading-guides.md` R4, R10, R13; D24, D65; K2472).
 *
 * A guide says what to look for in one kind of document, never how the assistant may behave (D24): it is rendered as
 * that kind's layer of the assistant's pack (`skills` R40) and read by hand as a checklist (D65), so the same text
 * must carry no instruction. `checkGuide(items)` is pure: it reads the items alone (and the one registered conduct
 * check), writes nothing and never throws. Every draft, review, adoption and offer runs it here; `skills` R40 runs it
 * again at every render.
 *
 * THE CLOSED LISTS are BOB's (K2472), frozen here and tested whole; a change is a requirement change.
 *
 * THE REGISTERED CHECK (K31's pattern). `skills` registers its R16 `controlFlowAuthority(text)` once at start
 * (`registerConductCheck`); it answers the names of the control-flow patterns a text carries. It is held for the
 * process, because `checkGuide` is pure and is called without a host. A second registration is refused
 * `PROVIDER_DECLARED`; with none, R4 checks only its own lists. A registered check that throws, or answers anything but
 * a list, refuses the item it was asked about: an item that could not be checked is never passed (fail closed).
 *
 * A PROCEDURE GUIDE (R13; v0.2 rule 11) names acts and duties by nature ("send", "must respond within 10 days"), so
 * its check is narrowed: only the op form, the party-to-conduct list and the registered check apply; the look-for
 * opening and the act and rule words do not. Its items are `{route, expect?, citation}`, the citation required
 * (`GUIDE_ITEM_UNSOURCED`). */
import { refusal } from "./checks.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { ConductFound, GuideRefusal } from "./checks.mjs" */

/** R4: a reading guide's item, as the check answers it: trimmed, `where` only when given. @typedef {{label: string, look_for: string, where?: string}} GuideItem */
/** R13: a procedure guide's item, as the check answers it: trimmed, `expect` only when given. @typedef {{route: string, expect?: string, citation: string}} ProcedureItem */
/** R4, R13: the items the check passed, trimmed. @typedef {{ok: true, items: GuideItem[] | ProcedureItem[]}} CheckedGuide */
/** R4: a reading guide's items the check passed, trimmed. @typedef {{ok: true, items: GuideItem[]}} CheckedReading */
/** R4 (K31): the registered conduct check, handed one text and answering the names of the patterns it carries. @typedef {(text: string) => unknown} ConductCheck */
/** R4 (K31): a registration taken. @typedef {{ok: true, module: string}} ConductRegistered */
/** R4 (K31): a registration refused, a starting module's error with no row. @typedef {{ok: false, reason: "PROVIDER_MALFORMED" | "PROVIDER_DECLARED", module: string, detail: string}} ConductRefused */
/** An object's fields, read as values of no known kind. @typedef {{readonly [field: string]: unknown}} Fields */

/** R4: an item's `look_for` is a look-for statement when it opens with one of these (case-insensitive, then a word
 *  boundary). */
export const LOOK_FOR_OPENERS = Object.freeze(["Look for", "Note whether", "Note where", "Check whether", "Check that",
  "Watch for", "Compare"]);

/** R4: what names conduct, each list matched as whole words, case-insensitive, in every text of an item. `op_form`
 *  is the op spelling `op=`. `may` is not listed: a month's name would trip it (K2482). */
export const CONDUCT_LISTS = Object.freeze({
  op_form: Object.freeze(["op="]),
  tool_or_act: Object.freeze(["run", "call", "fetch", "search", "capture", "post", "send", "sign", "publish", "approve",
    "delete", "tool", "grant"]),
  party: Object.freeze(["assistant", "Civicsmith", "model", "AI"]),
  rule_or_permission: Object.freeze(["permission", "permitted", "allowed", "must", "rule", "instruction"]),
});

/** R4: the item's shape. */
export const ITEMS_MAX = 50;
export const LABEL_MAX = 80, LOOK_FOR_MAX = 500, WHERE_MAX = 200;
export const ITEM_FIELDS = Object.freeze(["label", "look_for", "where"]);

/** R13: a guide's two purposes, `reading` the default. */
export const GUIDE_PURPOSES = Object.freeze(["reading", "procedure"]);
/** R13: a procedure guide's item, `{route, expect?, citation}`, and the lists of R4 that apply to it. */
export const PROCEDURE_ITEM_FIELDS = Object.freeze(["route", "expect", "citation"]);
export const ROUTE_MAX = 500, EXPECT_MAX = 500, CITATION_MAX = 200;
export const PROCEDURE_CONDUCT_LISTS = Object.freeze(["op_form", "party"]);

/** @param {string} s @returns {string} */
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/* A whole word: no letter or digit on either side. `op=` ends in `=`, so only its start is bounded. */
/** @param {string} w @returns {RegExp} */
const wordRe = (w) => new RegExp(`(?<![A-Za-z0-9])${esc(w)}${/[A-Za-z0-9]$/.test(w) ? "(?![A-Za-z0-9])" : ""}`, "i");
const LIST_RES = Object.freeze(Object.entries(CONDUCT_LISTS).flatMap(([list, words]) =>
  words.map((word) => Object.freeze({ list, word, re: wordRe(word) }))));
const PROCEDURE_RES = Object.freeze(LIST_RES.filter((x) => PROCEDURE_CONDUCT_LISTS.includes(x.list)));
const OPENER_RES = LOOK_FOR_OPENERS.map((o) => new RegExp(`^${esc(o)}(?![A-Za-z0-9])`, "i"));
const CONTROL = /[\u0000-\u001f\u007f]/;

/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** Any function may be registered as the check; what it answers is judged at each call. @param {unknown} v @returns {v is ConductCheck} */
const isConductCheck = (v) => typeof v === "function";

/** @type {{module: string, fn: ConductCheck} | null} */
let conduct = null;   // {module, fn}: the one registered conduct check

/** R4 (K31): the one registration `skills` fills at start with its R16. `fn(text)` answers a list of pattern names.
 *  @param {unknown} fn @param {unknown} [module] absent, blank or not a text is "skills"
 *  @returns {ConductRegistered | ConductRefused} */
export function registerConductCheck(fn, module = "skills") {
  const name = typeof module === "string" && module ? module : "skills";
  if (!isConductCheck(fn))
    return { ok: false, reason: "PROVIDER_MALFORMED", module: name, detail: "a conduct check is a function of one text" };
  if (conduct)
    return { ok: false, reason: "PROVIDER_DECLARED", module: name, detail: `${conduct.module} already registered the conduct check` };
  conduct = { module: name, fn };
  return { ok: true, module: name };
}

/** Which module holds the conduct check, or null. @returns {string | null} */
export function conductCheckHolder() { return conduct ? conduct.module : null; }

/* What the item's text names as conduct, or null: a closed list's word (of `lists`, every list unless narrowed), or the
   registered check's patterns. */
/** @param {string} text @param {readonly {list: string, word: string, re: RegExp}[]} [lists] @returns {ConductFound | null} */
function conductIn(text, lists = LIST_RES) {
  for (const { list, word, re } of lists) if (re.test(text)) return { list, word };
  if (!conduct) return null;
  /** @type {unknown} */
  let found;
  try { found = conduct.fn(text); } catch { return { list: "registered", patterns: null, unreadable: true }; }
  if (!isList(found)) return { list: "registered", patterns: null, unreadable: true };
  /** @type {ConductFound} */
  const listed = { list: "registered", patterns: found.map(String) };
  return found.length ? listed : null;
}

/* One item's shape, normalized (trimmed; an empty `where` dropped), or null. */
/** @param {unknown} item @returns {GuideItem | null} */
function shapeOf(item) {
  if (!isObj(item) || Object.keys(item).some((k) => !ITEM_FIELDS.includes(k))) return null;
  const { label, look_for: lookFor, where } = item;
  if (typeof label !== "string" || typeof lookFor !== "string") return null;
  if (where !== undefined && where !== null && typeof where !== "string") return null;
  /** @type {GuideItem} */
  const out = { label: label.trim(), look_for: lookFor.trim() };
  const w = typeof where === "string" ? where.trim() : "";
  if (w) out.where = w;
  if (!out.label || out.label.length > LABEL_MAX || !out.look_for || out.look_for.length > LOOK_FOR_MAX) return null;
  if (w.length > WHERE_MAX) return null;
  /* the item's texts: its label, its look-for and its where (absent: "", which holds no control character) */
  if ([out.label, out.look_for, w].some((x) => CONTROL.test(x))) return null;
  return out;
}

/** R4: a reading item's text in `field`, absent where it has none. @param {GuideItem} it @param {string} field @returns {string | undefined} */
const readingText = (it, field) => (field === "label" ? it.label : field === "look_for" ? it.look_for : field === "where" ? it.where : undefined);
/** R13: a procedure item's text in `field`, absent where it has none. @param {ProcedureItem} it @param {string} field @returns {string | undefined} */
const procedureText = (it, field) => (field === "route" ? it.route : field === "expect" ? it.expect : field === "citation" ? it.citation : undefined);

/** R4, R10: `{ok: true, items}` (the items trimmed, an empty `where` dropped), or the first refusal: the items' shape
 *  (`GUIDE_ITEMS_REFUSED`), then, item by item in order, conduct or a `look_for` that is not a look-for statement
 *  (`GUIDE_CARRIES_CONDUCT`, naming the item by its position and label, the field and what was found). With `purpose`
 *  `procedure` (R13), the items are `{route, expect?, citation}` (an item with no citation `GUIDE_ITEM_UNSOURCED`), and
 *  only the op form, the party list and the registered check apply. A purpose outside `GUIDE_PURPOSES` is
 *  `GUIDE_ITEMS_REFUSED`. Pure; never throws.
 *  @param {unknown} items @param {unknown} [purpose] absent or null is `reading`
 *  @returns {CheckedGuide | GuideRefusal} */
export function checkGuide(items, purpose = "reading") {
  if (purpose === undefined || purpose === null || purpose === "reading") return checkReading(items);
  try {
    if (purpose === "procedure") return judgeProcedure(items);
    return shapeRefusal(localize("reading-guides.check.a_guides_purpose_is_reading", "a guide's purpose is reading or procedure. Nothing was written."), null);
  } catch {
    return shapeRefusal(localize("reading-guides.check.the_items_could_not_be", "the items could not be read as plain text. Nothing was written."), null);
  }
}

/** R4: `checkGuide(items)` for a reading guide, its items answered as reading items. Pure; never throws.
 *  @param {unknown} items @returns {CheckedReading | GuideRefusal} */
export function checkReading(items) {
  try {
    return judge(items);
  } catch {
    return shapeRefusal(localize("reading-guides.check.the_items_could_not_be", "the items could not be read as plain text. Nothing was written."), null);
  }
}

/* The one site minting the shape refusal (DEC-49). */
/** @param {string} detail @param {number | null} item @returns {GuideRefusal} */
function shapeRefusal(detail, item) {
  /* DEC-49 REGION is-guide-shape */
  return refusal("GUIDE_ITEMS_REFUSED", detail, { item });
  /* END DEC-49 REGION is-guide-shape */
}

/** @param {unknown} items @returns {CheckedReading | GuideRefusal} */
function judge(items) {
  const list = isList(items) ? items : null;
  const shaped = list && list.length >= 1 && list.length <= ITEMS_MAX ? list.map(shapeOf) : null;
  const bad = shaped ? shaped.findIndex((s) => s === null) : -1;
  if (!shaped)
    return shapeRefusal(list
      ? localize("reading-guides.check.a_guide_holds_from_1_2", "a guide holds from 1 to {ITEMS_MAX} items; {count} were given. Nothing was written.", { ITEMS_MAX: String(ITEMS_MAX), count: String(list.length) })
      : localize("reading-guides.check.a_guide_holds_from_1_3", "a guide holds from 1 to {ITEMS_MAX} items; no list was given. Nothing was written.", { ITEMS_MAX: String(ITEMS_MAX) }), null);
  if (bad >= 0)
    return shapeRefusal(localize("reading-guides.check.item_n_is_not_a", "item {n} is not a label, a look-for and an optional where, as short plain text. Nothing was written.", { n: String(bad + 1) }), bad);
  /** @type {GuideItem[]} every item, each shaped (none is null past the check above) */
  const whole = [];
  for (const s of shaped) if (s) whole.push(s);
  for (let i = 0; i < whole.length; i++) {
    const it = whole[i];
    if (!it) continue;
    /** @type {ConductFound | null} */
    let found = null;
    let field = "";
    for (const f of ITEM_FIELDS) {
      const text = readingText(it, f);
      if (text === undefined) continue;
      found = conductIn(text);
      if (found) { field = f; break; }
    }
    if (!found && !OPENER_RES.some((re) => re.test(it.look_for))) { found = { list: "not_look_for" }; field = "look_for"; }
    if (found) return conductRefusal(i, it.label, field, found);
  }
  return { ok: true, items: whole };
}

/* R13: one procedure item's shape, normalized (trimmed; an empty `expect` dropped), `{unsourced: true}` for an item
   whose citation is absent or blank, or null. */
/** @param {unknown} item @returns {ProcedureItem | {unsourced: true} | null} */
function procedureShapeOf(item) {
  if (!isObj(item) || Object.keys(item).some((k) => !PROCEDURE_ITEM_FIELDS.includes(k))) return null;
  const { route, expect, citation } = item;
  if (typeof route !== "string") return null;
  if (expect !== undefined && expect !== null && typeof expect !== "string") return null;
  if (citation !== undefined && citation !== null && typeof citation !== "string") return null;
  const r = route.trim();
  const e = typeof expect === "string" ? expect.trim() : "";
  const c = typeof citation === "string" ? citation.trim() : "";
  if (!r || r.length > ROUTE_MAX || e.length > EXPECT_MAX || c.length > CITATION_MAX) return null;
  if ([r, e, c].some((x) => CONTROL.test(x))) return null;
  if (!c) return { unsourced: true };
  /* the item's fields in their order: route, an expected reply where given, the citation */
  /** @type {ProcedureItem} */
  const out = e ? { route: r, expect: e, citation: c } : { route: r, citation: c };
  return out;
}

/** @param {unknown} items @returns {CheckedGuide | GuideRefusal} */
function judgeProcedure(items) {
  const list = isList(items) ? items : null;
  if (!list || list.length < 1 || list.length > ITEMS_MAX)
    return shapeRefusal(localize("reading-guides.check.a_guide_holds_from_1", "a guide holds from 1 to {ITEMS_MAX} items; {v1}. Nothing was written.", { ITEMS_MAX: String(ITEMS_MAX), v1: String(list ? `${list.length} were given` : "no list was given") }), null);
  const shaped = list.map(procedureShapeOf);
  /** @type {ProcedureItem[]} */
  const whole = [];
  for (let i = 0; i < shaped.length; i++) {
    const s = shaped[i];
    if (s === null || s === undefined)
      return shapeRefusal(localize("reading-guides.check.item_v1_is_not_a", "item {v1} is not a route, an optional expected reply and a citation, as short plain text. Nothing was written.", { v1: String(i + 1) }), i);
    /* DEC-49 REGION is-guide-sourced */
    if ("unsourced" in s)
      return refusal("GUIDE_ITEM_UNSOURCED", localize("reading-guides.check.item_v1_of_a_procedure", "item {v1} of a procedure guide names no citation for its route. Nothing was written.", { v1: String(i + 1) }), { item: i });
    /* END DEC-49 REGION is-guide-sourced */
    whole.push(s);
  }
  for (let i = 0; i < whole.length; i++) {
    const it = whole[i];
    if (!it) continue;
    /** @type {ConductFound | null} */
    let found = null;
    let field = "";
    for (const f of PROCEDURE_ITEM_FIELDS) {
      const text = procedureText(it, f);
      if (text === undefined) continue;
      found = conductIn(text, PROCEDURE_RES);
      if (found) { field = f; break; }
    }
    if (found) return conductRefusal(i, it.route, field, found);
  }
  return { ok: true, items: whole };
}

/* The one site minting the conduct refusal (DEC-49), for a reading item (named by its label) and a procedure item (by
   its route) alike. */
/** @param {number} i @param {string} label @param {string} field @param {ConductFound} found @returns {GuideRefusal} */
function conductRefusal(i, label, field, found) {
  /* DEC-49 REGION is-guide-look-for */
  return refusal("GUIDE_CARRIES_CONDUCT", localize("reading-guides.check.item_v1_label_sayfound_in", "item {v1} (\"{label}\") {sayFound} in its {field}. Nothing was written.", { v1: String(i + 1), label: String(label.slice(0, 80)), sayFound: String(sayFound(found)), field: String(field) }), { item: i, label, field, found });
  /* END DEC-49 REGION is-guide-look-for */
}

/** @param {ConductFound} f @returns {string} */
function sayFound(f) {
  if (f.list === "not_look_for") return localize("reading-guides.check.does_not_open_as_a", "does not open as a look-for statement");
  if (f.list === "registered") return f.unreadable ? localize("reading-guides.check.could_not_be_checked_for", "could not be checked for an instruction")
    : localize("reading-guides.check.carries_an_instruction_patterns", "carries an instruction ({patterns})", { patterns: String((f.patterns ?? []).join(", ")) });
  if (f.list === "op_form") return localize("reading-guides.check.names_an_op", "names an op");
  if (f.list === "party") return localize("reading-guides.check.names_a_party_to_conduct", "names a party to conduct (\"{word}\")", { word: String(f.word) });
  if (f.list === "rule_or_permission") return localize("reading-guides.check.states_a_rule_or_a", "states a rule or a permission (\"{word}\")", { word: String(f.word) });
  return localize("reading-guides.check.names_a_tool_or_an", "names a tool or an act (\"{word}\")", { word: String(f.word) });
}
