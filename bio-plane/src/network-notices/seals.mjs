/* network-notices — the pure part (requirements: `build/requirements/network-notices.md` R7, R14, R15, R16, R18):
 * UTC ISO weeks, the activity level's cut-offs, and the padded, salted Merkle seals with their openings.
 *
 * A seal commits to one week's member acts on one project. Each act is a leaf `{bundle, digest, operation, at, salt}`
 * (never its author), with its own random 256-bit salt. The leaves sit at random positions among a fixed number of
 * slots (`SEAL_SLOTS`, or the next power of two above it when a week holds more acts), and every other slot holds a
 * salted dummy derived from the seal's private secret, so the root says neither what the acts were nor how many. The
 * week's project seals are the leaves of a second tree of the same shape (`WEEK_SLOTS`), whose root is the one value
 * timestamped for the week (R15). An opening (R17) carries chosen leaves with their salts, their paths to the project
 * seal and the seal's path to the week root, and the timestamp response; `verifyOpening` checks it with nothing but
 * this file and `signatures.parseTimestampResponse`, so a stranger can check it without this instance (R18).
 *
 * Every hash is SHA-256, lowercase hex, over the UTF-8 of a tagged line: the tag keeps a leaf, a dummy and a node from
 * ever being taken for one another (`SEAL_METHOD` states the construction for a verifier written elsewhere). */
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { parseTimestampResponse } from "../tsa.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** R14: one member act's leaf, never its author. @typedef {{bundle: string, digest: string, operation: string, at: string, salt: string}} SealLeaf */
/** R14, R18: a leaf as an opening hands it to be checked: any member may be missing or of another kind, and is hashed as it
 *  is. @typedef {{readonly bundle?: unknown, readonly digest?: unknown, readonly operation?: unknown, readonly at?: unknown, readonly salt?: unknown}} LeafLike */
/** R7: one level and its cut-offs. @typedef {{readonly level: string, readonly min: number, readonly max: number}} ActivityLevel */
/** R14: a tree's levels, leaves first, each a list of lowercase hex hashes. @typedef {string[][]} TreeLevels */
/** R17: an opened leaf, its slot and its path to the project seal. @typedef {{leaf: SealLeaf, position: number, path: string[]}} OpenedLeaf */
/**
 * R17: an opening, as this module publishes it.
 * @typedef {Object} Opening
 * @property {string} format `OPENING_FORMAT`, or one of `OPENING_FORMATS` for one published before T31
 * @property {string} method `SEAL_METHOD.version`
 * @property {string | null} group
 * @property {string} case
 * @property {number} edition
 * @property {string} week
 * @property {string} seal
 * @property {number} size
 * @property {OpenedLeaf[]} leaves
 * @property {number} seal_position
 * @property {string[]} seal_path
 * @property {string | null} week_root
 * @property {number | null} week_size
 * @property {string | null} timestamp the RFC 3161 response, base64; null when the week is untimestamped
 * @property {boolean} untimestamped
 */
/** R18: an opening as `verifyOpening` reads it: any value, each member read as it is.
 * @typedef {{readonly seal?: unknown, readonly week_root?: unknown, readonly leaves?: unknown, readonly size?: unknown, readonly seal_position?: unknown, readonly seal_path?: unknown, readonly week_size?: unknown, readonly timestamp?: unknown}} OpeningLike */
/** R18: an opened leaf as `verifyOpening` reads it. @typedef {{readonly leaf?: unknown, readonly position?: unknown, readonly path?: unknown}} OpenedLeafLike */
/**
 * R18: `verifyOpening`'s answer.
 * @typedef {Object} OpeningVerdict
 * @property {boolean} ok
 * @property {boolean} leaves
 * @property {boolean} seal
 * @property {"bound" | "not_bound" | "untimestamped"} timestamp
 * @property {string} detail
 */

/* ---------------------------------------------------------------- weeks (the Terms: a UTC ISO week) */

export const DAY_MS = 86400000;
export const WEEK_MS = 7 * DAY_MS;

/** The Monday 00:00Z that starts the UTC ISO week holding `ms`.
 * @param {number} ms milliseconds since the epoch @returns {number} */
export function weekStartOf(ms) {
  const d = Math.floor(Number(ms) / DAY_MS) * DAY_MS;
  const dow = (new Date(d).getUTCDay() + 6) % 7;            /* Monday 0 … Sunday 6 */
  return d - dow * DAY_MS;
}

