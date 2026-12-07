/* What a case's findings reach, and what of it this copy holds whole (requirements: `build/requirements/case-disclosures.md`,
 * R6–R12; DEC-112 (4)(5), DEC-119, DEC-96 item 4). Moved whole from `case-authoring` with its seam (N529, K1333).
 *
 * A CHAIN REACHES WHAT ITS LEGS TARGET (R8), followed through inquiry legs to `strength`'s depth bound (its R2), and it
 * STOPS at a leg on another group's finding (R12): that material is the source group's, in its own case file. The walk
 * reads only stated read contracts — inquiry R40's `inquiry_basis`, record-core R37's `bundles`, content R45's
 * `content`, provenance R48's `register` — through the `io` it is handed, so it holds no store of its own. A target the
 * publisher may not see is not followed and not listed (R17: sight at the act governs). */

import { PHOTO_WORDS } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { Row, SqlValue, InlineFile, BlobFile, JsonValue } from "../record-core/index.mjs" */
/** @import { PartsNamed } from "../provenance/index.mjs" */
/** @import { UnitsPage } from "../extraction/index.mjs" */
/** @import { PhotoMark } from "../case-carriage/index.mjs" */
/** @import { CaptureFacts, MaterialRow, AttestationRow, Stated } from "./document.mjs" */

/* ---- the kinds this file reads and answers ---- */

/** A column's value as a row read answers it: undefined for a column the row does not hold. @typedef {SqlValue | undefined} Cell */
/** R34: a register row of a bundle, as `provenance.registeredFor` answers it; `part_of` is read where a row states one.
 *  @typedef {{capture_sha: string, part_of?: unknown}} RegisteredPart */
/** R8, R12: the reads `chainsOf` walks, as the viewer sees the record: the read contracts' rows, a target's sight, and
 *  whether a target is another group's finding (`parseRef` answers something for one).
 *  @typedef {{rows(query: string, ...bindings: unknown[]): Row[], one(query: string, ...bindings: unknown[]): Row | null,
 *    normalizeType<T>(t: T): string | T, parseRef(target: string): unknown, visible(id: string): boolean,
 *    registeredFor?: (bundleId: Cell) => readonly RegisteredPart[]}} ChainWalk */
/** R6, R7, R34: the reads `materialHeld` makes of one material.
 *  @typedef {{one(query: string, ...bindings: unknown[]): Row | null, readFile(bundleId: Cell, path: Cell): InlineFile | BlobFile | null,
 *    partsNamed?: (bundleId: Cell, sha: Cell) => PartsNamed, unitsOf(captureSha: Cell): UnitsPage | null, sha256(text: string): string,
 *    extractedTextOf(units: unknown): string | null}} HeldIo */
/** R6, R8, R31: every read a chain and its materials make, as the viewer sees the record (`CaseDisclosures` builds it).
 *  @typedef {ChainWalk & HeldIo} ChainIo */
/** R8: a member a chain starts from, and its role. @typedef {{id: string, role: string | null | undefined}} ChainMember */
/** R8: whether a material is an observation (a member's authored words) or a document. @typedef {"observation" | "document"} MaterialKind */
/** R8: one material a leg reaches. @typedef {{ref: Cell, kind: MaterialKind, sha: Cell}} LegMaterial */
/** R8, R12: one material a chain reaches, the members reaching it and whether a load-bearing one does.
 *  @typedef {LegMaterial & {members: string[], rests_under: "supporting" | "load_bearing"}} Material */
/** R12, R13: a leg a member's chain reaches on another group's finding. @typedef {{member: string, leg_of: string, ord: number, ref: string}} ChainRef */
/** R8, R31: an inquiry a member's chain reaches. @typedef {{id: string, member: string}} ChainFinding */
/** R8, R12: `chainsOf`' answer. @typedef {{materials: Material[], refs: ChainRef[], findings: ChainFinding[]}} Chains */
/** R6, R7: what of one material this copy holds whole (`materialHeld`).
 *  @typedef {{bytes: boolean, text: boolean, text_sha: string | null, whole: boolean, missing: string[]}} HeldFacts */
