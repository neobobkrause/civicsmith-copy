import { localize } from "../setup-words/index.mjs";
/** @import { Content, TranscriptionsAnswer, TranscriptionAttestAnswer, CropAnswer } from "./index.mjs" */
/* content's ops map (requirements: `build/requirements/content.md` R50; `build/extraction/legacy-store.md` §4.2 (6)).
 * Written at T19 from the legacy store's eight explicit arms (`store.mjs`' route table), each with today's behaviour, for
 * that store's one spread (K671); since that store was retired, `plane`'s store (`src/plane/store.mjs`) spreads it. The
 * parameters are read from the query, where the control plane stamps `viewer` and every authorship field (`mintedBy`,
 * `attestor`, `transcriber`), never from the body. Which credential reaches each op is `op-declarations`' and
 * `control-plane`'s, never this map's. */

/** The retired legacy store's one JSON reader for a query value, kept as it was: `null` for absent or unreadable,
 *  never a throw. */
const safeJson = (/** @type {string | null} */ s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };

/** R50: the op names this module's arms answer, the module's own declaration of them (`contentOps` holds one arm per
 *  name, and a test checks the two agree). */
export const CONTENT_OP_NAMES = Object.freeze(["content", "contentcrop", "contentmint", "textattest", "attesttext",
  "transcribe", "transcriptionattest", "transcription", "transcriptions"]);

/** The body members an arm reads. @typedef {"bundleId" | "extent" | "at" | "text" | "contentId" | "note" | "limit" | "after"} BodyKey */
/** A member of a body that is neither `null` nor `undefined`, read exactly as the language reads `body.k`: the value
 *  taken as an object first (a primitive as its wrapper), so a member it lacks answers `undefined` and one its
 *  prototype holds answers that, as a plain member read always did. */
/** @param {{}} body @param {BodyKey} k @returns {unknown} */
const member = (body, k) => {
  const o = Object.prototype.valueOf.call(body);
  switch (k) {
    case "bundleId": return "bundleId" in o ? o.bundleId : undefined;
    case "extent": return "extent" in o ? o.extent : undefined;
    case "at": return "at" in o ? o.at : undefined;
    case "text": return "text" in o ? o.text : undefined;
    case "contentId": return "contentId" in o ? o.contentId : undefined;
    case "note": return "note" in o ? o.note : undefined;
    case "limit": return "limit" in o ? o.limit : undefined;
    case "after": return "after" in o ? o.after : undefined;
  }
};

/**
 * R50: the module's route arms, keyed by op name, each a function of no arguments answering what its service answers.
 * @typedef {Object} ContentOps
 * @property {() => object} content
 * @property {() => Promise<CropAnswer>} contentcrop
 * @property {() => object} contentmint
 * @property {() => object} textattest
 * @property {() => object} attesttext
 * @property {() => object} transcribe
 * @property {() => TranscriptionAttestAnswer} transcriptionattest
 * @property {() => object} transcription
 * @property {() => TranscriptionsAnswer} transcriptions
 */
/** R50: the module's route arms, keyed by op name, each a function of no arguments answering what its service answers. */
/**
 * @param {Content} content this module's instance
 * @param {URL} url the request's URL, whose query carries the arguments and the control plane's stamps
 * @param {unknown} body the request's body
 * @returns {ContentOps}
 */
