/* op-declarations R80, R81 (T51 fix round; K4165, K4168): THE OWNERS' DECLARATIONS, held apart from `index.mjs`. An owner
   exports `DECLARED_OPS` beside its ops map, `{op: {classes, machineClasses?, mutating, weight, description, fields?,
   stamps?, needs?}}`; the plane (and the tests, through `test-support`'s collector) hand every owner's to
   `registerDeclaredOps` once, before the first read of any table. This file shapes and checks the rows (the shape, the
   duplicates, the agreement with the hand rows) and answers the pieces `build()` merges; it reads no table of its own,
   no request, store, clock or environment (R7). `weight` and `description` are `op-grades`' and are not read here. */

/**
 * @typedef {Object} DeclaredFields  the body fields an owner's op accepts, and those it requires (R80)
 * @property {readonly string[]} accepts
 * @property {readonly (string | readonly string[])[]} requires  a name, or a list of names of which one is required
 */
/**
 * @typedef {Object} DeclaredRow  an owner's row for one op, as it declares it in `DECLARED_OPS` (R80); `weight` and
 *   `description` are `op-grades`' and are not read here
 * @property {readonly string[] | null} classes  `null` marks a public op
 * @property {readonly string[]} [machineClasses]
 * @property {boolean} mutating
 * @property {readonly string[]} [stamps]
 * @property {string | null} [needs]
 * @property {DeclaredFields} [fields]
 */
/** @typedef {{readonly [op: string]: DeclaredRow}} DeclaredRows  one owner's `DECLARED_OPS`: an op's name to its row */
/** @typedef {{readonly [owner: string]: DeclaredRows} | Array<[string, DeclaredRows]>} DeclaredOwners  an owner to its rows, or a list of pairs */
/**
 * @typedef {Object} DeclaredRecord  one owner's row for one op, checked and copied: the frozen record the registry keeps (R80)
 * @property {string} owner
 * @property {readonly string[] | null} classes
 * @property {readonly string[] | undefined} machineClasses
 * @property {boolean} mutating
 * @property {readonly string[] | undefined} stamps
 * @property {boolean} hasNeeds  whether the row names its `needs`, `null` included
 * @property {string | null | undefined} needs
 * @property {DeclaredFields | undefined} fields
 */
/**
 * @typedef {Object} HandRow  what the hand tables hold for an op (R81)
 * @property {{readonly classes: readonly string[] | null, readonly machineClasses?: readonly string[], readonly mutating: boolean}} spec
 * @property {readonly string[]} stamps
 * @property {boolean} hasNeeds
 * @property {string | null | undefined} needs
 */

const CLASSES = Object.freeze(["admin", "member", "probe", "daemon"]);
const STAMPS = Object.freeze(["author", "bodyBy", "by", "country", "member", "owner", "principal", "proposer", "session", "source",
  "viewer"]);
/* `why` is a code for a developer's diagnostic (BAD_CLASSES, BAD_MACHINE_CLASSES, BAD_MUTATING, BAD_STAMPS, BAD_NEEDS,
   BAD_FIELDS, BAD_ROW, NEEDS_MISSING), never a sentence a member reads */
/** @param {string} op @param {string} why @returns {TypeError} */
const fail = (op, why) => new TypeError(`op-declarations: ${op}: ${why} (R80)`);
/** @param {unknown} v @returns {boolean} */
/* a value's elements when it is a list (`Array.isArray`), else null */
/** @param {unknown} v @returns {readonly unknown[] | null} */
const listOf = (v) => (Array.isArray(v) ? v : null);
/** @param {unknown} v @returns {boolean} */
const names = (v) => { const l = listOf(v); return l !== null && l.every((x) => typeof x === "string" && x.length > 0); };
/** @param {readonly string[]} a @param {readonly string[]} b @returns {boolean} */
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x)) && b.every((x) => a.includes(x));

/* one owner's row for one op, checked and copied: a frozen record the registry keeps, never the owner's own object */
/** @param {string} owner @param {string} op @param {DeclaredRow} row @returns {DeclaredRecord} */
function shape(owner, op, row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) throw fail(op, "BAD_ROW");
  const { classes, machineClasses, mutating, stamps, needs, fields } = row;
  if (classes !== null && !(names(classes) && classes.length > 0 && classes.every((c) => CLASSES.includes(c))))
    throw fail(op, "BAD_CLASSES");
  if (machineClasses !== undefined && !(names(machineClasses) && machineClasses.every((c) => CLASSES.includes(c))))
    throw fail(op, "BAD_MACHINE_CLASSES");
  if (typeof mutating !== "boolean") throw fail(op, "BAD_MUTATING");
  if (stamps !== undefined && !(names(stamps) && stamps.every((s) => STAMPS.includes(s))))
    throw fail(op, "BAD_STAMPS");
  const hasNeeds = Object.hasOwn(row, "needs");
  if (hasNeeds && needs !== null && !(typeof needs === "string" && needs.length > 0)) throw fail(op, "BAD_NEEDS");
  /** @type {DeclaredFields | undefined} */
  let kept;
  if (fields !== undefined) {
    if (!fields || typeof fields !== "object" || Array.isArray(fields) || !names(fields.accepts)
      || listOf(fields.requires) === null || !fields.requires.every((r) => (typeof r === "string" ? r.length > 0 : names(r) && r.length > 0)))
      throw fail(op, "BAD_FIELDS");
    const accepts = [...fields.accepts];
    Object.freeze(accepts);
    const requires = fields.requires.map((r) => { if (typeof r === "string") return r; const any = [...r]; Object.freeze(any); return any; });
    Object.freeze(requires);
    /** @type {DeclaredFields} */
    const k = { accepts, requires };
    Object.freeze(k);
    kept = k;
  }
  /** @param {readonly string[]} l @returns {readonly string[]} */
  const frozenCopy = (l) => { const c = [...l]; Object.freeze(c); return c; };
  /** @type {DeclaredRecord} */
  const rec = { owner, classes: classes === null ? null : frozenCopy(classes),
    machineClasses: machineClasses === undefined ? undefined : frozenCopy(machineClasses), mutating,
    stamps: stamps === undefined ? undefined : frozenCopy(stamps), hasNeeds, needs: hasNeeds ? needs : undefined, fields: kept };
  Object.freeze(rec);
  return rec;
}

