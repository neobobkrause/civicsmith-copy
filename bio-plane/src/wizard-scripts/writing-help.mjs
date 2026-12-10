/* wizard-scripts: writing help in a member's own words (requirements: `build/requirements/wizard-scripts.md`, R24, R25;
 * DEC-152, DEC-153; the Roles canon's rules 1, 7 and 9; K1818, K1837, K1841). Pure: where the assistant may help word a
 * field (R24), and the check every draft it words passes before a member sees it (R25). Nothing here writes, calls a
 * model or throws. The draft itself is the assistant's model turn, layer 6's (N686, T35); until then `op=writinghelp`
 * answers `ASSISTANT_DRAFT_UNAVAILABLE` past every refusal (R27, in `index.mjs`). */

/** A list of names as a registration hands it: a set of names, a list (its texts read), or an object (its keys read).
 *  @typedef {ReadonlySet<string> | readonly unknown[] | {readonly [name: string]: unknown}} NameList */
/** The assistant as the door resolves it for the viewer (`store-door` R10): whether it is on, and the account that serves
 *  the viewer (any value; R24 item 1 reads only whether one is named), never the key.
 *  @typedef {{readonly on?: unknown, readonly account?: unknown, readonly refusal?: unknown}} AssistantState */
/** R24: what `writingHelpAt` is asked: the op and its field, whether a labelled draft fills the field, the assistant.
 *  @typedef {{readonly op?: unknown, readonly field?: unknown, readonly draftHeld?: unknown, readonly assistant?: unknown}} HelpAsk */
/** R24's codes of a field where help is not offered, in R24's order.
 *  @typedef {"AI_KEPT_AWAY" | "AI_NO_ACCOUNT" | "WRITING_HELP_REFUSED" | "WRITING_HELP_REASON_FIELD" | "WRITING_HELP_DRAFT_HELD"} HelpRefusedCode */
/** R24's answer. @typedef {{offered: true} | {offered: false, code: HelpRefusedCode}} HelpAt */
/** R25: a fact a sentence states. @typedef {{kind: "quotation" | "figure" | "date" | "name", value: string}} Fact */
/** R25: what a draft is checked against, and whose request it is: `told` and `readLog` each a text or a list of texts
 *  (an item `{text}` read as its text); `askedBy` the member's handle.
 *  @typedef {{readonly told?: unknown, readonly readLog?: unknown, readonly firsthand?: unknown, readonly suggestions?: unknown,
 *    readonly askedBy?: unknown}} DraftCheckOptions */
/** R25: a sentence withheld whole. @typedef {{sentence: string, code: "WRITING_HELP_FACT_ADDED"}} Withheld */
/** R25: the draft's label: the assistant's, asked by the member. @typedef {{kind: "machine", asked_by: string | null}} DraftLabel */
/** R25's answer: the checked draft, or the refusal of a read.
 *  @typedef {{ok: true, text: string, withheld: Withheld[], label: DraftLabel}
 *    | {ok: false, code: "WRITING_HELP_SUGGESTIONS_OFF" | "WRITING_HELP_FIRSTHAND_READ" | "WRITING_HELP_FACT_ADDED"}} DraftChecked */

/** R24 item 2: the acts DEC-153 (4) names, the assistant never helping word them. */
export const HELP_NAMED_REFUSED = Object.freeze(["release", "conclude", "withdrawconclusion", "reopen", "caseratify", "publish",
                                                 "personexpunge", "bootstrap"]);
/** R24 item 2: the acts of publishing at a set time, which their owners refuse a machine by name (`ratification` C-32.13,
 *  `publication` R68, `affordances` R42), and `groupdescriptionset`, which keeps its own guided draft (`instance-setup`
 *  R65; DEC-153 (4)). */
export const HELP_SET_TIME_REFUSED = Object.freeze(["publishat", "publishatmove", "publishatcancel", "groupdescriptionset"]);
/** R24 item 2: this module's named list, frozen: DEC-153 (4)'s acts, then the set-time publishing acts and
 *  `groupdescriptionset` (B3, K1861 (1): affordances R44 reads it through `writingHelpRefused`). */
export const WRITING_HELP_NAMED = Object.freeze([...HELP_NAMED_REFUSED, ...HELP_SET_TIME_REFUSED]);
/** R25: the acts whose field records what the member saw, where the draft words only what the member told it (DEC-153
 *  (2): "testimony stays the witness's"). The registry's capture and calculation screens hold one such act today. */
export const FIRSTHAND_ACTS = Object.freeze(["testify"]);
/** R27: the most a member tells the assistant in one request. */
export const TOLD_MAX = 4000;

