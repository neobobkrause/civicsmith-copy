/* R8 (was ai-runs R8; K82 (4), K86): `checkSkillVersion` and `parseSkillVersion`, held here — run-rules is earlier in
 * the order than `skills`, whose `skillpack.mjs` wrote them first and re-exports this module's copy (K78 (3)'s pattern).
 * The refusal is C-22.7, built from its row in this module's own table (`./checks.mjs`, R11, N289), beside this one
 * minting site. Copied from `ai-runs/skill-version.mjs` at the ai-runs split (K617, K624 (1)). */
import { AI_RUN_OWN_CHECKS } from "./checks.mjs";
import { localize } from "../setup-words/index.mjs";

/** C-22.7's refusal, the one this module mints.
 *  @typedef {Object} SkillVersionRefusal
 *  @property {false} ok
 *  @property {"AI_RUN_SKILL_VERSION_UNNAMED"} code
 *  @property {string} check
 *  @property {string} translation
 *  @property {string} detail
 */
/** The pack, edition and digest a recorded version names.
 *  @typedef {Object} SkillVersion
 *  @property {string} pack
 *  @property {string} edition
 *  @property {string | null} digest absent after the edition is null
 */

/** @param {string} detail @returns {SkillVersionRefusal} */
function refusal(detail) {
  const row = AI_RUN_OWN_CHECKS.AI_RUN_SKILL_VERSION_UNNAMED;
  return { ok: false, code: "AI_RUN_SKILL_VERSION_UNNAMED", check: row.check, translation: row.translation, detail };
}


/** C-22.7 — A RUN MAY NOT OPEN WITHOUT NAMING THE SKILL VERSION IT RUNS UNDER.
 *
 *  §11 lists the skill version among THE CONDITIONS THE RUN WAS FORMED UNDER,
 *  beside the bias manifest and the standard pair, for Bob's stated reason:
 *  *"everything can change at the drop of a hat"*, so a version is only
 *  interpretable against them. SK-1's row makes the recording a REQUIREMENT
 *  rather than an analogy — and a condition that may be omitted is not recorded,
 *  it is recorded by the runs that felt like it.
 *
 *  SO IT IS REFUSED AT THE OPEN, where the principals already are: `aiRunOpen`
 *  refuses a run that cannot say which plane credential acts and which level of
 *  the Claude cascade pays, and this is the third condition of the same kind.
 *  Refusing later would mean a run had already searched under instructions
 *  nobody can name.
 *
 *  TWO WAYS TO FAIL AND ONE CODE, because they are one fact — the run object
 *  cannot say what it ran under. Absent is the ordinary case. **Present but
 *  naming no pack is the worse one**: `3` reads as an answer, and the moment a
 *  second pack exists nobody can tell which `3` it was. That is the blank-
 *  principal shape PL-4 measured one field over (a run that names nobody while
 *  looking like it names somebody), applied to a condition rather than an
 *  identity.
 *
 *  DELIBERATELY NOT CHECKED HERE: whether the version is one this instance
 *  CURRENTLY renders. A rerun under vN+1 must be able to record vN+1 while the
 *  record still holds runs under vN, and pinning the open to the current pack
 *  would make the two indistinguishable by making the older one impossible —
 *  which is the property SK-1 is judged on, removed by its own guard. Any pack's
 *  well-formed version is accepted, including a pack this repository never
 *  wrote.
 *  @param {unknown} version
 *  @returns {SkillVersionRefusal | null} */
export function checkSkillVersion(version) {
  const v = typeof version === "string" ? version.trim() : "";
  if (/^[^\s@]+@[^\s@]+$/.test(v)) return null;
  /* ONE site mints the code (DEC-49: one code, one condition); the two ways to fail differ only in the detail. */
  return refusal(!v
    ? "this run named no skill version. §11 records the conditions a run was formed under — the "
      + "manifest in force, the standard pair, and the skill version it ran under — because a "
      + "version is only interpretable against them"
    : localize("run-rules.skill-version.names_no_pack", "'{value}' names no pack. A skill version is {form}, and a bare edition cannot be read once a second pack exists — it looks like an answer and identifies nothing", {
      value: v.slice(0, 60),
      form: "<pack>@<edition>",
    }));
}

/** The pack id and edition a recorded version names, or null if it names none.
 *  Exported so a reader RESOLVES a version it received rather than parsing one
 *  it computed — DEC-8's direction, one field over.
 *  @param {unknown} version
 *  @returns {SkillVersion | null} */
export function parseSkillVersion(version) {
  const v = typeof version === "string" ? version.trim() : "";
  if (checkSkillVersion(v)) return null;
  const at = v.indexOf("@");
  const rest = v.slice(at + 1);
  const plus = rest.indexOf("+");
  return { pack: v.slice(0, at),
           edition: plus < 0 ? rest : rest.slice(0, plus),
           digest: plus < 0 ? null : rest.slice(plus + 1) };
}
