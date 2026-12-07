/* inquiry — the partition read's pure parts (requirements: `build/requirements/inquiry.md`, R65). A question's groups and
 * ungrouped legs from its document, and the `ground` acts it records from before the table that keeps them: an act's
 * Session Log entry (R28), which holds the reason and the pair BEFORE it and no pair after. Nothing here throws. */

/** A map of the module's own document's frontmatter (its own channel, R2). @param {unknown} v @returns {v is { [key: string]: unknown }} */
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A list of the module's own document's frontmatter (R2). @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);

/** A `grounds[]` entry of the module's own document that names its ground. @param {unknown} r @returns {r is { [key: string]: unknown } & { ground: string }} */
const isGroundRow = (r) => isMap(r) && typeof r.ground === "string";

/** @typedef {{ ground: string, statement: string | null, asserted_by: string | null, at: string | null, legs: number[] }} PartitionGroup */
/** @typedef {{ grouped: boolean, answered: boolean, groups: PartitionGroup[], ungrouped: number[] }} DocPartition */
/** @typedef {{ state: string, grade: string | null }} AxisPair */
/** @typedef {{ capture?: AxisPair, connection?: AxisPair, testimony?: AxisPair }} StrengthPair */
/**
 * @typedef {Object} LoggedChange
 * @property {string} at
 * @property {string} by
 * @property {"authored" | "restructured"} act
 * @property {string | null} reason
 * @property {PartitionGroup[]} groups
 * @property {StrengthPair | null} strength_before
 * @property {null} strength_after
 * @property {false} strength_after_recorded
 */

/** R65: `{grouped, groups, ungrouped}` over one inquiry document's frontmatter. `groups` are the document's grounds in
 *  its order, each `{ground, statement, asserted_by, at, legs}` (`statement` null when none, `legs` the ordinals of the
 *  legs naming the ground, R27); `ungrouped` the ordinals of the legs that name no ground; `grouped` whether any leg names
 *  one; `answered` whether the question was partitioned at all, a held `grounds: []` (no ground, every supporting leg
 *  necessary, R85) being an answer. A leg is an object entry of `basis[]`, addressed as `ground` addresses it. */
/** @param {unknown} fm @returns {DocPartition} */
export function partitionOfDoc(fm) {
  const legs = isMap(fm) && isList(fm.basis) ? fm.basis.filter(isMap) : [];
  const label = legs.map((l) => (typeof l.ground === "string" && l.ground.trim() ? l.ground.trim() : null));
  const rows = isMap(fm) && isList(fm.grounds) ? fm.grounds.filter(isGroundRow) : [];
  const groups = rows.map((r) => ({
    ground: r.ground.trim(), statement: typeof r.statement === "string" ? r.statement : null,
    asserted_by: typeof r.asserted_by === "string" ? r.asserted_by : null, at: typeof r.at === "string" ? r.at : null,
    legs: label.flatMap((g, i) => (g === r.ground.trim() ? [i] : [])) }));
  return { grouped: label.some((g) => g !== null), answered: label.some((g) => g !== null) || (isMap(fm) && Array.isArray(fm.grounds)),
           groups,
           ungrouped: label.flatMap((g, i) => (g === null ? [i] : [])) };
}

/* "capture C, connection undetermined, testimony B" as the pair `strength` answers, `{axis: {state, grade}}`: a grade
   letter is a graded axis, any other word its state with no grade. Null for text that is no pair. */
/** @param {unknown} text @returns {StrengthPair | null} */
function pairOf(text) {
  /** @type {StrengthPair} */
  const out = {};
  for (const part of String(text ?? "").replace(/\.\s*$/, "").split(", ")) {
    const m = /^(capture|connection|testimony) (\S+)$/.exec(part.trim());
    if (!m) return null;
    const axis = /** @type {"capture" | "connection" | "testimony"} the regex's own three words */ (m[1]);
    const g = m[2] ?? "";
    out[axis] = /^[A-D]$/.test(g) ? { state: "graded", grade: g } : { state: g, grade: null };
  }
  return out.capture && out.connection ? out : null;
}

/* A `Changes:` line's groups, `{ground, legs}` each: "2 group(s) over 2 leg(s) — g1: 0; g2: 1, 2." or "grouping removed; …". */
/** @param {string} line @returns {Array<{ ground: string, legs: number[] }>} */
function changedGroups(line) {
  const at = line.indexOf(" — ");
  if (at < 0) return [];
  return line.slice(at + 3).replace(/\.\s*$/, "").split("; ").flatMap((g) => {
    const m = /^(.+?): (\d+(?:, \d+)*)$/.exec(g);
    return m && m[1] !== undefined && m[2] !== undefined ? [{ ground: m[1], legs: m[2].split(", ").map(Number) }] : [];
  });
}

/** R65: the `ground` acts a document's Session Log records, oldest first, each as `partitionOf` answers a change made
 *  before the act recorded its pairs: `{at, by, act, reason, groups, strength_before, strength_after: null,
 *  strength_after_recorded: false}`. `groups` carry the ground and its legs the log names, and `statement`, `asserted_by`
 *  and `at` null (the log does not hold them). `skip(at, by)` is true for an act the table already holds. */
/** @param {unknown} markdown @param {(at: string, by: string) => boolean} [skip] @returns {LoggedChange[]} */
export function loggedChanges(markdown, skip = () => false) {
  const text = String(markdown ?? "");
  const start = text.indexOf("## Session Log");
  if (start < 0) return [];
  const next = text.indexOf("\n## ", start + 1);
  const entries = text.slice(start, next === -1 ? text.length : next).split(/^### Session /m).slice(1);
  /** @type {LoggedChange[]} */
  const out = [];
  for (const e of entries) {
    const lines = e.split("\n");
    const head = /^(\S+) \| (Grouped|Restructured) \| (.+)$/.exec((lines[0] ?? "").trim());
    if (!head || !lines.some((l) => l.startsWith("Trigger: op=inquiryground"))) continue;
    const [, at = "", title, by = ""] = head;
    if (skip(at, by)) continue;
    /** @param {string} name @returns {string | null} */
    const field = (name) => { const l = lines.find((x) => x.startsWith(`${name}: `)); return l ? l.slice(name.length + 2).trim() : null; };
    out.push({ at, by, act: title === "Grouped" ? "authored" : "restructured", reason: title === "Grouped" ? null : field("Reason"),
               groups: changedGroups(field("Changes") ?? "")
                 .map((g) => ({ ground: g.ground, statement: null, asserted_by: null, at: null, legs: g.legs })),
               strength_before: pairOf(field("Strength before")), strength_after: null, strength_after_recorded: false });
  }
  return out;
}
