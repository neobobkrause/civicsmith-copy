import { localize } from "../setup-words/index.mjs";
/** @import { Content, ContentReadRefusal, ContentReadAnswer, CropRefused, CropServed, ContentMintRefusal, ContentMinted,
 *            AttestationsRead, NoSha, NoReading, TranscribeRefusal, TextAttested, Transcribed, TranscriptionAttested,
 *            TranscriptionReadAnswer, TranscriptionsRefusal, TranscriptionsPage } from "./index.mjs" */
/** @import { GrammarRefusal } from "./extent.mjs" */
/** @import { Refusal as ChainRefusal } from "../textchain.mjs" */
/* content's ops map (requirements: `build/requirements/content.md` R50; `build/extraction/legacy-store.md` §4.2 (6)).
 * Written at T19 from the legacy store's eight explicit arms (`store.mjs`' route table), each with today's behaviour, for
 * that store's one spread (K671); since that store was retired, `plane`'s store (`src/plane/store.mjs`) spreads it. The
 * parameters are read from the query, where the control plane stamps `viewer` and every authorship field (`mintedBy`,
 * `attestor`, `transcriber`), never from the body. Which credential reaches each op is `op-declarations`' and
 * `control-plane`'s, never this map's. */

/**
 * R50: a request's decoded body as the arms read it, member by member (each member as the caller sent it; the act it
 * reaches judges it). The authorship fields are never read from it.
 * @typedef {{readonly bundleId?: unknown, readonly extent?: unknown, readonly at?: unknown, readonly text?: unknown,
 *   readonly contentId?: unknown, readonly note?: unknown, readonly limit?: unknown, readonly after?: unknown,
 *   readonly [field: string]: unknown}} ContentOpBody
 */
/**
 * R50: the module's route arms, by op name, each answering what its service answers.
 * @typedef {object} ContentOpsArms
 * @property {() => ContentReadRefusal | ContentReadAnswer} content
 * @property {() => Promise<CropRefused | CropServed>} contentcrop
 * @property {() => ContentMintRefusal | GrammarRefusal | ContentMinted} contentmint
 * @property {() => AttestationsRead | NoSha} textattest
 * @property {() => ChainRefusal | NoReading | TranscribeRefusal | TextAttested} attesttext
 * @property {() => TranscribeRefusal | GrammarRefusal | ChainRefusal | Transcribed} transcribe
 * @property {() => TranscribeRefusal | ChainRefusal | TranscriptionAttested} transcriptionattest
 * @property {() => TranscribeRefusal | TranscriptionReadAnswer} transcription
 * @property {() => TranscriptionsRefusal | TranscriptionsPage} transcriptions
 */

/** The retired legacy store's one JSON reader for a query value, kept as it was: `null` for absent or unreadable,
 *  never a throw. @param {string | null} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };

/** R50: the op names this module's arms answer, the module's own declaration of them (`contentOps` holds one arm per
 *  name, and a test checks the two agree). @type {readonly string[]} */
export const CONTENT_OP_NAMES = Object.freeze(["content", "contentcrop", "contentmint", "textattest", "attesttext",
  "transcribe", "transcriptionattest", "transcription", "transcriptions"]);

/** R50: the module's route arms, keyed by op name, each a function of no arguments answering what its service answers.
 *  @param {Content} content @param {URL} url the request's URL, whose query carries the stamps
 *  @param {ContentOpBody | null | undefined} body the request's decoded body, or none @returns {ContentOpsArms} */