/** R32: case-carriage's `obscured` object for a copy, as `obscuredRead` checks it: its copy, label and kind, and, for a
 *  photo, whether it is marked. @typedef {{readonly copy: string, readonly label: string, readonly kind: string, readonly marked?: boolean}} ObscuredRead */
/** R6, R29: a photo's state (`PHOTO_STATES`). @typedef {"marked" | "nothing_to_obscure" | "unchecked"} PhotoState */
/** R6, R29: a refused cover or copy. @typedef {{code: string, detail: string | null}} RefusedRead */
/** R6, R29: one document's marks, as `photoRead` answers them.
 *  @typedef {{photo: null, unread: true, why: string, state?: undefined, marks?: undefined, copy?: undefined, refused?: undefined,
 *       obscured?: undefined}
 *    | {photo: false, unread?: undefined, why?: undefined, state?: undefined, marks?: undefined, copy?: undefined,
 *       refused?: undefined, obscured?: undefined}
 *    | {photo: true, unread?: undefined, why?: undefined, state: PhotoState, marks: readonly PhotoMark[], copy: string | null,
 *       refused: RefusedRead | null, obscured?: ObscuredRead}} PhotoRead */
/** R6: one document's publication copy, as `documentRead` answers it.
 *  @typedef {{state: "undetermined", copy: null, refused: null, why: string, obscured?: undefined}
 *    | {state: "copy", copy: string, refused: null, obscured: ObscuredRead, why?: undefined}
 *    | {state: "refused", copy: null, refused: RefusedRead, obscured?: undefined, why?: undefined}
 *    | {state: string, copy: null, refused: null, obscured?: undefined, why?: undefined}} DocumentRead */
/** R7: a material as `materialRows` writes it: R6's judgment of it. @typedef {{ref: Cell, kind: string, sha: Cell,
 *  held: {text_sha: string | null}, included: boolean, rests_under: string,
 *  obscured?: {copy: string, label: string, marked?: unknown, kind?: string | null} | null}} RowMaterial */
/** R7, R10: the attesting member's row as R10 states it. @typedef {Readonly<{by: Stated, level: Stated, at: Stated, signature: Stated}>} MemberAttestation */
/** R7: what `materialRows` reads beside the materials.
 *  @typedef {{project: JsonValue, group: JsonValue, at: JsonValue, facts: (sha: Cell) => CaptureFacts | null,
 *    origin: (sha: Cell) => SqlValue, registered: (sha: Cell) => Row | null,
 *    member: (m: RowMaterial, f: CaptureFacts | null) => MemberAttestation[], title?: (m: RowMaterial) => string | null}} RowReads */
/** A value a caller hands in, read member by member (ARCH: unknown values a module reads from its own channel, case 4).
 *  @typedef {{readonly [member: string]: unknown}} Entry */

/** @param {unknown} v @returns {v is Entry} */
const isEntry = (v) => !!v && typeof v === "object";
/** A list as it is handed in, its entries read one by one. @typedef {readonly unknown[]} GivenList */
/** @param {unknown} v @returns {v is GivenList} */
const isList = (v) => Array.isArray(v);
/** A member of a value handed in, undefined where the value is no object (case 4).
 *  @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (v !== null && (typeof v === "object" || typeof v === "function")
  ? (/** @type {{readonly [k: string]: unknown}} an object's members, read by name */ (v))[k] : undefined);

/** The material one leg reaches: the passage's own capture when the leg names a content row, else every capture its
 *  document registers. Answers `[{ref, kind, sha}]`; `kind` is `observation` for a member's authored words (provenance
 *  R48's `authored`), else `document`.
 *  @param {Row} leg @param {ChainWalk} io @returns {LegMaterial[]} */
