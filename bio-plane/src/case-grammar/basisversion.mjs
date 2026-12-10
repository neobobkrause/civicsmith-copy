/* case-grammar — the basis version a member finding's project stood on, as the case document states it (requirements:
 * `build/requirements/case-grammar.md` R34; T51 fix round 10, K5186; canon `INVESTIGATIVE-SESSION.md` 1126-1137, Bob's
 * rule applied per finding; DEC-34). `case-authoring` R87 writes two flat fields on each member's `case_roles:` row from
 * `basis-versions`' current version of that finding's project at prepare: `basis_version`, the version's name, and
 * `basis_version_identity`, the SHA-256 of its composition (`basis-version-grammar` R5), both null for a finding whose
 * project stated none. Frozen in the signed document; no case-level strength is recorded (DEC-44). An optional field of
 * the current format, as R22's `subject_entity` is: no new format version, and a document written before it reads as
 * undetermined (R6), never as none. Pure; nothing here throws. */

import { fmSafe } from "./blocks.mjs";
import { isList, isRow, objects } from "./kinds.mjs";

/**
 * R34: what the document states for one member: whether it is recorded, and the version's name and identity (both null
 * when the project stated none, or when undetermined).
 * @typedef {{recorded: boolean, name: string | null, identity: string | null}} MemberBasisVersion
 */

const IDENTITY_RE = /^[0-9a-f]{64}$/;
const NAME_MAX = 64;
/* Undetermined: never filled; a fresh answer each time, so no caller's change reaches another's. */
/** @returns {MemberBasisVersion} */
const undetermined = () => ({ recorded: false, name: null, identity: null });

/* A version's name as the document holds it: a non-empty string of at most 64 characters once folded to one line. */
/** @param {unknown} v @returns {string | null} */
const nameOf = (v) => {
  if (typeof v !== "string") return null;
  const s = fmSafe(v).trim();
  return s && s.length <= NAME_MAX ? s : null;
};
/** @param {unknown} v @returns {string | null} */
const identityOf = (v) => (typeof v === "string" && IDENTITY_RE.test(v) ? v : null);

/** R34: the two lines of a member's `case_roles:` row (indented as the row's other fields) stating the basis version
 *  its project stood on, from `{name, identity}`. Anything else, `null` for a project that stated none included, writes
 *  both null: a half pair, a name over 64 characters or an identity that is not 64 lowercase hex digits is never
 *  written, so nothing is filled. A name is folded to one line (`fmSafe`).
 *  @param {unknown} version `{name, identity}`, or null for a project that stated none
 *  @returns {string[]} */
export function memberBasisVersionLines(version) {
  /** @type {string | null} */
  let name = null;
  /** @type {string | null} */
  let identity = null;
  try {
    if (isRow(version)) {
      name = nameOf(version.name);
      identity = identityOf(version.identity);
    }
  } catch { /* an unreadable version states none: null, below */ }
  if (name === null || identity === null) name = identity = null;
  return [`    basis_version: ${name === null ? "null" : `"${name}"`}`, `    basis_version_identity: ${identity === null ? "null" : identity}`];
}

/** R34: what the document states for member `finding`, from its `case_roles:` row: `{recorded, name, identity}`.
 *  `recorded: true` with a name and identity when the project stood on a version; `recorded: true` with both null when
 *  the row states the project stated none; `recorded: false` (undetermined, never filled) when the row does not name the
 *  member, states neither field, or states a pair that is not a name with a 64-hex identity or two nulls.
 *  @param {unknown} fm a case document's parsed front matter
 *  @param {unknown} finding the member's id
 *  @returns {MemberBasisVersion} */
export function memberBasisVersionOf(fm, finding) {
  try {
    if (!isRow(fm) || typeof finding !== "string" || !finding || !isList(fm.case_roles)) return undetermined();
    const row = objects(fm.case_roles).find((r) => r.target != null && String(r.target) === finding);
    if (!row || !Object.hasOwn(row, "basis_version") || !Object.hasOwn(row, "basis_version_identity")) return undetermined();
    /** @param {unknown} v @returns {boolean} */
    const none = (v) => v === null || v === "null";
    if (none(row.basis_version) && none(row.basis_version_identity)) return { recorded: true, name: null, identity: null };
    const name = nameOf(row.basis_version);
    const identity = identityOf(row.basis_version_identity);
    return name !== null && identity !== null ? { recorded: true, name, identity } : undetermined();
  } catch { /* an unreadable document states none: undetermined, below */ }
  return undetermined();
}
