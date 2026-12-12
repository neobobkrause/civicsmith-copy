// @ts-check
/* connection-grammar: the one shape every relationship the record holds is presented in (R1), and the derived id a
   leg cites and a checker re-derives (R11). Pure: nothing here reads a store, the network or a clock (R16). */
import { BASIS_GRADES, idPattern, canonicalJson, sha256HexSync } from '../record-grammar/index.mjs';
import { word, localize } from '../setup-words/index.mjs';
import { membersOf, entriesOf, textOf } from './decode.mjs';

/** @import { JsonValue } from '../record-grammar/bundle.mjs' */
/** @import { Validity } from '../civil-time/values.mjs' */
/**
 * A connection's grade: its assertion's letter and its two ends' letters, from `record-grammar`'s `BASIS_GRADES` (R1).
 * @typedef {Object} Grade
 * @property {string} assertion
 * @property {string[]} ends [from_grade, to_grade]
 */
/**
 * What a derived connection carries: how it was derived, from what, and as of when (R1, R11).
 * @typedef {Object} Derived
 * @property {string} method
 * @property {readonly JsonValue[]} inputs what it was derived from, as the owner names them
 * @property {string} as_of
 */
/**
 * One relationship in the one shape (R1). `from` and `to` are record ids (R21); `valid` is `civil-time`'s validity
 * value `{from, to, precision, zone}`; `undetermined` marks an item undetermined at the date asked, its `why` exactly as
 * `civil-time` answers it (R6).
 * @typedef {Object} Connection
 * @property {string} id
 * @property {string} from
 * @property {string} to
 * @property {string} kind
 * @property {string} owner
 * @property {Validity} valid
 * @property {{source: string}[]} evidence
 * @property {Grade | null} grade null for a hunch
 * @property {Derived | null} derived null for every class but derived
 * @property {string | null} [label] the declared or the hunch label
 * @property {string} [scope] the working inquiry that holds a hunch
 * @property {{why: unknown}} [undetermined]
 */
/**
 * A kind as the registry holds it: its owner, the members' word for it and its class (R2, R4).
 * @typedef {Object} KindEntry
 * @property {string} owner
 * @property {string} word
 * @property {string} class
 */
/**
 * A refusal: which kind of no, and why (R18).
 * @typedef {Object} Refusal
 * @property {string} refused
 * @property {string} why
 */

/** The four classes of kind, closed (R2). None is a measure of how connected a node is (R17). */
export const CLASSES = Object.freeze(['evidentiary', 'derived', 'declared', 'hunch']);
/**
 * The label a declared connection carries (R1).
 * @type {string}
 */
export const DECLARED_LABEL = localize('connection-grammar.shape.label_declared', 'declared, not evidenced');
/** The label a hunch connection carries (R1). */
export const HUNCH_LABEL = 'hunch';
/**
 * The last of a list of grades, weakest last; `BASIS_GRADES` always holds one, so the answer is a letter.
 * @param {readonly string[]} grades
 * @returns {string}
 */
function lowestOf(grades) {
  const lowest = grades[grades.length - 1];
  if (lowest === undefined) throw new TypeError('BASIS_GRADES holds no grade');
  return lowest;
}
/**
 * The lowest grade, which a declared assertion carries and a declared hop gives a chain (R1, R12).
 * @type {string}
 */
export const LOWEST_GRADE = lowestOf(BASIS_GRADES);

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** @type {string[]} */
const PRECISIONS = ['day', 'minute', 'second', 'edtf'];
/** @type {Readonly<{[precision: string]: RegExp}>} */
const FORMS = {
  day: /^\d{4}-\d{2}-\d{2}$/,
  minute: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/,
  second: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/,
  edtf: /^\S+$/,
};
const FIELDS = ['id', 'from', 'to', 'kind', 'owner', 'valid', 'evidence', 'grade', 'derived'];
/** @type {readonly ('kind' | 'from' | 'to' | 'as_of' | 'method')[]} */
const DERIVED_FIELDS = ['kind', 'from', 'to', 'as_of', 'method'];