function materialsOfLeg(leg, io) {
  const cap = leg.content_id ? io.one(`SELECT capture_sha FROM content WHERE content_id=?`, leg.content_id) : null;
  const regs = cap && cap.capture_sha
    ? io.rows(`SELECT capture_sha, bundle_id, authored FROM register WHERE capture_sha=?`, cap.capture_sha)
    : io.rows(`SELECT capture_sha, bundle_id, authored FROM register WHERE bundle_id=? ORDER BY capture_sha`, leg.target_id);
  if (cap && cap.capture_sha && !regs.length) return [{ ref: leg.target_id, kind: "document", sha: cap.capture_sha }];
  /* R34: a capture held in parts is one material, its whole (provenance R73's marks); its parts' rows are files of it. */
  /** @type {Set<Cell>} */
  const parts = !cap && typeof io.registeredFor === "function"
    ? new Set(io.registeredFor(leg.target_id).filter((r) => r.part_of).map((r) => r.capture_sha)) : new Set();
  return regs.filter((r) => !parts.has(r.capture_sha)).map((r) => ({ ref: r.bundle_id, kind: Number(r.authored) === 1 ? "observation" : "document",
                            sha: r.capture_sha }));
}

/** R6, R7: what of one material this copy holds whole. Its captured bytes are held when record-core's file at the
 *  register's `(bundle_id, path)` exists, inline or by blob (`publishCase` is synchronous, `case-authoring` R18, and so is every service here, R23, so object storage is not
 *  asked). A document's extracted text is `case-grammar.extractedTextOf` over `extraction.unitsOf`'s units (its R17;
 *  K1315), held whole only when the index is `whole` and no unit was cut; `text_sha` is its SHA-256. An
 *  observation's text is its own bytes, so it has no separate text (`text_sha` null). (R34) A capture held in parts
 *  (provenance R72: its register row is marked `whole`, no file of the bundle) holds its bytes through its parts: each part
 *  `provenance.partsNamed` names is a file of the bundle. Answers `{bytes, text, text_sha,
 *  whole, missing}`, `missing` naming what is not held.
 *  @param {{kind: string, sha: Cell}} m @param {HeldIo} io
 *  @returns {HeldFacts} */
export function materialHeld(m, io) {
  const reg = io.one(`SELECT bundle_id, path, whole FROM register WHERE capture_sha=?`, m.sha);
  /** @param {Cell} b @param {Cell} p @returns {boolean} */
  const fileHeld = (b, p) => {
    const f = /** @type {{text?: unknown, blobSha?: unknown} | null} a live file, inline or by blob */ (io.readFile(b, p));
    return !!(f && (typeof f.text === "string" || f.blobSha));
  };
  let bytes = false;
  try {
    if (reg && Number(reg.whole) === 1 && typeof io.partsNamed === "function") {
      const named = io.partsNamed(reg.bundle_id, m.sha);
      bytes = !!(named && named.state === "named" && named.parts.length && named.parts.every((p) => fileHeld(reg.bundle_id, p.file)));
    } else bytes = reg ? fileHeld(reg.bundle_id, reg.path) : false;
  } catch { bytes = false; }
  if (m.kind === "observation")
    return { bytes, text: bytes, text_sha: null, whole: bytes, missing: bytes ? [] : ["text"] };
  /** @type {UnitsPage | null} */
  let units = null;
  try { units = io.unitsOf(m.sha); } catch { units = null; }
  const list = units && isList(units.units) ? units.units : [];
  const text = !!(units && units.state === "whole" && list.length && !list.some((u) => u.truncated));
  const textSha = text ? io.sha256(/** @type {string} a whole index with units has its text */ (io.extractedTextOf(list))) : null;
  const missing = [...(bytes ? [] : ["bytes"]), ...(text ? [] : ["extracted_text"])];
  return { bytes, text, text_sha: textSha, whole: bytes && text, missing };
}

