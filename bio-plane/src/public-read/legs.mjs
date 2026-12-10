/* public-read — the document and the place a published finding's evidence entry cites (requirements:
 * `build/requirements/public-read.md` R41 (1), amending R39; `case-grammar` R12, R17). The finding's published bytes
 * list its legs (`basis:`); the signed case document states, for each member, a `grading_facts:` row per leg, the
 * `passages:` it relies on and the `materials:` it reaches. A leg that rests on a captured document is named by what the
 * case states of that document and placed at the passage the case states it relies on, so two entries of one case are
 * told apart. Nothing of the document's bytes is read or handed over (B318 4): the name is the material row's `title` (R41, C47), else its `origin`
 * as signed (its `ref` when the origin is not stated), the place the passage's `extent` exactly as signed (an object, or the canonical text of one, R43), for the
 * reader's surface to word. Pure; never throws. */

import { gradingFactsOf, passagesOf, materialsOf } from "../case-grammar/index.mjs";

/**
 * What a signed case document states of the document one leg rests on: the material's name and the passage's extent.
 * @typedef {Object} LegDocument
 * @property {string | null} name the material row's title, else its origin, else its ref; null when none is stated
 * @property {object | null} place the passage's extent as signed; null when the leg cites the whole document
 */
/**
 * One member's legs, read in the order its published bytes list them.
 * @typedef {Object} FindingLegs
 * @property {(leg: unknown) => LegDocument | null} of
 */
/**
 * The reader of one signed case document's account of its legs.
 * @typedef {Object} LegReader
 * @property {(id: string) => FindingLegs} forFinding
 */

const HEX64 = /^[0-9a-f]{64}$/;
/** @param {unknown} v @returns {string | null} */
const text = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** The value whose members `v.<name>` reads: `v` itself when it is an object or a function, null for any other value
 *  (none of whose members, the built-in prototypes', this module reads); for null or undefined a TypeError, as reading
 *  a member of either is. @param {unknown} v @returns {object | null} */
const membersOf = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  return typeof v === "object" || typeof v === "function" ? v : null;
};
/* a capture a grading fact lists: its SHA-256, whether the row lists it bare or as an object that carries it */
/** @param {unknown} c @returns {string | null} */
const shaOf = (c) => {
  const v = typeof c === "string" ? c : c && typeof c === "object"
    ? ("sha" in c ? c.sha : undefined) ?? ("sha256" in c ? c.sha256 : undefined) ?? ("capture" in c ? c.capture : undefined)
      ?? ("capture_sha" in c ? c.capture_sha : undefined)
    : null;
  return typeof v === "string" && HEX64.test(v.toLowerCase()) ? v.toLowerCase() : null;
};

/* R43: a signed extent is read as the object it is, or as the canonical JSON text case-grammar R17 signs; text that does
   not parse to an object gives null, never a throw */
/** @param {unknown} v @returns {object | null} */
const extentOf = (v) => {
  /** @type {unknown} */
  let x = v;
  if (typeof x === "string") { try { x = JSON.parse(x); } catch { return null; } }
  return x && typeof x === "object" && !Array.isArray(x) ? x : null;
};

/** R41 (1): the reader of one signed case document's account of its legs, or null when the document states none
 *  (a format before `/6`, or no grading facts block). `forFinding(id)` answers `{ of(leg) }` for one member: `of(leg)`
 *  takes the finding's published legs in the order its bytes list them and answers each leg's `document`,
 *  `{name, place}` for a leg the case states rests on a captured document (`name` null when the case states no
 *  material for it, `place` null when it cites the whole document), else null. A leg is paired with the signed row of
 *  its target in order (the k-th leg on a target with the k-th row on it), and a row with the first passage of the
 *  finding not yet used that is at one of the row's captures (the leg's `content_id` first, when it names one).
 *  @param {unknown} fm a signed case document's front matter
 *  @returns {LegReader | null} */
export function legReaderOf(fm) {
  const grading = gradingFactsOf(fm);
  if (!grading) return null;
  const passages = passagesOf(fm) || {};
  const read = materialsOf(fm);
  const mats = read ? read.materials : undefined;
  const materials = Array.isArray(mats) ? mats.filter((m) => m && typeof m === "object") : [];
  return {
    forFinding(id) {
      const rows = Array.isArray(grading[id]) ? grading[id] : [];
      const mine = Array.isArray(passages[id]) ? passages[id] : [];
      /** @type {Set<number>} */
      const usedRows = new Set();
      /** @type {Set<number>} */
      const usedPassages = new Set();
      return {
        of(leg) {
          /** the leg's target as `leg && leg.target` reads it */
          const targetOf = () => { const lm = leg ? membersOf(leg) : null; return leg ? (lm && "target" in lm ? lm.target : undefined) : leg; };
          const at = rows.findIndex((r, i) => !usedRows.has(i) && r && r.target === targetOf());
          if (at < 0) return null;
          usedRows.add(at);
          const row = rows[at];
          /* found above, so a row stands here; as reading a member of nothing, a TypeError where none does */
          if (row === undefined) throw new TypeError("Cannot read properties of undefined (reading 'kind')");
          if (row.kind !== "document") return null;
          const shas = new Set((Array.isArray(row.captures) ? row.captures : []).map(shaOf).filter(Boolean));
          /** @param {unknown} p @param {number} i */
          const fits = (p, i) => {
            if (usedPassages.has(i) || !p) return !usedPassages.has(i) && p;
            const pm = membersOf(p);
            return shas.has(String((pm && "capture_sha" in pm ? pm.capture_sha : undefined) ?? "").toLowerCase());
          };
          const lm = membersOf(leg);
          const contentId = lm && "content_id" in lm ? lm.content_id : undefined;
          const named = typeof contentId === "string" ? mine.findIndex((p, i) => fits(p, i) && p.content_id === contentId) : -1;
          const found = named >= 0 ? named : mine.findIndex(fits);
          if (found >= 0) usedPassages.add(found);
          const passage = found >= 0 ? mine[found] : null;
          const extent = extentOf(passage && passage.extent);
          const material = materials.find((m) => shas.has(String(m.sha ?? "").toLowerCase()));
          return { name: material ? text(material.title) ?? text(material.origin) ?? text(material.ref) : null, place: extent };
        },
      };
    },
  };
}