/* R80: the owners' rows as `Map<op, record>`, in the order given. `input` is `{owner: {op: row}}` or `[[owner, {op: row}]]`.
   An op in two owners' rows is refused naming both (R81). */
/**
 * @param {DeclaredOwners} input
 * @returns {Map<string, DeclaredRecord>}
 * @throws {TypeError} when the input or an owner's rows are no object, a row is malformed, or two owners declare one op
 */
export function declaredRows(input) {
  if (!input || typeof input !== "object") throw new TypeError("op-declarations: the owners' declarations are an object or a list of pairs (R80)");
  /** @type {Map<string, DeclaredRecord>} */
  const out = new Map(/** @type {Array<[string, DeclaredRecord]>} */ ([]));
  for (const [owner, ops] of Array.isArray(input) ? input : Object.entries(input)) {
    if (!ops || typeof ops !== "object" || Array.isArray(ops)) throw new TypeError(`op-declarations: ${owner}: its DECLARED_OPS is an object (R80)`);
    for (const [op, row] of Object.entries(ops)) {
      const first = out.get(op);
      if (first) throw new TypeError(`op-declarations: ${op}: declared by two owners, ${first.owner} and ${owner} (R81)`);
      out.set(op, shape(owner, op, row));
    }
  }
  return out;
}

/* R81: where an owner's record and the hand tables disagree, `field` names it; `null` when they agree. `hand` is
   `{spec, stamps, hasNeeds, needs}` for an op the hand tables hold. */
/** @param {DeclaredRecord} rec @param {HandRow} hand @returns {string | null} */
export function disagreement(rec, hand) {
  const { spec } = hand;
  if ((rec.classes === null) !== (spec.classes === null) || (rec.classes && spec.classes && !sameSet(rec.classes, spec.classes))) return "classes";
  if ((rec.machineClasses === undefined) !== (spec.machineClasses === undefined)
    || (rec.machineClasses && spec.machineClasses && !sameSet(rec.machineClasses, spec.machineClasses))) return "machineClasses";
  if (rec.mutating !== spec.mutating) return "mutating";
  if (rec.stamps !== undefined && !sameSet(rec.stamps, hand.stamps)) return "stamps";
  if (rec.hasNeeds && (!hand.hasNeeds || rec.needs !== hand.needs)) return "needs";
  return null;
}

/* the pieces `build()` merges for an op the hand tables do not hold (R80) */
/** @param {DeclaredRecord} rec @returns {{classes: string[] | null, machineClasses?: string[], mutating: boolean}} */
export const specOf = (rec) => {
  const classes = rec.classes ? [...rec.classes] : null;
  if (rec.machineClasses) return { classes, machineClasses: [...rec.machineClasses], mutating: rec.mutating };
  return { classes, mutating: rec.mutating };
};
/** @param {DeclaredRecord} rec @returns {string[]} */
export const stampsOf = (rec) => (rec.stamps ? [...rec.stamps] : rec.classes === null ? [] : ["viewer"]);
/* `[has, value]`: an act's row is the owner's (required, else refused); a session read's is null; a public op has none unless given */
/** @param {DeclaredRecord} rec @returns {[true, string | null] | [false, undefined]} */
export function needsOf(rec) {
  /* a row that names its `needs` names a capability or `null` (`shape`) */
  if (rec.hasNeeds) return [true, rec.needs ?? null];
  return rec.classes === null ? [false, undefined] : [true, null];
}
/** @param {DeclaredRecord} rec @returns {boolean} */
export const isPublic = (rec) => rec.classes === null;

/* R80: a mutating op with no hand row names its capability, or is refused: it is the one row with no honest default */
/** @param {DeclaredRecord} rec @param {string} op @returns {void} @throws {TypeError} NEEDS_MISSING */
export function needsRequired(rec, op) {
  if (rec.mutating && !rec.hasNeeds) throw fail(op, "NEEDS_MISSING");
}