/** Whether `x` is a letter of `BASIS_GRADES`. @param {unknown} x */
const isGrade = (x) => typeof x === 'string' && BASIS_GRADES.includes(x);

/**
 * Whether `v` is a record id of record-grammar's id grammar (R21), as `checkConnection` reads `from` and `to` (R1): an
 * id core of its prefix in that prefix's `ID_TABLE` form, a legacy form included (`idPattern`, record-grammar R47),
 * alone or followed by `-` and a slug of `-`-joined runs of `[a-z0-9]`. Anything else, a non-string included, is false.
 * Never throws.
 * @param {unknown} v
 * @returns {boolean}
 */
export function isRecordId(v) {
  if (typeof v !== 'string') return false;
  /** @type {RegExp | null} */
  let re;
  try { re = idPattern(v.split('-')[0]); } catch { return false; }
  if (!re) return false;
  if (re.test(v)) return true;
  for (let i = v.indexOf('-'); i !== -1; i = v.indexOf('-', i + 1)) {
    if (re.test(v.slice(0, i)) && SLUG.test(v.slice(i + 1))) return true;
  }
  return false;
}

/** @param {unknown} b @param {string} precision @returns {string | null} */
function boundError(b, precision) {
  if (b === null) return null;
  if (typeof b === 'string') return FORMS[precision]?.test(b) ? null : `is not a value of ${precision} precision`;
  const o = membersOf(b);
  if (o) {
    if ('value' in o) return 'gives both a value and an event';
    if (!textOf(o.event) || !textOf(o.edge)) return 'names an event bound without its event and edge';
    return null;
  }
  return 'is neither null, a value nor an event bound';
}

/** @param {unknown} valid @returns {string[]} */
function validErrors(valid) {
  const v = membersOf(valid);
  if (!v) return ['valid is not a validity {from, to, precision, zone}'];
  /** @type {string[]} */
  const out = [];
  const known = () => (typeof v.precision === 'string' && PRECISIONS.includes(v.precision) ? v.precision : null);
  if (!known()) out.push(`valid.precision is not one of ${PRECISIONS.join(', ')}`);
  if (!textOf(v.zone)) out.push('valid.zone is not a zone name');
  for (const end of ['from', 'to']) {
    if (!(end in v)) { out.push(`valid.${end} is absent (null means "not stated")`); continue; }
    const precision = known();
    if (!precision) continue;
    const e = boundError(v[end], precision);
    if (e) out.push(`valid.${end} ${e}`);
  }
  return out;
}

/**
 * The id of a derived connection: the SHA-256 of the canonical JSON of its five fields (R11, K1447).
 * Throws a TypeError naming the field when one is not a non-empty string.
 * @param {{kind: string, from: string, to: string, as_of: string, method: string}} f
 * @returns {string} 64 hex characters
 */
export function derivedId(f) {
  const m = membersOf(f);
  if (!m) throw new TypeError('derivedId takes {kind, from, to, as_of, method}');
  for (const k of DERIVED_FIELDS) {
    if (!textOf(m[k])) throw new TypeError(`derivedId: ${k} is not a non-empty string`);
  }
  return sha256HexSync(canonicalJson({ kind: f.kind, from: f.from, to: f.to, as_of: f.as_of, method: f.method }));
}

/**
 * The grade's members when it is `{assertion, ends: [from_grade, to_grade]}` in the letters of `BASIS_GRADES`, else null.
 * @param {unknown} grade
 */
function gradeOf(grade) {
  const g = membersOf(grade);
  if (!g || !isGrade(g.assertion)) return null;
  const ends = entriesOf(g.ends);
  return ends && ends.length === 2 && ends.every(isGrade) ? g : null;
}

/**
 * The errors of one connection against the shape (R1), each naming its field; `kindOf` is the registry's reader.
 * @param {unknown} c
 * @param {(kind: string) => (KindEntry | null)} kindOf
 * @returns {{field: string, why: string}[]}
 */
