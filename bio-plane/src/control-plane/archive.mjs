/* control-plane R58 (T35; N688, K1940 (1), K1943, K2042; acquisition R38–R41, capture R73): THE DOOR PROMOTES WHAT AN UNPACK
   FILES. After an `op=acquire` whose answer carries `unpack` (acquisition R40's automatic run) and after an `op=unpack`, the
   door promotes, Worker-side and through the store's own routes, first the archive's own document (when the answer carries
   it: an acquire's `document`), then each document of `unpack.documents` in the order answered: each an Information
   document at `collected`, in the archive's project (the request body's `project`, else none), held beside the archive,
   the caller its author with the door's stamps, each in its own promotion act. A refused promotion is named in the answer's
   `not_promoted` (`[{sha256, code}]`) and undoes neither the archive's promotion nor another file's; a later `op=unpack`
   of the archive, which files nothing twice, offers it again (acquisition R38's resume). The bytes are the captures the
   acquisition already holds: each file of the bundle is a blob reference to a digest, never bytes carried here. */
import { createSha256 } from "../record-grammar/index.mjs";
import { INLINE_MAX } from "../promotion/index.mjs";
/* R99 (T49; K3366, DEC-258): the bundle's words are read by key. */
import { word } from "../setup-words/index.mjs";
/** @import { StoreAnswer, StoreReply, JsonValue, JsonObject } from "../answer-envelope/index.mjs" */

/** The members of an object the door hands in, each read only past its own check (R2 (4)). @typedef {{readonly [key: string]: unknown}} Fields */
/** A filed document's capture as this file reads it: its digest (64 hex) and its size. @typedef {{sha256: string, bytes?: unknown}} ArchiveCapture */
/** One part of a document held in parts: its file, digest and size. @typedef {{file?: unknown, sha256?: unknown, bytes?: unknown}} ArchivePart */
/**
 * A document an unpack (or an acquire) filed, as this file reads it: its capture, the archive entry it came from (`archive_sha256`, `path`, `index`), its
 * parts, its file, address and fetch time, and the door reading a too-large provenance file leaves out (G43). Every other member is carried into the
 * provenance file as it came.
 * @typedef {Object} ArchiveDoc
 * @property {ArchiveCapture} capture
 * @property {unknown} [container]
 * @property {ArchivePart[]} [parts]
 * @property {unknown} [file]
 * @property {unknown} [locator]
 * @property {unknown} [retrieved]
 * @property {unknown} [reading]
 * @property {unknown} [text_units]
 * @property {unknown} [text_units_over_bound]
 * @property {unknown} [text_units_skipped]
 */
/** The record object's stub as the promotion asks it: its `fetch`, at the store's `allocid` and `promote` routes. @typedef {{fetch: (req: Request) => Promise<Response>}} ArchiveStub */
/** The door's promote stamps, as `op=promote`'s; each is carried into the promotion's package as given.
 * @typedef {Object} PromoteWho
 * @property {string | null} author
 * @property {string | null} [actorMemberId]
 * @property {string | null} [actorIdentity]
 * @property {string | null} [actorViewer]
 * @property {string | null} [assistantPrincipal]
 */
/** A document filed without its reading (G43), handed back to be followed. @typedef {{sha: string, document: ArchiveDoc}} DroppedReading */
/** What `promoteArchive` is handed.
 * @typedef {Object} PromoteArchiveArgs
 * @property {ArchiveStub} stub
 * @property {(res: Promise<Response>) => Promise<StoreAnswer>} doAnswer the envelope's reader
 * @property {readonly ArchiveDoc[]} docs
 * @property {string | null} [project] absent is none
 * @property {string | null} [archiveSha] absent is each document's archive, else its own digest
 * @property {PromoteWho} who
 * @property {((dropped: DroppedReading) => void) | null} [onDropped]
 */
/** A promoted document: its digest and the bundle it was filed as. @typedef {{sha256: string, bundleId: string}} Promoted */
/** A document not promoted: its digest, the code, and `transient` for a failure of the exchange (R134). @typedef {{sha256: string, code: string, transient?: true}} NotPromoted */
/** @typedef {{promoted: Promoted[], not_promoted: NotPromoted[]}} PromoteArchiveAnswer */

/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A store answer's `result` when it is an object (no list), else null: any other JSON value names no member. @param {JsonValue | undefined} v @returns {JsonObject | null} */
const objectOf = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
/** The store's own `reason` in its reply's envelope, where it states one. @param {{readonly reply?: StoreReply | undefined}} a @returns {unknown} */
const replyReason = (a) => { const b = a.reply?.body; return b && "reason" in b ? b.reason : undefined; };
/** The archive entry a document came from, where it is an object. @param {ArchiveDoc} doc @returns {Fields | null} */
const entryOf = (doc) => (isObj(doc.container) ? doc.container : null);