/** R7 (K1134 Q6, BOB's decision 15): the `materials:` and `material_attestations:` rows (`case-grammar` R12) for the
 *  materials `chainsOf` reached, each with what `materialHeld` found, and `obscured` for a photo or a member document R6
 *  carries as its copy, else null (T37, N757; T39, N806): `{copy, label, marked, kind}` for a photo (T40; DEC-185 (1)),
 *  `{copy, label, kind}` for a member document, `kind` case-carriage's marker as R6 handed it (R32; T47, N953), so the
 *  signed edition records which kind of copy it carries; R6's `label_key` is the reader's surface's and is not written. Its
 *  fingerprints, origin and archived copy stay the original's. `facts(sha)` is R2's read of a capture (grade,
 *  co-attestation, signed accounts), `origin(sha)` its earliest captured address, `title(m)` the document's title as its
 *  capture holds it (T51 fix round 4, C47; K4438: `null` when it holds none, and an observation's row is `null` without
 *  asking), `registered(sha)` its register row,
 *  `member(m)` the attesting member's row or rows as R10 states them, `group` the producing group's slug. Rows, in the
 *  materials' order:
 *   - the attesting member's (`member`): the capturing member's signed accounts, or an observation's author, as their
 *     level allows (R10 decides what of them is stated);
 *   - its co-attestation (`co_attestation`), a timestamp and a co-archive, each where held (R2);
 *   - the project's (`project`): the register row holding it in the project's record, `recorded_in` its bundle;
 *   - the group's (`group`): one row whose signature is the literal `case`, the case document's own.
 *  Where the same `ref` is on two or more of `materials` (captures of one source), each of its attestations also states its
 *  capture's `sha` (G47; K4669), the join a reader makes; with one material to a `ref` none does.
 *  No new table and no new act holds the project's or the group's attestation.
 *  @param {readonly RowMaterial[]} materials @param {RowReads} reads
 *  @returns {{rows: MaterialRow[], attestations: AttestationRow[]}} */
export function materialRows(materials, { project, group, at, facts, origin, registered, member, title = () => null }) {
  /** @type {MaterialRow[]} */
  const rows = [];
  /** @type {AttestationRow[]} */
  const attestations = [];
  /* G47 (K4669, K4671, K4672): k captures of one source are k materials of one `ref`. Each of their attestations then
     states its capture's `sha`, so a reader joins it to its own material and not to all k; a `ref` that occurs once
     states none, and its document is byte for byte what it was. Counted over all the materials of this call: the body
     and the front matter share that one array, and no reader counts. */
  /** @type {Map<Cell, number>} */
  const perRef = new Map(/** @type {[Cell, number][]} none yet */ ([]));
  for (const m of materials) perRef.set(m.ref, (perRef.get(m.ref) || 0) + 1);
  /** @param {RowMaterial} m @returns {{sha?: Cell}} */
  const shared = (m) => (/** @type {number} every material's ref is counted above */ (perRef.get(m.ref)) > 1 ? { sha: m.sha } : {});
  for (const m of materials) {
    const f = m.kind === "document" ? facts(m.sha) : null;
    rows.push({ ref: m.ref, kind: m.kind, sha: m.sha, text_sha: m.held.text_sha, origin: origin(m.sha),
                archived_copy: f ? f.co_archive ?? null : null, included: m.included, rests_under: m.rests_under,
                title: m.kind === "document" ? title(m) : null,
                obscured: m.obscured ? { copy: m.obscured.copy, label: m.obscured.label,
                                         ...(typeof m.obscured.marked === "boolean" ? { marked: m.obscured.marked } : {}),
                                         kind: m.obscured.kind ?? null }
                  : null });
    attestations.push(...member(m, f).map((x) => ({ ref: m.ref, by_kind: "member", recorded_in: null, ...x, ...shared(m) })));
    if (f && f.timestamp_at)
      attestations.push({ ref: m.ref, by_kind: "co_attestation", by: "timestamp", level: null, at: f.timestamp_at,
                          signature: null, recorded_in: null, ...shared(m) });
    if (f && f.co_archive)
      attestations.push({ ref: m.ref, by_kind: "co_attestation", by: f.co_archive, level: null, at: null,
                          signature: null, recorded_in: null, ...shared(m) });
    const reg = registered(m.sha);
    if (reg)
      attestations.push({ ref: m.ref, by_kind: "project", by: project, level: null, at: reg.registered ?? null,
                          signature: null, recorded_in: reg.bundle_id, ...shared(m) });
    attestations.push({ ref: m.ref, by_kind: "group", by: group, level: null, at, signature: "case", recorded_in: null, ...shared(m) });
  }
  return { rows, attestations };
}