/** A list handed in, read item by item. @typedef {readonly unknown[]} HandedList */
/** A set of names handed in. @typedef {ReadonlySet<string>} HandedNames */
/** A list, read item by item (`Array.isArray`). @param {unknown} v @returns {v is HandedList} */
const isList = (v) => Array.isArray(v);
/** A set of names (`instanceof Set`). @param {unknown} v @returns {v is HandedNames} */
const isNameSet = (v) => v instanceof Set;
/** The texts of a list. @param {readonly unknown[]} v @returns {string[]} */
const textsOf = (v) => v.filter((x) => typeof x === "string");
/** @param {NameList | null | undefined} v @returns {Set<string>} */
const nameSet = (v) => new Set(isNameSet(v) ? [...v] : isList(v) ? textsOf(v)
  : v && typeof v === "object" ? Object.keys(v) : []);

/** R24 item 2: every act the assistant never helps word, from a registration's `machineRefused` and `irreversible` (read
 *  as registered) and this module's named lists. */
/** @param {{machineRefused?: NameList, irreversible?: NameList}} [registration] @returns {Set<string>} */
export function helpRefusedActs({ machineRefused = [], irreversible = [] } = {}) {
  return new Set([...nameSet(machineRefused), ...nameSet(irreversible), ...WRITING_HELP_NAMED]);
}

/** R24 item 3: whether `field` is where an act sends the member's reason (the `reason` a reasoned act requires, or any
 *  field named for a reason). The machine never words a member's reason (the Roles canon's rule 1; K1841 (1)). */
/** @param {unknown} field @returns {boolean} */
export function isReasonField(field) {
  return typeof field === "string" && /reason$/i.test(field.trim());
}

/** R24 item 1 (T37; N765, K231, K2175): the code of a keep-away as `ai-accounts.aiKeptAway()` answers it (its R7, the
 *  one site that mints it): `away` null while the group does not keep its material away; its refusal otherwise, also
 *  when the setting cannot be read; anything else (ai-accounts not reached) is read as kept away, failing closed as
 *  that service does. */
export const KEPT_AWAY = "AI_KEPT_AWAY";
/** @param {unknown} away @returns {"AI_KEPT_AWAY" | null} */
const keptAwayCode = (away) => (away === null ? null : KEPT_AWAY);

/** R24 (pure): `{offered: true}` or `{offered: false, code}` for one field of `op`, in R24's order: the group keeping its
 *  material away from AI (`away`, `ai-accounts.aiKeptAway()`'s answer read at the call; never `assistant.on`, a copy
 *  of the condition) or no account serving the viewer; an act the assistant is refused or that cannot be undone; a
 *  field stating the member's reason; a labelled draft already in the field. `refused` is `helpRefusedActs` of the
 *  registration; an `away` not given is not a reading, and fails closed. */
/** @param {HelpAsk | null} [args] @param {ReadonlySet<string>} [refused] @param {unknown} [away] @returns {HelpAt} */
export function writingHelpAt(args = {}, refused = helpRefusedActs(), away = undefined) {
  try {
    /** @type {HelpAsk} */
    const asked = args && typeof args === "object" ? args : {};
    const { op = null, field = null, draftHeld = false, assistant = null } = asked;
    /** @type {AssistantState} */
    const a = assistant && typeof assistant === "object" ? assistant : {};
    const kept = keptAwayCode(away);
    if (kept) return { offered: false, code: kept };
    if (!a.account) return { offered: false, code: "AI_NO_ACCOUNT" };
    /* DEC-49 REGION is-writing-help */
    if (typeof op !== "string" || !op.trim() || refused.has(op.trim())) return { offered: false, code: "WRITING_HELP_REFUSED" };
    if (isReasonField(field)) return { offered: false, code: "WRITING_HELP_REASON_FIELD" };
    if (draftHeld === true || (draftHeld && typeof draftHeld === "object")) return { offered: false, code: "WRITING_HELP_DRAFT_HELD" };
    /* END DEC-49 REGION is-writing-help */
    return { offered: true };
  } catch { return { offered: false, code: "WRITING_HELP_REFUSED" }; }
}

/* ---------------------------------------------------------------- R25: the no-added-fact check */

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november",
                "december", "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec", "monday", "tuesday",
                "wednesday", "thursday", "friday", "saturday", "sunday"];