/** @param {string} text @returns {{text: string, bytes: number, sha256: string}} */
const enc = (text) => {
  const b = new TextEncoder().encode(text);
  return { text, bytes: b.length, sha256: createSha256().update(b).hex() };
};
/* (fix round 6, G43; K4651) THE PROVENANCE FILE STAYS UNDER WHAT PROMOTION TAKES INLINE (`INLINE_MAX`, with room for the rest of the bundle): a document the
   acquire answered with a door reading too large to embed is filed without `reading`, `text_units` and their counts, and its reading follows by the
   ledger as a deferred large file's does. The same bound screens-intake's `promoteDocument` keeps for the capture screen. */
/** @type {number} */
export const PROV_EMBED_MAX = INLINE_MAX - 65536;
/** @type {readonly ("reading" | "text_units" | "text_units_over_bound" | "text_units_skipped")[]} */
const READING_KEYS = ["reading", "text_units", "text_units_over_bound", "text_units_skipped"];
/** @param {ArchiveDoc} doc @returns {{text: string, dropped: boolean}} */
function embedded(doc) {
  const whole = JSON.stringify({ documents: [doc] }, null, 2);
  /* a string of n UTF-16 units is at most 3n bytes: only the middle needs the count */
  if (whole.length * 3 <= PROV_EMBED_MAX || (whole.length <= PROV_EMBED_MAX && new TextEncoder().encode(whole).length <= PROV_EMBED_MAX)) return { text: whole, dropped: false };
  if (!READING_KEYS.some((k) => doc[k] !== undefined)) return { text: whole, dropped: false };
  const rest = { ...doc };
  for (const k of READING_KEYS) delete rest[k];
  return { text: JSON.stringify({ documents: [rest] }, null, 2), dropped: true };
}
/** @param {Uint8Array} b @returns {string} */
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
/** @param {unknown} s @param {number} n @returns {string} */
const clean = (s, n) => String(s ?? "").replace(/[\p{Cc}]+/gu, " ").slice(0, n);

/* The bundle for one document (capture-requests R38's shape, as the doorbell's pull files it): `bundle.md`, the provenance
   document as `data/provenance.json`, the bytes as blob references at the document's own files, one register row each. */
/** @param {string} id @param {ArchiveDoc} doc @param {{project: string | null, archiveSha: unknown, at: string}} where */
function filing(id, doc, { project, archiveSha, at }) {
  /** @type {{sha256?: unknown, bytes?: unknown}} */
  const cap = doc.capture || {};
  const box = entryOf(doc);
  const fromArchive = !!(box && box.archive_sha256);
  const path = fromArchive && box ? clean(box.path ?? `entry ${box.index}`, 200) : null;
  const title = clean(fromArchive ? word("file.archive.entry.title", { path, archive: archiveSha })
                                  : word("file.archive.title", { source: doc.locator ?? cap.sha256 }), 200);
  const blobs = Array.isArray(doc.parts) && doc.parts.length
    ? doc.parts.map((p) => ({ path: p.file, sha256: p.sha256, bytes: p.bytes }))
    : [{ path: doc.file, sha256: cap.sha256, bytes: cap.bytes }];
  const prov = embedded(doc);
  const md = ["---",
    `id: ${id}`, "object_type: information", "schema: information@2",
    `title: ${JSON.stringify(title)}`, "current_state: collected", "prior_state: null",
    ...(project ? [`project: ${JSON.stringify(project)}`] : []),
    `created: "${at}"`, `last_updated: "${at}"`,
    "references: []", "state_history: []", "criticality: supporting", "source_status: unchanged",
    `content_hash: sha256:${cap.sha256}`,
    "source:", `  locator: ${JSON.stringify(String(doc.locator ?? `zip:${archiveSha}`))}`, `  retrieved: ${doc.retrieved || at}`,
    "---", "", "## Summary", "",
    fromArchive ? word("file.archive.entry.summary", { archive: archiveSha }) : word("file.archive.summary"),
    "", "## Provenance Notes", "", word("file.archive.provenance"), "",
    "## Session Log", "", `### Session ${at} | Collected`, `Changes: ${word("file.log.unpacked")}`, "",
    "## Review Notes", ""].join("\n");
  return {
    md, title, blobs, readingDropped: prov.dropped,
    files: [{ path: "bundle.md", ...enc(md) }, { path: "data/provenance.json", ...enc(prov.text) },
            ...blobs.map((b) => ({ path: b.path, blobSha: b.sha256, sha256: b.sha256, bytes: b.bytes }))],
    register: blobs.map((b) => ({ sha256: b.sha256, path: b.path, encoding: "binary", bytes: b.bytes })),
  };
}