export function contentOps(content, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** Every parameter name the query holds, in order, a name repeated as often as it arrives (as `keys()` hands them).
   *  @returns {string[]} */
  const names = () => {
    /** @type {string[]} */
    const out = [];
    url.searchParams.forEach((_v, k) => { out.push(k); });
    return out;
  };
  return {
    /* REC-83 / IC-84 (4): THE FIXED-KEY CONTENT READ (R17–R19). `extras` hands the read EVERY parameter name that
       arrived, so a predicate or a page is refused by name rather than ignored. */
    content: () => content.contentRead({ id: q("id"), viewer: q("viewer"), extras: names() }),
    /* D-419: the crop of a cited PDF image (R32). */
    contentcrop: () => content.cropOf({ contentId: q("id"), viewer: q("viewer") }),
    /* SK-7 (Bob's 5.7): MARKING A PASSAGE CITABLE (R15). `mintedBy` is the query's stamp and the body's is never read,
       so a machine credential cannot post a member's name into the field that says who did this. */
    contentmint: () => content.contentMint({ bundleId: (body || {}).bundleId, extent: (body || {}).extent,
                                             at: (body || {}).at || null, mintedBy: q("mintedBy"), viewer: q("viewer") }),
    /* CPDF-10: the attestations over one capture and what a leg citing a given region may claim (R44). */
    textattest: () => content.attestationsFor(q("sha256"),
      q("page") == null ? null : { page: Number(q("page")), rect: safeJson(q("rect")) },
      q("viewer"), q("limit")),
    /* CPDF-10 / SK-7: the attestation itself (R43). The attestor is the query's stamp and the body's `member` is never
       read; an absent stamp reaches `checkAttestation` as an absent member and is refused there. */
    attesttext: () => content.attestText({ ...(body || {}), member: q("attestor"), viewer: q("viewer") }),
    /* REC-87 / IC-128: TRANSCRIBE (R23, R24). The typist is the query's stamp, never a body field. */
    transcribe: () => content.transcribe({
      bundleId: (body && body.bundleId) || null,
      extent: body && body.extent !== undefined ? body.extent : null,
      text: body ? body.text : null,
      at: (body && body.at) || null,
      transcriber: q("transcriber"),
      viewer: q("viewer"),
    }),
    /* A second member's attestation of a typing (R25): the content id from the body, else the query; the attestor the
       query's stamp. */
    transcriptionattest: () => content.transcriptionAttest({
      contentId: (body && body.contentId) || q("contentId"),
      at: (body && body.at) || null,
      note: body ? body.note : null,
      attestor: q("attestor"),
      viewer: q("viewer"),
    }),
    /* One typing, its text and its attestations (R26). */
    transcription: () => content.transcriptionRead({ id: q("id"), viewer: q("viewer") }),
    /* A document's typings, listed (R57): the fields from the body, else the query; the viewer the query's stamp. */
    transcriptions: () => content.transcriptionsOf({
      bundleId: (body && body.bundleId) || q("bundleId"),
      limit: body && body.limit != null ? body.limit : q("limit"),
      after: (body && body.after) || q("after"),
      viewer: q("viewer"),
    }),
  };
}

/* R56, R57 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** R56, R57: one op's declaration: the classes that may send it, whether it writes, its weight, its description and the
 *  body fields its arm accepts and requires. @typedef {{classes: string[], mutating: boolean, weight: string, description: string, fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** @type {Readonly<{transcribe: DeclaredOp, transcriptionattest: DeclaredOp, transcriptions: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  transcribe: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("content.declared.transcribe", "content-directed: a member types what a selected portion of a document says, keyed by (document, extent); mints a content row carrying the typing and writes no edge"),
    fields: { accepts: ["bundleId","extent","text","at"], requires: ["bundleId","extent","text"] } },
  transcriptionattest: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("content.declared.transcriptionattest", "content-directed: a second member attests another member's typing, keyed by content id, with the attestor's note saying what they compared, now required (content R25, C-52.10; DEC-88: `reasoned`); the typist's own attestation is refused"),
    fields: { accepts: ["contentId","at","note"], requires: ["contentId","note"] } },
  transcriptions: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("content.declared.transcriptions", "read: the typings a member has made of one document, keyed by document: each portion typed, who typed it, the digest of the text and the attestations of it, bounded and paged, the text itself left to the single typing's read; writes nothing"),
    fields: { accepts: ["bundleId","limit","after"], requires: ["bundleId"] } },
});