const MONTH_RE = new RegExp(`\\b(${MONTHS.join("|")})\\b`, "gi");
const FIGURE_RE = /\d(?:[\d,.]*\d)?/g;
const QUOTE_RE = /"([^"]+)"|“([^”]+)”/g;
const WORD_RE = /[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ'’-]*/g;
/** @param {string} s @returns {string} */
const flat = (s) => s.toLowerCase().replace(/\s+/g, " ").trim();
/** @param {string} s @returns {string} */
const figure = (s) => s.replace(/,/g, "").replace(/\.$/, "");

/** R25: the sentences of a text, each whole. */
/** @param {unknown} text @returns {string[]} */
export function sentencesOf(text) {
  return String(text).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

/** R25: what a sentence states that must come from what the member told or what the group holds: each figure, each date
 *  word (a month or a weekday), each quotation, and each name (a capitalised word that is not the sentence's first, or
 *  a first word that a second capitalised word follows; "I" is no name). */
/** @param {unknown} sentence @returns {Fact[]} */
export function factsOf(sentence) {
  const s = String(sentence);
  /** @type {Fact[]} */
  const facts = [];
  /* a quotation's words are its first group or, in curly quotes, its second: one of them always matched */
  for (const m of s.matchAll(QUOTE_RE)) facts.push({ kind: "quotation", value: m[1] ?? m[2] ?? "" });
  const bare = s.replace(QUOTE_RE, " ");
  for (const m of bare.matchAll(FIGURE_RE)) facts.push({ kind: "figure", value: figure(m[0]) });
  for (const m of bare.matchAll(MONTH_RE)) facts.push({ kind: "date", value: (m[1] ?? "").toLowerCase() });
  const words = [...bare.matchAll(WORD_RE)].map((m) => m[0]);
  words.forEach((w, i) => {
    if (!/^[A-ZÀ-Þ]/.test(w) || w === "I" || MONTHS.includes(w.toLowerCase())) return;
    if (i === 0 && !(words[1] && /^[A-ZÀ-Þ]/.test(words[1]) && words[1] !== "I")) return;
    facts.push({ kind: "name", value: w.replace(/['’]s$/, "") });
  });
  return facts;
}

/* Whether a fact is in the sources (what the member told, what the record read holds). */
/** @param {Fact} fact @param {string[]} sources @returns {boolean} */
function heldIn(fact, sources) {
  const text = sources.join("\n");
  if (fact.kind === "quotation") return flat(text).includes(flat(fact.value));
  if (fact.kind === "figure") return [...text.matchAll(FIGURE_RE)].some((m) => figure(m[0]) === fact.value);
  if (fact.kind === "date") return [...text.matchAll(MONTH_RE)].some((m) => (m[1] ?? "").toLowerCase() === fact.value);
  return new RegExp(`(^|[^A-Za-z\\u00C0-\\u024F])${fact.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z\\u00DF-\\u024F])`).test(text);
}

/** An item's text: a text, or an object's `text`. @param {unknown} x @returns {string | null} */
const itemText = (x) => (typeof x === "string" ? x : x && typeof x === "object" && "text" in x && typeof x.text === "string" ? x.text : null);
/** @param {unknown} v @returns {string[]} */
const asTexts = (v) => (typeof v === "string" ? [v] : isList(v) ? textsOf(v.map(itemText)) : []);

/** R25 (pure; `answers` R4's form): `{ok: true, text, withheld, label}` or `{ok: false, code}`. A read is refused while
 *  the serving account's suggestions switch is off (`WRITING_HELP_SUGGESTIONS_OFF`) and on a firsthand field
 *  (`WRITING_HELP_FIRSTHAND_READ`); otherwise each sentence stating a figure, a date, a name or a quotation that is in
 *  neither `told` nor `readLog` is withheld whole (`WRITING_HELP_FACT_ADDED`), never rewritten. The text is answered
 *  with its label `{kind: "machine", asked_by}` and is never stored. Writes nothing; never throws. */
/** @param {unknown} text @param {DraftCheckOptions | null} [opts] @returns {DraftChecked} */
export function checkDraft(text, opts = {}) {
  try {
    /** @type {DraftCheckOptions} */
    const given = opts && typeof opts === "object" ? opts : {};
    const { told = [], readLog = [], firsthand = false, suggestions = false, askedBy = null } = given;
    const read = asTexts(readLog);
    const sources = [...asTexts(told), ...read];
    /** @type {string[]} */
    const kept = [];
    /** @type {Withheld[]} */
    const withheld = [];
    /* DEC-49 REGION is-writing-help-check */
    if (read.length && suggestions !== true) return { ok: false, code: "WRITING_HELP_SUGGESTIONS_OFF" };
    if (read.length && firsthand === true) return { ok: false, code: "WRITING_HELP_FIRSTHAND_READ" };
    for (const sentence of typeof text === "string" ? sentencesOf(text) : []) {
      if (factsOf(sentence).every((f) => heldIn(f, sources))) kept.push(sentence);
      else withheld.push({ sentence, code: "WRITING_HELP_FACT_ADDED" });
    }
    /* END DEC-49 REGION is-writing-help-check */
    return { ok: true, text: kept.join(" "), withheld, label: { kind: "machine", asked_by: typeof askedBy === "string" ? askedBy : null } };
  } catch { return { ok: false, code: "WRITING_HELP_FACT_ADDED" }; }
}