/** The documents to promote, in order: an acquire's own document (only when it carries `unpack`), then the documents the
 *  unpack filed. `answer` is the op's answer (an acquire's body, or an unpack's result).
 *  @param {string} op `acquire` or `unpack`
 *  @param {unknown} answer
 *  @returns {ArchiveDoc[]} */
export function archiveDocuments(op, answer) {
  if (!isObj(answer) || answer.ok !== true) return [];
  const unpacked = op === "acquire" ? answer.unpack : answer;
  if (!isObj(unpacked) || unpacked.ok !== true) return [];
  const files = isList(unpacked.documents) ? unpacked.documents : [];
  const own = op === "acquire" && answer.document && typeof answer.document === "object" ? [answer.document] : [];
  return [...own, ...files].filter(isFiledDoc);
}
/** A document with a capture that names a digest: the one check `archiveDocuments` makes of what it is handed (R2 (4)).
 *  @param {unknown} d @returns {d is ArchiveDoc} */
function isFiledDoc(d) {
  return isObj(d) && isObj(d.capture) && /^[0-9a-f]{64}$/.test(String(d.capture.sha256 || ""));
}

/** Promotes each document, one act each, through the store `stub`: `who` is the door's promote stamps (`author`,
 *  `actorMemberId`, `actorIdentity`, `actorViewer`, `assistantPrincipal`, as `op=promote`'s), `doAnswer` the envelope's
 *  reader, `onDropped({sha, document})` called for each promoted document filed without its reading (G43). Answers `{promoted: [{sha256, bundleId}], not_promoted: [{sha256, code}]}`.
 *  @param {PromoteArchiveArgs} args
 *  @returns {Promise<PromoteArchiveAnswer>} */
export async function promoteArchive({ stub, doAnswer, docs, project = null, archiveSha = null, who, onDropped = null }) {
  /** @type {Promoted[]} */
  const promoted = [];
  /** @type {NotPromoted[]} */
  const not_promoted = [];
  const proj = typeof project === "string" && project.trim() ? project.trim().slice(0, 200) : null;
  for (const doc of docs) {
    const sha = doc.capture.sha256;
    const at = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    /* R134 (fix round 9, G129e): a failure of the exchange (the store did not answer, a throw) is transient: the member stays owed and the plane's `unpack` job
       offers it again; a refusal that is the file's own (the store answered, `ok: false`, with its reason) is named and final */
    /** @param {unknown} code @param {boolean} [transient] */
    const fail = (code, transient = false) => {
      /** @type {NotPromoted} */
      const named = { sha256: sha, code: typeof code === "string" && code ? code : "PROMOTE_FAILED" };
      if (transient) named.transient = true;
      return not_promoted.push(named);
    };
    try {
      const alloc = await doAnswer(stub.fetch(new Request(`http://do/allocid?prefix=INFO&year=${at.slice(0, 4)}`, { method: "POST" })));
      const allocated = objectOf(alloc.result);
      const id = alloc.answered && allocated && typeof allocated.id === "string" ? `${allocated.id}-archive-file` : null;
      if (!id) { fail(allocated?.reason ?? replyReason(alloc) ?? "STORE_DID_NOT_ANSWER", !alloc.refused); continue; }
      const box = entryOf(doc);
      const f = filing(id, doc, { project: proj, archiveSha: archiveSha ?? (box ? box.archive_sha256 : undefined) ?? sha, at });
      const raw = crypto.getRandomValues(new Uint8Array(4));
      const pkg = { bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${hex(raw)}`, ...who, files: f.files,
                    meta: { object_type: "information", title: f.title, current_state: "collected", prior_state: null,
                            created: at, last_updated: at, criticality: "supporting" },
                    register: f.register };
      const out = await doAnswer(stub.fetch(new Request("http://do/promote", { method: "POST",
        headers: { "content-type": "application/json" }, body: JSON.stringify(pkg) })));
      const r = out.answered ? objectOf(out.result) : null;
      if (r && r.ok === true) {
        /* promotion's answer names its bundle by a string (its `bundleId`); none is the id asked for */
        promoted.push({ sha256: sha, bundleId: typeof r.bundleId === "string" ? r.bundleId : id });
        /* (G43) a document filed without its reading is handed back to be followed; the answer's shape is unchanged */
        if (f.readingDropped && typeof onDropped === "function") onDropped({ sha, document: doc });
      }
      else fail(r?.reason ?? r?.code ?? replyReason(out) ?? "STORE_DID_NOT_ANSWER", !(r && r.ok === false) && !out.refused);
    } catch { fail("PROMOTE_FAILED", true); }
  }
  return { promoted, not_promoted };
}