/** R8, R12: each member's chain, to `depth`. `members` are `[{id, role}]`. Answers `{materials, refs, findings}`:
 *  `materials` one entry per capture reached, in first-reached order, `{ref, kind, sha, members: [id], rests_under}`
 *  (`load_bearing` when any load-bearing member reaches it, R12 of `case-grammar`); `refs` one entry per (member, leg)
 *  on another group's finding, `{member, leg_of, ord, ref}`; `findings` every inquiry reached, members first, each
 *  `{id, member}` once per member. `io.parseRef(target)` is `inquiry-grammar`'s reading of a ref (null for a local id);
 *  `io.visible(id)` the publisher's sight. Never throws on a missing row: an unreadable target reaches nothing.
 *  @param {readonly ChainMember[]} members @param {ChainWalk} io @param {number} depth
 *  @returns {Chains} */
export function chainsOf(members, io, depth) {
  /** @type {Map<Cell, Material>} */
  const materials = new Map(/** @type {[Cell, Material][]} none yet */ ([]));
  /** @type {ChainRef[]} */
  const refs = [];
  /** @type {ChainFinding[]} */
  const findings = [];
  for (const m of members) {
    const seen = new Set([m.id]);
    let frontier = [m.id];
    findings.push({ id: m.id, member: m.id });
    for (let d = 0; d < depth && frontier.length; d++) {
      /** @type {string[]} */
      const next = [];
      for (const inq of frontier) {
        for (const leg of io.rows(`SELECT ord, target_id, content_id, grade_source FROM inquiry_basis WHERE bundle_id=?
                                     ORDER BY ord`, inq)) {
          const t = typeof leg.target_id === "string" ? leg.target_id : "";
          if (!t) continue;
          if (io.parseRef(t)) { refs.push({ member: m.id, leg_of: inq, ord: Number(leg.ord), ref: t }); continue; }
          if (!io.visible(t)) continue;
          const b = io.one(`SELECT object_type FROM bundles WHERE bundle_id=?`, t);
          const type = b ? io.normalizeType(b.object_type) : null;
          if (type === "inquiry") {
            if (!seen.has(t)) { seen.add(t); next.push(t); findings.push({ id: t, member: m.id }); }
            continue;
          }
          if (type !== "information") continue;
          for (const x of materialsOfLeg(leg, io)) {
            /** @type {Material} */
            const held = materials.get(x.sha) || { ...x, members: [], rests_under: "supporting" };
            if (!held.members.includes(m.id)) held.members.push(m.id);
            if (m.role === "load_bearing") held.rests_under = "load_bearing";
            materials.set(x.sha, held);
          }
        }
      }
      frontier = next;
    }
  }
  return { materials: [...materials.values()], refs, findings };
}

/** R6, R29 (T37; N757; DEC-180 (3), (4); K2206): the states `case-carriage.photoMarks` (its R10) answers a photo.
 *  @type {readonly string[]} */
export const PHOTO_STATES = Object.freeze(["marked", "nothing_to_obscure", "unchecked"]);
/** R29 (T38; DEC-183; K2220): the Photos step's words for a photo whose cover `image-cover` refused, marked or not (R6's
 *  `PHOTO_NOT_COVERABLE`), and for a photo no standing mark has checked (R6's `PHOTO_UNCHECKED`): `words.json`'s
 *  `photo.refused.format` and `photo.refused.unchecked`, read by key (R22), `{photo}` the photo named. */
export const PHOTO_NOT_COVERABLE_WORDS = PHOTO_WORDS["photo.refused.format"];
export const PHOTO_UNCHECKED_WORDS = PHOTO_WORDS["photo.refused.unchecked"];
const HEX64 = /^[0-9a-f]{64}$/i;