/** The ISO week label `YYYY-Www` of the week starting at `start` (its Thursday names the year).
 * @param {number} start milliseconds since the epoch @returns {string} */
export function weekLabel(start) {
  const thu = new Date(Number(start) + 3 * DAY_MS);
  const year = thu.getUTCFullYear();
  const jan4 = Date.UTC(year, 0, 4);
  const week = 1 + Math.round((weekStartOf(thu.getTime()) - weekStartOf(jan4)) / WEEK_MS);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/** The start (ms) of the week a label names, or null for a label that is not one.
 * @param {unknown} label @returns {number | null} */
export function weekStartFromLabel(label) {
  const m = typeof label === "string" ? /^(\d{4})-W(\d{2})$/.exec(label) : null;
  if (!m) return null;
  const start = weekStartOf(Date.UTC(Number(m[1]), 0, 4)) + (Number(m[2]) - 1) * WEEK_MS;
  return weekLabel(start) === label ? start : null;
}

/** The date `YYYY-MM-DD` (UTC) of `ms`. @type {(ms: number) => string} */
export const dateOf = (ms) => new Date(Number(ms)).toISOString().slice(0, 10);

/** `YYYY-MM-DD` that is a real calendar date, as milliseconds at its 00:00Z; null otherwise.
 * @param {unknown} v @returns {number | null} */
export function parseDate(v) {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(ms) && dateOf(ms) === v ? ms : null;
}

/* ---------------------------------------------------------------- the activity level (R7, R9, R10) */

/** R9: the window, in complete weeks before `as_of`. */
export const ACTIVITY_WINDOW = 13;
/** R7: the five levels and their cut-offs, this module's constants, highest first: a level holds from `min` counted
 *  weeks up to the next level's `min`. */
/** @type {readonly ActivityLevel[]} */
export const ACTIVITY_LEVELS = Object.freeze([
  Object.freeze({ level: "Very active", min: 10, max: 13 }),
  Object.freeze({ level: "Active", min: 7, max: 9 }),
  Object.freeze({ level: "Some work", min: 4, max: 6 }),
  Object.freeze({ level: "Quiet", min: 1, max: 3 }),
  Object.freeze({ level: "Dormant", min: 0, max: 0 }),
]);
/** R10: the method's version; a change to the method is a new version. */
export const ACTIVITY_METHOD_VERSION = "civicsmith-working-on-activity/1";
/** R10 (DEC-124, K1365 (2)): the labels attestations named this same method by before T31's rename. Renaming the label is
 *  not a change to the method, so a reader holding an earlier attestation finds its method here. */
export const ACTIVITY_METHOD_EARLIER_LABELS = Object.freeze(["civicos-working-on-activity/1"]);
/** R10: the method as fixed text with its version. */
export const ACTIVITY_METHOD = Object.freeze({
  version: ACTIVITY_METHOD_VERSION,
  earlier_labels: ACTIVITY_METHOD_EARLIER_LABELS,
  same_method: word("network-notices.earlier_label_names"),
  window: word("network-notices.complete_utc_iso", { activity_window: String(ACTIVITY_WINDOW) }),
  counted: word("network-notices.week_counts_holds"),
  member_act: word("network-notices.member_act_write"),
  levels: ACTIVITY_LEVELS.map((l) => localize("network-notices.seals.level_v1_counted_weeks", "{level}: {v1} counted weeks", { level: String(l.level), v1: String(l.min === l.max ? l.min : `${l.min} to ${l.max}`) })),
  never_counted: word("network-notices.counted_assistant_work"),
});

/** R7: the level for a number of counted weeks; a value that is not a number counts as none.
 * @param {unknown} weeksCounted @returns {string} */
export function levelOf(weeksCounted) {
  const n = Math.max(0, Math.min(ACTIVITY_WINDOW, Math.trunc(Number(weeksCounted) || 0)));
  for (const l of ACTIVITY_LEVELS) if (n >= l.min) return l.level;
  return "Dormant";   /* never reached: `Dormant`'s `min` is 0, so some level always holds */
}

/* ---------------------------------------------------------------- the seals (R14–R18) */

/** R17 (DEC-124, K1365): an opening's `format`. One published before T31 keeps its bytes and its earlier label; every
 *  reader, `verifyOpening` included, accepts both, forever, as the same format. */
export const OPENING_FORMAT = "civicsmith-working-on-opening/1";
export const OPENING_FORMATS = Object.freeze([OPENING_FORMAT, "civicos-working-on-opening/1"]);

/** The fewest slots a project's week seal and a week's root are padded to. */
export const SEAL_SLOTS = 1024;
export const WEEK_SLOTS = 256;
/** The construction, stated for a verifier written elsewhere (R18). Its name and its four hash tags are permanent
 *  (R14; DEC-124, K1365 (2)): every seal already timestamped was hashed under them, so renaming them would break the
 *  opening of every week sealed before. */
export const SEAL_METHOD = Object.freeze({
  version: "civicos-working-on-seal/1",
  hash: "SHA-256, lowercase hex, over the UTF-8 bytes of the tagged line",
  leaf: "civicos-seal-leaf/1\\n + canonical JSON of {bundle, digest, operation, at, salt}",
  node: "civicos-seal-node/1\\n + left hash + right hash",
  week_leaf: "civicos-week-leaf/1\\n + the project seal",
  path: "siblings from the leaf upward; the leaf's position, read bit by bit from the lowest, says which side it is on",
});

/** @type {(tag: string, s: string | undefined) => string} */
const tagged = (tag, s) => sha256HexSync(`${tag}\n${s}`);
/** R14: a leaf's hash. @type {(leaf: LeafLike) => string} */
export const leafHash = (leaf) => tagged("civicos-seal-leaf/1", canonicalJson({
  bundle: leaf.bundle, digest: leaf.digest, operation: leaf.operation, at: leaf.at, salt: leaf.salt }));
/** R14: a node's hash over its two children. @type {(l: string, r: string) => string} */
export const nodeHash = (l, r) => tagged("civicos-seal-node/1", `${l}${r}`);
/** R15: a project seal's leaf in the week's tree. @type {(seal: string) => string} */
export const weekLeafHash = (seal) => tagged("civicos-week-leaf/1", seal);
/** @type {(secret: string, i: number) => string} */
const dummyHash = (secret, i) => tagged("civicos-seal-dummy/1", `${secret}\n${i}`);

/** The slot count for `n` leaves: `min`, or the next power of two at or above `n`.
 * @param {number} n @param {number} min @returns {number} */
export function slotsFor(n, min) {
  let s = min;
  while (s < n) s *= 2;
  return s;
}

/** 256 random bits, hex. @param {number} [bytes] @returns {string} */
export function randomHex(bytes = 32) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** `n` distinct random positions in `[0, size)`.
 * @param {number} n @param {number} size @returns {number[]} */
export function randomPositions(n, size) {
  /** @type {Set<number>} */
  const taken = new Set();
  const u = new Uint32Array(1);
  while (taken.size < n) {
    crypto.getRandomValues(u);
    taken.add((u[0] ?? 0) % size);   /* a Uint32Array of length 1 always holds index 0 */
  }
  return [...taken];
}

/** The tree's levels, leaves first: `hashes` holds every slot's hash (`placed` at their positions, a dummy derived from
 *  `secret` in every other slot).
 * @param {ReadonlyMap<number, string>} placed @param {number} size a power of two @param {string} secret
 * @returns {TreeLevels} */
export function treeOf(placed, size, secret) {
  /** @type {string[]} every slot is filled below, in order, as the sized array was */
  const level = [];
  for (let i = 0; i < size; i++) level[i] = placed.get(i) ?? dummyHash(secret, i);
  const levels = [level];
  for (let cur = level; cur.length > 1;) {
    /** @type {string[]} every node is filled below, in order */
    const next = [];
    /* a level's length is a power of two, so both children are always there */
    for (let i = 0; i < cur.length / 2; i++) next[i] = nodeHash(cur[2 * i] ?? "", cur[2 * i + 1] ?? "");
    levels.push(next);
    cur = next;
  }
  return levels;
}
/** The tree's root. @type {(levels: TreeLevels) => string} */
export const rootOf = (levels) => /** @type {string} every level holds a hash */ (/** @type {string[]} */ (levels[levels.length - 1])[0]);
/** The siblings of slot `pos`, leaf level upward. @param {TreeLevels} levels @param {number} pos @returns {string[]} */
export function pathOf(levels, pos) {
  /** @type {string[]} */
  const out = [];
  for (let l = 0, p = pos; l < levels.length - 1; l++, p >>= 1) out.push(/** @type {string} */ (/** @type {string[]} */ (levels[l])[p ^ 1]));
  return out;
}
/** The root a hash at `pos` reaches through `path`.
 * @param {string} hash @param {unknown} pos @param {Iterable<string>} path @returns {string} */
export function climb(hash, pos, path) {
  let h = hash, p = Number(pos);
  for (const s of path) { h = p & 1 ? nodeHash(s, h) : nodeHash(h, s); p >>= 1; }
  return h;
}

const HEX64 = /^[0-9a-f]{64}$/;
/** A list, its items read one by one as they are. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @type {(s: unknown) => Uint8Array | null} */
const b64ToBytes = (s) => { try { return Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0)); } catch { return null; } };

