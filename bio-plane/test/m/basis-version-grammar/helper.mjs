/* basis-version-grammar's tests: the small helper they share (a frontmatter object with one well-formed version, and the
   findings of the grammar over it). The module is pure, so no record, promotion or instance is built here; the arms that
   drive a promotion stay in `basis-versions`. */
import { basisVersionFindings } from "../../../src/basis-version-grammar/index.mjs";
/** @import { Finding, FrontMap, FrontValue } from '../../../src/record-grammar/frontmatter.mjs' */

/** The fields a test overrides on the helper's version; one given as undefined is left out, as a missing field is.
 *  @typedef {{[field: string]: FrontValue | undefined}} Overrides */
/** A block of rows, the fixture's `version`. @typedef {{versions: FrontMap[], grounds: FrontMap[], legs: FrontMap[]}} Block */

export const T = "2026-09-27T00:00:00Z";
export const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r";

/** A frontmatter object with one well-formed version, overridable per field.
 *  @param {{v?: Overrides, legs?: FrontMap[] | null, grounds?: FrontMap[] | null, more?: FrontValue[]}} [o]
 *  @returns {FrontMap} */
export function fm({ v = {}, legs = null, grounds = null, more = [] } = {}) {
  /** @type {FrontMap} */
  const base = {};
  /** @type {Overrides} */
  const fields = { name: "first", description: "the first account of it", relationship: "and", state: "suggested",
                   hidden: false, derived_from: null, ...v };
  for (const k of Object.keys(fields)) { const x = fields[k]; if (x !== undefined) base[k] = x; }
  /* the default rows name the version as `base.name` does; a name left out is a row naming none */
  const name = base.name;
  /** @type {FrontMap} */
  const ofVersion = name === undefined ? {} : { version: name };
  return {
    id: Q, object_type: "inquiry",
    basis_versions: [base, ...more],
    basis_version_grounds: grounds ?? [{ ...ofVersion, ground: "main", asserted_by: "member:alice", at: T }],
    basis_version_legs: legs ?? [{ ...ofVersion, target: DOC, role: "supports", ground: "main" }],
  };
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
  return {
    versions: [{ name, description: `the reading called ${name}`, relationship: "and", state: "suggested", hidden: false,
                 derived_from: null, author: "member:alice", at: T, ...extra }],
    grounds: targets.length ? [{ version: name, ground: "main", asserted_by: "member:alice", at: T }] : [],
    legs: targets.map((t) => ({ version: name, target: t, role: "supports", ground: "main" })),
  };
}

/** A block of rows (`version`'s shape) as an inquiry's frontmatter. @param {Block} b @returns {FrontMap} */
export const fmOf = (b) => ({ id: Q, object_type: "inquiry", basis_versions: b.versions, basis_version_grounds: b.grounds,
                              basis_version_legs: b.legs });