export function connectionErrors(c, kindOf) {
  const o = membersOf(c);
  if (!o) return [{ field: 'connection', why: word('connection-grammar.why.connection_object') }];
  /** @type {{field: string, why: string}[]} */
  const errors = [];
  /** @param {string} field @param {string} why */
  const err = (field, why) => { errors.push({ field, why }); };
  for (const f of FIELDS) if (!(f in o)) err(f, `${f} is absent; every field of the shape is present`);
  if ('id' in o && !textOf(o.id)) err('id', 'id is not a non-empty string');
  for (const end of ['from', 'to']) if (end in o && !isRecordId(o[end])) err(end, `${end} is not a record id of the id grammar`);
  const owner = textOf(o.owner);
  if ('owner' in o && !owner) err('owner', 'owner is not a non-empty string');
  if ('valid' in o) for (const why of validErrors(o.valid)) err('valid', why);
  const kind = textOf(o.kind);
  const entry = kind ? kindOf(kind) : null;
  if ('kind' in o) {
    if (!kind) err('kind', 'kind is not a non-empty string');
    else if (!entry) err('kind', `kind ${kind.slice(0, 60)} is registered to no owner`);
    else if (owner && entry.owner !== owner) err('kind', `kind ${kind} is registered to ${entry.owner}, not ${owner}`);
  }
  const cls = entry?.class;
  if ('evidence' in o) {
    const evidence = entriesOf(o.evidence);
    if (!evidence) err('evidence', 'evidence is not a list');
    else {
      if (evidence.some((e) => !textOf(membersOf(e)?.source))) err('evidence', 'an evidence entry does not name its cited source');
      if (cls === 'evidentiary' && evidence.length === 0) err('evidence', 'an evidentiary connection names at least one cited source');
    }
  }
  if ('grade' in o) {
    if (cls === 'hunch') {
      if (o.grade !== null) err('grade', 'a hunch carries no grade');
    } else {
      const g = gradeOf(o.grade);
      if (!g) {
        err('grade', localize('connection-grammar.shape.grade_shape', 'grade is not {shape} in the letters {letters}', { shape: '{assertion, ends: [from_grade, to_grade]}', letters: BASIS_GRADES.join(' ') }));
      } else if (cls === 'declared' && g.assertion !== LOWEST_GRADE) {
        err('grade', `a declared connection's assertion carries the lowest grade, ${LOWEST_GRADE}`);
      }
    }
  }
  if (cls === 'declared' && o.label !== DECLARED_LABEL) err('label', `a declared connection carries the label "${DECLARED_LABEL}"`);
  if (cls === 'hunch') {
    if (o.label !== HUNCH_LABEL) err('label', `a hunch connection carries the label "${HUNCH_LABEL}"`);
    if (!textOf(o.scope)) err('scope', 'a hunch connection names the working inquiry that holds it');
  }
  if (cls && cls !== 'declared' && cls !== 'hunch' && o.label !== undefined && o.label !== null) {
    err('label', `an ${cls} connection carries neither the declared nor the hunch label`);
  }
  if ('derived' in o) {
    if (cls === 'derived') {
      const d = membersOf(o.derived);
      const method = d && textOf(d.method);
      const inputs = d && method ? entriesOf(d.inputs) : null;
      const asOf = d && inputs ? textOf(d.as_of) : null;
      const from = isRecordId(o.from) ? textOf(o.from) : null;
      const to = isRecordId(o.to) ? textOf(o.to) : null;
      if (!method || !asOf) {
        err('derived', 'a derived connection carries derived: {method, inputs, as_of}');
      } else if (kind && from && to && o.id !== derivedId({ kind, from, to, as_of: asOf, method })) {
        err('id', 'a derived connection\'s id is derivedId of its kind, from, to, as_of and method');
      }
    } else if (o.derived !== null) {
      err('derived', 'only a derived connection carries derived; others carry null');
    }
  }
  return errors;
}
