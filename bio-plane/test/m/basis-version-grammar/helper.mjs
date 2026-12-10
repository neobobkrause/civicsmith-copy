/* basis-version-grammar's tests: the small helper they share (a frontmatter object with one well-formed version, and the
   findings of the grammar over it). The module is pure, so no record, promotion or instance is built here; the arms that
   drive a promotion stay in `basis-versions`. */
import { basisVersionFindings } from "../../../src/basis-version-grammar/index.mjs";
/** @import { Finding, FrontList, FrontMap, FrontValue } from '../../../src/record-grammar/frontmatter.mjs' */

/** The fields a test overrides on the helper's version; one given as undefined is left out, as a missing field is.
 *  @typedef {{[field: string]: FrontValue | undefined}} Overrides */
/** A block of rows, the fixture's `version`. @typedef {{versions: FrontList, grounds: FrontList, legs: FrontList}} Block */

export const T = "2026-09-27T00:00:00Z";
export const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r";

/** A frontmatter object with one well-formed version, overridable per field.
 *  @param {{v?: Overrides, legs?: FrontList | null, grounds?: FrontList | null | undefined, more?: FrontList}} [o]
 *  @returns {FrontMap} */
export function fm({ v = {}, legs = null, grounds = null, more = [] } = {}) {
  /** @type {FrontMap} */
  const base = { name: "first", description: "the first account of it", relationship: "and", state: "suggested",
                 hidden: false, derived_from: null };
  /* each override in turn; one given as undefined leaves the field out */
  for (const k of Object.keys(v)) { const x = v[k]; if (x === undefined) delete base[k]; else base[k] = x; }
  /* the default rows name the version as `base.name` does; a name left out is a row naming none */
  /** @type {FrontMap} */
  const ground = { ground: "main", asserted_by: "member:alice", at: T };
  /** @type {FrontMap} */
  const leg = { target: DOC, role: "supports", ground: "main" };
  const name = base.name;
  if (name !== undefined) { ground.version = name; leg.version = name; }
  /** @type {FrontList} */
  const versions = [base, ...more];
  /** @type {FrontList} */
  const defaultGrounds = [ground];
  /** @type {FrontList} */
  const defaultLegs = [leg];
  return {
    id: Q, object_type: "inquiry",
    basis_versions: versions,
    basis_version_grounds: grounds ?? defaultGrounds,
    basis_version_legs: legs ?? defaultLegs,
  };
}

/** The fields of each map in turn, a later one's over an earlier one's, as `{ ...a, ...b }` reads them.
 *  @param {...FrontMap} maps @returns {FrontMap} */
export function withFields(...maps) {
  /** @type {FrontMap} */
  const out = {};
  for (const m of maps) for (const k of Object.keys(m)) { const x = m[k]; if (x !== undefined) out[k] = x; }
  return out;
}

/** The findings the grammar pushes for `x`, and the errors' codes.
 *  @param {FrontValue | undefined} x @returns {Finding[]} */
export const findingsOf = (x) => {
  /** @type {Finding[]} */
  const f = [];
  basisVersionFindings(x, f);
  return f;
};
/** @param {FrontValue | undefined} x @returns {(string | undefined)[]} */
export const codes = (x) => findingsOf(x).filter((y) => y.severity === "error").map((y) => y.code);

/** A well-formed one-part version block over `targets`, named `name`, as frontmatter rows (the fixture's `version`).
 *  @param {string} name @param {readonly FrontValue[]} targets @param {FrontMap} [extra] @returns {Block} */
export function version(name, targets, extra = {}) {
  /** @type {FrontMap} */
  const row = { name, description: `the reading called ${name}`, relationship: "and", state: "suggested", hidden: false,
                derived_from: null, author: "member:alice", at: T };
  for (const k of Object.keys(extra)) { const x = extra[k]; if (x !== undefined) row[k] = x; }
  /** @type {FrontList} */
  const grounds = [];
  if (targets.length) {
    /** @type {FrontMap} */
    const g = { version: name, ground: "main", asserted_by: "member:alice", at: T };
    grounds.push(g);
  }
  /** @type {FrontList} */
  const legs = [];
  for (const t of targets) {
    /** @type {FrontMap} */
    const l = { version: name, target: t, role: "supports", ground: "main" };
    legs.push(l);
  }
  /** @type {FrontList} */
  const versions = [row];
  return { versions, grounds, legs };
}

/** A block of rows (`version`'s shape) as an inquiry's frontmatter. @param {Block} b @returns {FrontMap} */
export const fmOf = (b) => ({ id: Q, object_type: "inquiry", basis_versions: b.versions, basis_version_grounds: b.grounds,
                              basis_version_legs: b.legs });