/** R6, R29: one document's marks, as `read()` (`case-carriage.photoMarks({captureSha, viewer})`, its R10) answers them.
 *  Answers `{photo: false}` for a capture that is not an image; `{photo: true, state, marks, copy, refused}` for a
 *  photo, `copy` its current copy's SHA-256 or null and `refused` `{code, detail}` or null; and `{photo: null, unread:
 *  true, why}` when the marks cannot be read: a read that throws or refuses (`NO_SUCH_PHOTO` included), or an answer
 *  R10 does not state: a mark with no `areas` list, a state that is not the one the standing marks give, or a checked
 *  photo (`marked` or `nothing_to_obscure`) with neither a copy nor a refused cover. Unread fails closed: R6 refuses
 *  it, and never carries it whole.
 *  A WITHDRAWN MARK COUNTS AS WITHDRAWN (T38; `case-carriage` R14): only the marks whose `withdrawn` is null or absent
 *  stand, and the state must be theirs (`marked` when one has an area, `nothing_to_obscure` when some stand and none
 *  has, `unchecked` when none stands); `marks` are answered as read, the withdrawn ones with their withdrawals. An
 *  unchecked photo has no copy (`case-carriage` R11), so none is answered. A refused cover governs over a copy an
 *  earlier mark left, since that copy does not cover the later mark's areas (`case-carriage` R11). Never throws.
 *  @param {() => unknown} read the read, as `case-carriage.photoMarks` answers it
 *  @returns {PhotoRead} */
export function photoRead(read) {
  /** @param {string} why @returns {PhotoRead} */
  const unread = (why) => ({ photo: null, unread: true, why });
  /** @type {unknown} */
  let a = null;
  try { a = read(); } catch { return unread(word("case-disclosures.marks_read")); }
  if (!isEntry(a) || a.ok !== true)
    return unread(a && typeof memberOf(a, "reason") === "string" ? word("case-disclosures.marks_read_answered", { reason: String(memberOf(a, "reason")) }) : word("case-disclosures.marks_read"));
  if (a.photo === false) return { photo: false };
  if (a.photo !== true || !(typeof a.state === "string" && PHOTO_STATES.includes(a.state)) || !isList(a.marks)
      || a.marks.some((m) => !m || typeof m !== "object" || !isList(memberOf(m, "areas"))))
    return unread(word("case-disclosures.marks_read_answered_shape"));
  const marks = /** @type {readonly PhotoMark[]} each an object with its areas (checked above), as case-carriage R10 answers it */ (a.marks);
  const standing = marks.filter((m) => m.withdrawn == null);
  const state = !standing.length ? "unchecked" : standing.some((m) => m.areas.length) ? "marked" : "nothing_to_obscure";
  if (state !== a.state) return unread(word("case-disclosures.marks_read_answered_standing", { state: String(a.state), state_2: String(state) }));
  const sha256 = memberOf(a.copy, "sha256"), code = memberOf(a.refused, "code");
  const copy = a.copy && typeof a.copy === "object" && typeof sha256 === "string" && HEX64.test(sha256)
    ? sha256.toLowerCase() : null;
  const refused = a.refused && typeof a.refused === "object" && typeof code === "string"
    ? { code, detail: /** @type {string | null} case-carriage's words (its CopyRefused) */ (memberOf(a.refused, "detail") ?? null) } : null;
  if ((a.copy != null && !copy) || (a.refused != null && !refused))
    return unread(word("case-disclosures.marks_read_answered_shape"));
  if (state !== "unchecked" && !copy && !refused)
    return unread(word("case-disclosures.photo_checked_holds", { state: String(state) }));
  const carried = state !== "unchecked" && !refused ? copy : null;
  /* R32 (T47; N953; `case-carriage` R22): a photo carried as its copy is answered with case-carriage's own `obscured`
     object, handed on whole, `kind` included; one that names another copy, another kind, or a `marked` its standing
     marks do not give is an answer R10 does not state */
  const obscured = carried ? obscuredRead(a.obscured, carried, "photo") : null;
  if (carried && (!obscured || obscured.marked !== (state === "marked")))
    return unread(localize("case-disclosures.materials.marks_read_answered_copy", "the marks read answered a copy with no obscured object R22 states for it"));
  return { photo: true, state, marks, copy: carried, refused, ...(obscured ? { obscured } : {}) };
}