export function contentOps(content, url, body) {
  const q = (/** @type {string} */ k) => url.searchParams.get(k);
  return {
    /* REC-83 / IC-84 (4): THE FIXED-KEY CONTENT READ (R17–R19). `extras` hands the read EVERY parameter name that
       arrived, so a predicate or a page is refused by name rather than ignored. */
    content: () => content.contentRead({ id: q("id"), viewer: q("viewer"), extras: [...url.searchParams.keys()] }),
    /* D-419: the crop of a cited PDF image (R32). */
    contentcrop: () => content.cropOf({ contentId: q("id"), viewer: q("viewer") }),
    /* SK-7 (Bob's 5.7): MARKING A PASSAGE CITABLE (R15). `mintedBy` is the query's stamp and the body's is never read,
       so a machine credential cannot post a member's name into the field that says who did this. */
    contentmint: () => content.contentMint({ bundleId: member(body || {}, "bundleId"), extent: member(body || {}, "extent"),
                                             at: /** @type {string | null} */ (member(body || {}, "at") || null), mintedBy: q("mintedBy"), viewer: q("viewer") }),
    /* CPDF-10: the attestations over one capture and what a leg citing a given region may claim (R44). */
    textattest: () => content.attestationsFor(q("sha256"),
      q("page") == null ? null : { page: Number(q("page")), rect: safeJson(q("rect")) },
      q("viewer"), q("limit")),
    /* CPDF-10 / SK-7: the attestation itself (R43). The attestor is the query's stamp and the body's `member` is never
       read; an absent stamp reaches `checkAttestation` as an absent member and is refused there. */
    attesttext: () => content.attestText({ ...(body || {}), member: q("attestor"), viewer: q("viewer") }),
    /* REC-87 / IC-128: TRANSCRIBE (R23, R24). The typist is the query's stamp, never a body field. */
    transcribe: () => content.transcribe({
      bundleId: (body && member(body, "bundleId")) || null,
      extent: body && member(body, "extent") !== undefined ? member(body, "extent") : null,
      text: body ? member(body, "text") : null,
      at: (body && member(body, "at")) || null,
      transcriber: q("transcriber"),
      viewer: q("viewer"),
    }),
    /* A second member's attestation of a typing (R25): the content id from the body, else the query; the attestor the
       query's stamp. */
    transcriptionattest: () => content.transcriptionAttest({
      contentId: (body && member(body, "contentId")) || q("contentId"),
      at: (body && member(body, "at")) || null,
      note: body ? member(body, "note") : null,
      attestor: q("attestor"),
      viewer: q("viewer"),
    }),
    /* One typing, its text and its attestations (R26). */
    transcription: () => content.transcriptionRead({ id: q("id"), viewer: q("viewer") }),
    /* A document's typings, listed (R57): the fields from the body, else the query; the viewer the query's stamp. */
    transcriptions: () => content.transcriptionsOf({
      bundleId: (body && member(body, "bundleId")) || q("bundleId"),
      limit: body && member(body, "limit") != null ? member(body, "limit") : q("limit"),
      after: (body && member(body, "after")) || q("after"),
      viewer: q("viewer"),
    }),
  };
}

/* R56, R57 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** One op's declaration (op-declarations R80): its classes, whether it writes, its weight, its description and the fields its arm reads.
 *  @typedef {{readonly classes: string[], readonly mutating: boolean, readonly weight: string, readonly description: string,
 *             readonly fields: {readonly accepts: string[], readonly requires: string[]}}} DeclaredOp */
/** @type {Readonly<{transcribe: DeclaredOp, transcriptionattest: DeclaredOp, transcriptions: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  transcribe: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("content.declared.transcribe", "content-directed: a member types what a selected portion of a document says, keyed by (document, extent); mints a content row carrying the typing and writes no edge"),
    fields: { accepts: ["bundleId","extent","text","at"], requires: ["bundleId","extent","text"] } },
  transcriptionattest: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("content.declared.transcriptionattest", "content-directed: a second member attests another member's typing, keyed by content id, with the attestor's note saying what they compared, now required (content R25, C-52.10; DEC-88: `reasoned`); the typist's own attestation is refused"),
    fields: { accepts: ["contentId","at","note"], requires: ["contentId","note"] } },
  transcriptions: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("content.declared.transcriptions", "read: the typings a member has made of one document, keyed by document: each portion typed, who typed it, the digest of the text and the attestations of it, bounded and paged, the text itself left to the single typing's read; writes nothing"),
    fields: { accepts: ["bundleId","limit","after"], requires: ["bundleId"] } },
});
