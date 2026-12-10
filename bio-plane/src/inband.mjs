/* REC-148 / DEC-31's BOUND RULE — THE IN-BAND QUARTET, COMPUTED ONCE.
 *
 * `BIO_Publication_v0_1.md` §6A.3 point 1: any rendering that leaves the instance addressed to someone
 * carries its HASH, its DATE, its AUTHOR and BOTH THRESHOLD FLOORS in-band (H4's rule, extended by DEC-31
 * on 2026-08-03). The published case container has carried them since REC-44; the review copy did not
 * (measured by BOB #16, 2026-09-19), so no surface may yet offer to export one.
 *
 * ONE FUNCTION, AND THAT IS THE WHOLE POINT OF THIS FILE. The rule's words are "proved to be the same
 * quantity the published container renders". Two hashers — one over the manifest, one over the review
 * copy — can agree on every fixture and drift the day one of them canonicalises differently (a changed
 * indent, a sorted key), and the record would then carry two "hashes" that mean different things under
 * one name. So the container assembly (`assembleCaseContainer`) and the review copy (`op=reviewcopy`)
 * both call `inbandQuartet` (public-read R7); `worker.test.mjs`' R6 arm holds the container manifest's hash
 * to the quartet's, and the review copy's call is its own module's to prove.
 *
 * THE CANONICAL FORM IS THE WIRE FORM: `JSON.stringify(value, null, 1)`, UTF-8 — the bytes the container
 * manifest has always been hashed over, and the bytes `control-plane`'s `json()` serves an answer as. So a
 * reader holding the answer can re-hash it: parse it, remove `inband`, serialise it the same way.
 */

import { localize } from "./setup-words/index.mjs";

/**
 * The two strength floors a rendering carries in-band, each a grade or null (undetermined), with words saying whether
 * any was declared.
 * @typedef {Object} Floors
 * @property {string | null} capture
 * @property {string | null} connection
 * @property {boolean} declared
 * @property {string} detail
 */
/**
 * The in-band quartet (DEC-31): the hash of the subject's canonical bytes, its date, its author, both floors, and the
 * group's fields as handed in.
 * @template G
 * @typedef {Object} InbandQuartet
 * @property {"bio-inband/1"} format
 * @property {{algorithm: "sha256", sha256: string, over: string, bytes: number, canonical: string}} hash
 * @property {string | null} date
 * @property {string | null} author
 * @property {Floors} floors
 * @property {G | null} group
 */
/**
 * What the quartet is computed from.
 * @template G
 * @typedef {Object} InbandArgs
 * @property {unknown} subject the JSON value whose canonical bytes are hashed
 * @property {string} over names the subject in words, so a reader knows what to re-hash
 * @property {string | null} [date] absent is null
 * @property {string | null} [author] absent is null
 * @property {unknown} [bar] a bar in `#projectBar`'s shape; anything else is no floor
 * @property {G | null} [group] the group's per-group fields, answered unchanged; absent is null
 */

/** @type {"bio-inband/1"} */
export const INBAND_FORMAT = "bio-inband/1";

/* THE CANONICAL BYTES of a JSON value. */
/** @param {unknown} value @returns {Uint8Array} */
export function canonicalBytes(value) {
  return new TextEncoder().encode(JSON.stringify(value, null, 1));
}

/** @param {Uint8Array} bytes @returns {Promise<string>} */
async function sha256HexOf(bytes) {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/* THE TWO FLOORS, read off a bar in the shape `#projectBar` returns and the case document freezes
   (`required_strength`: declared, capture, connection). Undetermined is first-class: an absent bar is
   NOT a bar of zero, so an axis nobody declared reads null and `declared` says false in words. */
/** @param {unknown} bar a bar as its caller holds it; anything but an object is no bar @returns {Floors} */
export function floorsOf(bar) {
  /* A frozen case document writes an unset axis as the YAML word `null`; it is an absent floor either way. */
  /** @param {unknown} g @returns {string | null} */
  const grade = (g) => (typeof g === "string" && g.trim() && g.trim() !== "null" ? g.trim() : null);
  const capture = bar && typeof bar === "object" ? grade("capture" in bar ? bar.capture : undefined) : null;
  const connection = bar && typeof bar === "object" ? grade("connection" in bar ? bar.connection : undefined) : null;
  const declared = !!(bar && typeof bar === "object" && ("declared" in bar && (bar.declared === true || bar.declared === "true"))
                      && (capture || connection));
  return {
    capture, connection, declared,
    detail: declared
      ? localize("public-read.inband.the_floors_on_the_two", "the floors on the two strength axes this case is held to: its publishing project's required strength (DEC-72). They are independent, and neither is a default for the other.")
      : localize("public-read.inband.no_floor_is_declared_and", "NO FLOOR IS DECLARED, and that is not a floor of zero: the publishing project states no required strength, so nothing here claims to have cleared a standard."),
  };
}

/* THE QUARTET. `subject` is the JSON value whose canonical bytes are hashed; `over` names it in words, so
   a reader knows what to re-hash. Returns the bytes too, for the caller that must store or serve them.
   public-read R34 (T45; v0.2 rules 14, 21): `group` is the group's per-group fields (`groupFields()`) as the caller
   read them, answered unchanged as `group` (null with none given). They sit BESIDE `hash` and never inside what it
   covers, which is the subject's bytes only: two groups stamping the same bytes carry the same `hash.sha256`, so a
   joint text's body fingerprint is computed without them. The format stays `bio-inband/1`: the field is additive. */
/**
 * @template [G=null] the group's fields' kind; null where the caller hands no `group`
 * @param {InbandArgs<G>} args
 * @returns {Promise<{bytes: Uint8Array, quartet: InbandQuartet<G>}>}
 */
export async function inbandQuartet({ subject, over, date = null, author = null, bar = null, group = null }) {
  const bytes = canonicalBytes(subject);
  const sha256 = await sha256HexOf(bytes);
  return {
    bytes,
    quartet: {
      format: INBAND_FORMAT,
      hash: { algorithm: "sha256", sha256, over, bytes: bytes.length,
              canonical: "JSON.stringify(value, null, 1), UTF-8" },
      date: date ?? null,
      author: author ?? null,
      floors: floorsOf(bar),
      group: group ?? null,
    },
  };
}