/** R32 (T47; N953, K3038; `case-carriage` R22, `case-grammar` R31): case-carriage's `obscured` object for a copy, handed on
 *  unchanged, or null when it is not the one R22 answers for that copy: an object whose `copy` is the copy the answer
 *  names (a SHA-256), whose `label` is words, whose `kind` is the read's own (`photo` from `photoMarks`, `document` from
 *  `documentCopy`), and, for a photo, whose `marked` is a boolean. Nothing here derives `kind`, from a label's words or
 *  otherwise.
 *  @param {unknown} o the object as the read answered it @param {string} copy @param {string} kind
 *  @returns {ObscuredRead | null} */
export function obscuredRead(o, copy, kind) {
  if (!isEntry(o) || isList(o)) return null;
  if (typeof o.copy !== "string" || !HEX64.test(o.copy) || o.copy.toLowerCase() !== copy) return null;
  if (typeof o.label !== "string" || !o.label || o.kind !== kind) return null;
  if (kind === "photo" && typeof o.marked !== "boolean") return null;
  return /** @type {ObscuredRead} its copy, label and kind checked above, and a photo's marked */ (o);
}

/** R6 (T39; N806; K2315, K2333): the states `case-carriage.documentCopy` (its R16) answers a document capture.
 *  @type {readonly string[]} */
export const DOCUMENT_STATES = Object.freeze(["public", "clean", "copy", "refused", "pending", "undetermined", "photo"]);

/** R6 (T39; N806): one document's publication copy, as `read()` (`case-carriage.documentCopy(captureSha)`, its R16)
 *  answers it, for a document `photoRead` found no photo. Answers `{state, copy, refused}`: `copy` the cleaned copy's
 *  SHA-256 (lower case) for `copy`, `refused` `{code, detail}` for `refused`, each else null; and `{state:
 *  "undetermined", copy: null, refused: null, why}` when the state cannot be read: a read that throws or refuses, an
 *  answer R16 does not state (an unknown state, `copy` with no SHA-256, `refused` with no code), R16's own
 *  `undetermined`, and `photo` for a document whose marks say it is none (the two reads disagree). Undetermined fails
 *  closed: R6 refuses it, and never carries it whole. Never throws.
 *  @param {() => unknown} read the read, as `case-carriage.documentCopy` answers it
 *  @returns {DocumentRead} */
export function documentRead(read) {
  /** @param {string} why @returns {DocumentRead} */
  const unread = (why) => ({ state: "undetermined", copy: null, refused: null, why });
  /** @type {unknown} */
  let a = null;
  try { a = read(); } catch { return unread(word("case-disclosures.copy_state_read")); }
  if (!isEntry(a) || a.ok === false)
    return unread(a && typeof memberOf(a, "reason") === "string" ? word("case-disclosures.copy_state_read_answered", { reason: String(memberOf(a, "reason")) }) : word("case-disclosures.copy_state_read"));
  if (!(typeof a.state === "string" && DOCUMENT_STATES.includes(a.state))) return unread(word("case-disclosures.copy_state_read_answered_shape"));
  if (a.state === "undetermined") return unread(word("case-disclosures.case_carriage_read"));
  if (a.state === "photo") return unread(word("case-disclosures.copy_state_read_answered_photo"));
  if (a.state === "copy") {
    if (typeof a.copy !== "string" || !HEX64.test(a.copy)) return unread(localize("case-disclosures.materials.copy_state_read_answered_copy", "the copy's state read answered copy with no SHA-256"));
    /* R32 (T47): its `obscured` object, `kind` "document", handed on whole */
    const obscured = obscuredRead(a.obscured, a.copy.toLowerCase(), "document");
    return obscured ? { state: "copy", copy: a.copy.toLowerCase(), refused: null, obscured }
      : unread(localize("case-disclosures.materials.copy_state_read_answered_copy_obscured", "the copy's state read answered copy with no obscured object R22 states for it"));
  }
  const code = memberOf(a.refused, "code");
  if (a.state === "refused")
    return a.refused && typeof a.refused === "object" && typeof code === "string" && code
      ? { state: "refused", copy: null, refused: { code, detail: /** @type {string | null} case-carriage's words (its CopyRefused) */ (memberOf(a.refused, "detail") ?? null) } }
      : unread(word("case-disclosures.copy_state_read_answered_refused"));
  return { state: a.state, copy: null, refused: null };
}