/** R18: PURE. Whether an opening's leaves hash to the project seal it names, whether that seal reaches the week root,
 *  and whether the timestamp response is bound to that root (`signatures.parseTimestampResponse`). It reads no label:
 *  an opening under either of `OPENING_FORMATS` is checked the same (R17), the construction being `SEAL_METHOD`'s. Answers
 *  `{ok, leaves, seal, timestamp, detail}`: `leaves` true when every leaf climbs to the seal, `seal` true when the seal
 *  climbs to the week root, `timestamp` `"bound"`, `"not_bound"` or `"untimestamped"`; `ok` when all hold and the week
 *  is timestamped. Never throws.
 * @param {unknown} opening @returns {OpeningVerdict} */
export function verifyOpening(opening) {
  try {
    /** @type {OpeningLike | null} */
    const o = opening && typeof opening === "object" ? opening : null;
    /* `RegExp.test` reads any value as its text, as `String` does (a symbol throws there, and answers "not an opening") */
    if (!o || !HEX64.test(String(o.seal)) || !HEX64.test(String(o.week_root)) || !isList(o.leaves))
      return { ok: false, leaves: false, seal: false, timestamp: "not_bound", detail: "not an opening" };
    const sealHex = String(o.seal);   /* the text `weekLeafHash` hashes, as its template would read it */
    /** @type {(p: unknown, size: unknown) => p is string[]} */
    const okPath = (p, size) => isList(p) && 2 ** p.length === size && p.every((x) => HEX64.test(String(x)));
    /** @type {readonly unknown[]} */
    const listed = o.leaves;
    const leaves = listed.length > 0 && listed.every((/** @type {unknown} */ item) => {
      /** @type {OpenedLeafLike | null} */
      const x = item && typeof item === "object" ? item : null;
      /* `x.position < o.size` compares as the language compares any two values */
      /* `typeof` adds nothing to `Number.isInteger`, which is false for any other kind; `<` reads `o.size` as `Number` does */
      return !!x && !!x.leaf && typeof x.position === "number" && Number.isInteger(x.position)
        && x.position >= 0 && x.position < Number(o.size)
        && okPath(x.path, o.size)
        && climb(leafHash(/** @type {LeafLike} an object: its members are read as they are */ (x.leaf)), x.position, x.path) === o.seal;
    });
    const seal = Number.isInteger(o.seal_position) && okPath(o.seal_path, o.week_size)
      && climb(weekLeafHash(sealHex), o.seal_position, o.seal_path) === o.week_root;
    /** @type {"bound" | "not_bound" | "untimestamped"} */
    let timestamp = "untimestamped";
    if (o.timestamp) {
      const bytes = b64ToBytes(o.timestamp);
      timestamp = bytes && parseTimestampResponse(bytes, o.week_root).ok ? "bound" : "not_bound";
    }
    const ok = leaves && seal && timestamp === "bound";
    return { ok, leaves, seal, timestamp,
             detail: ok ? "every leaf hashes to the sealed root, and the timestamp is bound to the week's root"
               : !leaves ? "a leaf does not hash to the project's seal" : !seal ? "the seal does not reach the week's root"
               : timestamp === "untimestamped" ? "the leaves hash to the sealed root; the week was not timestamped"
               : "the timestamp is not bound to the week's root" };
  } catch {
    return { ok: false, leaves: false, seal: false, timestamp: "not_bound", detail: "not an opening" };
  }
}
