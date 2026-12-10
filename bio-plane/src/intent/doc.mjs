/* intent's documents (R2, R8–R11, R26): the aspiration and the goal, which are record documents of their own types, and
 * the two things intent writes into a project's document (the objective's condition and the adoptions). The record's
 * front matter grammar (record-grammar's `parseFrontmatter`) has one level of map, lists of flat maps and inline scalar
 * lists, and no escapes; so a scalar written here is a bare token or a quoted string holding no quote, backslash or
 * line break, and every free text a member writes (a statement, bounds, a dead end, a lesson, a reason) lives in a
 * body section, where any text is kept as written. Each edit rewrites one field or one section and leaves every other
 * byte alone. */

import { parseFrontmatter, deriveInquiryTitle, BASIS_GRADES } from "../record-grammar/index.mjs";
import { word } from "../setup-words/index.mjs";
/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { Condition, HeldCondition } from "./index.mjs" */

export const ASPIRATION = "aspiration", GOAL = "goal";
export const ASPIRATION_SCOPES = Object.freeze(["group", "project", "member"]);
/** The grades a condition may require: record-grammar's, never a copy of them (N181 (3)). */
export const GRADES = BASIS_GRADES;

/** A token the grammar holds bare: an id, a key, a grade, a kind. */
export const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:\/-]{0,199}$/;
/** A string the grammar holds between quotes, which has no escape. */
/** @param {unknown} s @returns {boolean} */
export const quotable = (s) => typeof s === "string" && !/["\\\r\n]/.test(s);
/** @param {unknown} s @returns {string} */
export const q = (s) => `"${String(s).replace(/["\\\r\n]/g, " ")}"`;

/** The front matter of a document's text, when it is a map; null otherwise. @param {unknown} text @returns {FrontMap | null} */
export const parseFm = (text) => {
  if (typeof text !== "string") return null;
  const d = parseFrontmatter(text).data;
  return d && typeof d === "object" && !Array.isArray(d) ? d : null;
};

/* The front matter's line span: [1, end) are its lines, `end` the closing fence; null when there is none. */
/** The text at `i` of a list every caller reads below its length (a line before the fence, a group the pattern always
 *  matches); a TypeError past it, as reading a member of nothing is.
 *  @param {ReadonlyArray<string>} lines @param {number} i @returns {string} */
function lineAt(lines, i) {
  const line = lines[i];
  if (line === undefined) throw new TypeError(`intent: no text at ${i}`);
  return line;
}

/** @param {string[]} lines @returns {number | null} */
function fence(lines) {
  if (lines[0] !== "---") return null;
  const end = lines.indexOf("---", 1);
  return end === -1 ? null : end;
}

/** Set a column-0 scalar, adding it before the closing fence when the document does not carry it. */
/** @param {string} text @param {string} key @param {string} value @returns {string} */
export function setField(text, key, value) {
  const lines = text.split("\n");
  const end = fence(lines);
  if (end === null) return text;
  for (let i = 1; i < end; i++) if (lineAt(lines, i).startsWith(key + ":")) { lines[i] = `${key}: ${value}`; return lines.join("\n"); }
  return [...lines.slice(0, end), `${key}: ${value}`, ...lines.slice(end)].join("\n");
}

/** Remove a column-0 key and every indented line under it; the text unchanged when the key is absent. */
/** @param {string} text @param {string} key @returns {string} */
export function removeBlock(text, key) {
  const lines = text.split("\n");
  const end = fence(lines);
  if (end === null) return text;
  const at = lines.findIndex((l, i) => i > 0 && i < end && l.startsWith(key + ":"));
  if (at === -1) return text;
  let last = at;
  for (let i = at + 1; i < end && (/^\s/.test(lineAt(lines, i))
                                    || lineAt(lines, i).trim() === ""); i++) last = i;
  return [...lines.slice(0, at), ...lines.slice(last + 1)].join("\n");
}

/** Put a block (`key:` and its indented lines) before the closing fence, replacing any held under that key. */
/** @param {string} text @param {string} key @param {string[]} childLines @returns {string} */
export function setBlock(text, key, childLines) {
  const lines = removeBlock(text, key).split("\n");
  const end = fence(lines);
  if (end === null) return text;
  return [...lines.slice(0, end), `${key}:`, ...childLines, ...lines.slice(end)].join("\n");
}

/** Append one flat map to a column-0 list, for its absent, inline-empty and block shapes; null for any other. */
/** @param {string} text @param {string} key @param {Readonly<Record<string, string>>} fields @returns {string | null} */
export function appendItem(text, key, fields) {
  const lines = text.split("\n");
  const end = fence(lines);
  if (end === null) return null;
  const item = Object.entries(fields).map(([k, v], i) => `${i ? "    " : "  - "}${k}: ${v}`);
  const at = lines.findIndex((l, i) => i > 0 && i < end && l.startsWith(key + ":"));
  if (at === -1) return [...lines.slice(0, end), `${key}:`, ...item, ...lines.slice(end)].join("\n");
  const rest = lineAt(lines, at).slice(key.length + 1).trim();
  if (rest === "[]") return [...lines.slice(0, at), `${key}:`, ...item, ...lines.slice(at + 1)].join("\n");
  if (rest !== "") return null;
  let last = at;
  for (let i = at + 1; i < end && /^\s/.test(lineAt(lines, i)); i++) last = i;
  return [...lines.slice(0, last + 1), ...item, ...lines.slice(last + 1)].join("\n");
}

/** Append one `state_history` entry, as every state move in the record is written (C-4.2). */
/** @typedef {{ at: string, from: string, to: string, blurb: string, author: string }} HistoryEntry one state move as `state_history` records it */
/** @param {string} text @param {HistoryEntry} entry @returns {string | null} */
export function appendHistory(text, { at, from, to, blurb, author }) {
  return appendItem(text, "state_history",
    { timestamp: q(at), from_state: from, to_state: to, blurb: q(blurb), author: TOKEN.test(author) ? author : q(author) });
}

/* ---- body sections: `## <heading>` to the next `## ` ---- */

/** @param {string} text @param {string} heading @returns {{ at: number, start: number, end: number } | null} */
function sectionSpan(text, heading) {
  const marker = `\n## ${heading}\n`;
  const at = text.indexOf(marker);
  if (at === -1) return null;
  const start = at + marker.length;
  const nxt = text.indexOf("\n## ", start - 1);
  return { at, start, end: nxt === -1 ? text.length : nxt };
}

/** The text of a body section, trimmed; null when the document has no such section. */
/** @param {unknown} text @param {string} heading @returns {string | null} */
export function readSection(text, heading) {
  if (typeof text !== "string") return null;
  const s = sectionSpan(text, heading);
  return s ? text.slice(s.start, s.end).trim() : null;
}

/** Replace a body section's text, adding the section at the end when absent. */
/** @param {string} text @param {string} heading @param {string} body @returns {string} */
export function setSection(text, heading, body) {
  const s = sectionSpan(text, heading);
  const content = `\n${String(body).trim()}\n`;
  if (!s) return `${text.replace(/\n*$/, "\n")}\n## ${heading}\n${content}`;
  return text.slice(0, s.start) + content + text.slice(s.end);
}

/** Append an entry at the end of a body section, adding the section when absent. */
/** @param {string} text @param {string} heading @param {string} entry @returns {string} */
export function appendSection(text, heading, entry) {
  const s = sectionSpan(text, heading);
  if (!s) return `${text.replace(/\n*$/, "\n")}\n## ${heading}\n\n${entry.trim()}\n`;
  const head = text.slice(0, s.end).replace(/\n*$/, "\n");
  return `${head}\n${entry.trim()}\n${text.slice(s.end)}`;
}

/** A Session Log entry, as every authored revision in the record carries one (C-13.2). */
/** @param {string} text @param {string} at @param {string} what @param {string} author @param {string} changes @returns {string} */
export const logEntry = (text, at, what, author, changes) =>
  appendSection(text, "Session Log", `### Session ${at} | ${what} | ${author}\nChanges: ${changes}`);

/** R11: the dead ends recorded under an aspiration, oldest first, each `{at, author, note}`. */
/** @typedef {{ at: string, author: string, note: string }} DeadEnd R11: one dead end, dated and authored */
/** @param {unknown} text @returns {DeadEnd[]} */
export function deadEndsOf(text) {
  const body = readSection(text, "Dead Ends");
  if (!body) return [];
  /** @type {DeadEnd[]} */
  const out = [];
  for (const part of body.split(/\n(?=### )/)) {
    const m = /^### (\S+) \| (.+)\n?([\s\S]*)$/.exec(part.trim());
    if (m) out.push({ at: lineAt(m, 1), author: lineAt(m, 2).trim(), note: lineAt(m, 3).trim() });
  }
  return out;
}

/** The title a pursuit document carries: its statement's first line, cut as a question's title is (R10 of inquiry). */
/** @param {unknown} statement @returns {string} */
export const titleOf = (statement) => (deriveInquiryTitle(statement) || "untitled").replace(/["\\]/g, "'");

/** R26 (K171, K229): a pursuit document's id, `record-core`'s allocated number and a fixed word for its type, so the
 *  catalogue's id grammar (C-1.2) holds and the id says what kind of thing it names and nothing of what it says. */
/** @param {unknown} allocated @param {string} type @returns {string} */
export const pursuitId = (allocated, type) => `${allocated}-${type}`;

/* R26 (K229): the core fields C-2.2 asks of every record document that the act itself states: a member's act
   (`produced_by`), nothing pending, nothing drawn. `group` is stamped by `promotion` from the instance's producing
   group (its R13), so it is not written here. */
const CORE_TAIL = Object.freeze(["produced_by:", "  mode: human", "  capability_tier: session", "references: []",
  "state_history: []", "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null", "  source: null",
  "visuals: []"]);

/** R26: a new aspiration's document, `held`. */
/**
 * @typedef {{ id: string, scope: string, owner: string | null, statement: string, entities: string[], progressions: string[], author: string, at: string }} AspirationFields
 */
/** @param {AspirationFields} fields @returns {string} */
export function aspirationDoc({ id, scope, owner, statement, entities, progressions, author, at }) {
  return ["---", `id: ${id}`, `object_type: ${ASPIRATION}`, `schema: ${ASPIRATION}@1`, `title: ${q(titleOf(statement))}`,
    "current_state: held", "prior_state: null", `created: ${q(at)}`, `last_updated: ${q(at)}`,
    `scope: ${scope}`, `owner: ${owner ?? "null"}`, `entities: [${entities.join(", ")}]`,
    `progressions: [${progressions.join(", ")}]`, `author: ${TOKEN.test(author) ? author : q(author)}`,
    ...CORE_TAIL, "---", "", "## Statement", "", statement.trim(), "", "## Dead Ends", "",
    "## Session Log", "", `### Session ${at} | Declared | ${author}`, word("intent.changes_aspiration_declared", { scope: String(scope) }), ""].join("\n");
}

/** R26: a new goal's document, `open`. */
/** @typedef {{ id: string, statement: string, bounds: string, aspiration: string | null, author: string, at: string }} GoalFields */
/** @param {GoalFields} fields @returns {string} */
export function goalDoc({ id, statement, bounds, aspiration, author, at }) {
  return ["---", `id: ${id}`, `object_type: ${GOAL}`, `schema: ${GOAL}@1`, `title: ${q(titleOf(statement))}`,
    "current_state: open", "prior_state: null", `created: ${q(at)}`, `last_updated: ${q(at)}`,
    `aspiration: ${aspiration ?? "null"}`, `author: ${TOKEN.test(author) ? author : q(author)}`, "objectives: []",
    ...CORE_TAIL, "---", "", "## Statement", "", statement.trim(), "", "## Bounds", "",
    bounds.trim(), "", "## Session Log", "", `### Session ${at} | Declared | ${author}`, word("intent.changes_goal_declared"), ""]
    .join("\n");
}

/* ---- the objective's condition, in the project's front matter (R2; Suggestions, "Where the condition lives") ---- */

export const CONDITION_KEY = "objective_condition";

/** R31: the period fields a filter's `amount` may carry (money's, its R9), in their written order. */
/** @type {ReadonlyArray<"from" | "to" | "precision" | "zone" | "fiscal" | "body">} */
export const AMOUNT_PERIOD_FIELDS = Object.freeze(["from", "to", "precision", "zone", "fiscal", "body"]);
const AMOUNT_PREFIX = "amount_";
/** R31: the scalar fields and the lists of a filter's `amount`, in their written order. */
/** @type {ReadonlyArray<"min" | "max" | "currency">} */
const AMOUNT_SCALARS = ["min", "max", "currency"];
/** @type {ReadonlyArray<"kinds" | "phases">} */
const AMOUNT_LISTS = ["kinds", "phases"];

/** The author's words on one line the front matter holds: a quote, backslash or any run of white space (a line break
 *  included) becomes one space. The Session Log keeps the words whole; this is the copy that travels with the condition. */
/** @param {unknown} s @returns {string} */
export const oneLine = (s) => String(s).replace(/["\\\s]+/g, " ").trim();

/** The condition's lines under `objective_condition:`. Every value was checked to be a bare token first, or (the
 *  `amount` filter, R31) a string the grammar holds between quotes. The front matter has one level of map, so the
 *  amount is written flat as `amount_*` keys, apart from the `filter_*` keys a member's other filters take. */
/** @param {Condition} c @param {string} by @param {string} at @param {string} reason @returns {string[]} */
export function conditionLines(c, by, at, reason) {
  const lines = [`  progression: ${c.progression}`, `  entity: ${c.entity}`, `  relation: ${c.relation ?? "null"}`];
  for (const [k, v] of Object.entries(c.filter || {})) {
    if (k !== "amount") { lines.push(`  filter_${k}: ${v}`); continue; }
    if (typeof v === "string") continue;   /* R2's grammar read `amount` as a map: a word has none of its fields */
    for (const f of AMOUNT_SCALARS) if (v[f] != null) lines.push(`  ${AMOUNT_PREFIX}${f}: ${q(v[f])}`);
    for (const f of AMOUNT_LISTS) if (v[f]) lines.push(`  ${AMOUNT_PREFIX}${f}: [${v[f].map(q).join(", ")}]`);
    for (const f of AMOUNT_PERIOD_FIELDS) if (v.period && v.period[f] != null) lines.push(`  ${AMOUNT_PREFIX}period_${f}: ${q(v.period[f])}`);
  }
  lines.push(`  required_grade: ${c.required.grade ?? "null"}`, `  required_stages: [${c.required.stages.join(", ")}]`,
             `  share: ${c.satisfied.share}`, `  set_by: ${TOKEN.test(by) ? by : q(by)}`, `  set_at: ${q(at)}`,
             `  set_reason: ${q(oneLine(reason))}`);
  return lines;
}

/** The condition a project's document holds, in the shape R2 takes, with who set it, when and why (`set_reason`, null for
 *  a condition set before the reason was stored); null when none. */
/** @param {{ readonly [key: string]: unknown } | null | undefined} fm a document's front matter, as the record or the
 *  promotion hands it @returns {HeldCondition | null} */
export function conditionOf(fm) {
  const block = fm && fm[CONDITION_KEY];
  if (!block || typeof block !== "object" || Array.isArray(block)) return null;
  const b = /** @type {FrontMap} R2's own block, as `conditionLines` writes it into the front matter */ (block);
  /** @type {FrontMap} */
  const filter = {};
  for (const [k, v] of Object.entries(b)) if (k.startsWith("filter_")) filter[k.slice(7)] = v;
  /* R31: the amount filter, read back from its flat keys in the shape it was set in */
  /** @type {FrontMap} */
  const amount = {};
  /** @type {FrontMap} */
  const period = {};
  for (const [k, v] of Object.entries(b)) {
    if (!k.startsWith(AMOUNT_PREFIX)) continue;
    const f = k.slice(AMOUNT_PREFIX.length);
    if (f.startsWith("period_")) period[f.slice(7)] = v; else amount[f] = v;
  }
  if (Object.keys(period).length) amount.period = period;
  if (Object.keys(amount).length) filter.amount = amount;
  const stages = Array.isArray(b.required_stages) ? b.required_stages.map(String).filter((s) => s !== "") : [];
  return {
    condition: { progression: b.progression ?? null, entity: b.entity ?? null, relation: b.relation ?? null,
                 filter: Object.keys(filter).length ? filter : null,
                 required: { grade: b.required_grade ?? null, stages }, satisfied: { share: b.share ?? null } },
    set_by: b.set_by ?? null, set_at: b.set_at ?? null, set_reason: b.set_reason ?? null,
  };
}
