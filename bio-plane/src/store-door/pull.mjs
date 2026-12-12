/* store-door: THE DOORBELL'S PULL (R7, was control-plane R36's pull; N364, DEC-78 item 1; copied whole at the split,
   K1974). `op=inboxpull` brings a knock into the record as a capture (`doorbell` R13, `pullKnock`; was capture R65;
   T42, N826) and, in the same act, promotes the pulled document as a new `information` bundle at `collected`
   (promotion's `promote`), the puller its author. Run in the record store's door (`dispatch.mjs`), where the doorbell,
   promotion and record-core are in process.

   ONE ACT (N380, K559). `pullKnock` is async (it holds the bytes under their own digest and profiles them before it
   writes), and record-core's `transact` is synchronous, so no caller can wrap both writes in one transaction. The
   doorbell therefore offers a seam: `within(document)`, called inside the pull's own transaction after its receipt, the
   knock's `pulled` update and the actor are written (doorbell R13). The promotion runs there, so a refusal of either
   (no recorded group, C-64.1; a mint exhausted; a package refused; a store fault, answered `PULL_WITHIN_FAILED`) leaves
   neither written. A knock already pulled does not call `within`: its bundle is the one holding its capture, and a pulled knock
   whose capture no bundle holds (pulled through the doorbell's own route) is promoted by this door's next pull. */
import { createSha256 } from "../record-grammar/index.mjs";
import { stampInstant } from "../record-core/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { Doorbell, PullAnswer, Pulled, AlreadyPulled, HeldPull, PulledDocument, BadStatus, ResolveNoReason, Resolved } from "../doorbell/index.mjs" */
/** @import { PromoteAnswer, StepRefusal } from "../promotion/index.mjs" */
/** @import { RecordCore } from "../record-core/index.mjs" */
/** @import { Home } from "../provenance/index.mjs" */
/** @import { HeldReading } from "../extraction/index.mjs" */

/**
 * What the pull is handed, of one record (T42, N826): the doorbell's own instance (`doorbellOf`, never capture's copy),
 * promotion's (`promote`), record-core's, provenance's (`homeOf`, its register) and, where a reading may already be
 * held, extraction's (`readingOf`).
 * @typedef {Object} PullDeps
 * @property {Doorbell} doorbell
 * @property {{readonly promote: (pkg: PullPackage) => PromoteAnswer}} promotion
 * @property {RecordCore} record
 * @property {{readonly homeOf: (captureSha: string) => Home | null}} provenance
 * @property {{readonly readingOf: (captureSha: string) => HeldReading | null} | null} [extraction]
 */
/**
 * The pull's arguments: the knock, the control plane's stamps (`by` the puller, `identity`, `viewer`), `resolve` for
 * `op=inboxresolve` at `pulled` with the member's `reason`, and the clock (`Date.now` when none).
 * @typedef {Object} PullArgs
 * @property {string | null | undefined} [knockId]
 * @property {string | null | undefined} [by]
 * @property {string | null | undefined} [identity]
 * @property {string | null | undefined} [viewer]
 * @property {boolean} [resolve]
 * @property {unknown} [reason] the member's reason, checked by the doorbell's `inboxResolve`
 * @property {typeof Date.now} [now]
 */
/** Who filed, and when: the pull's stamps and its instant. @typedef {{knockId: string | null | undefined, by: string | null | undefined, identity: string | null | undefined, viewer: string | null | undefined, at: string}} PullWho */
/** A file of the package: a text file, or the knock's bytes as a blob. @typedef {{path: string, text: string, bytes: number, sha256: string} | {path: string, blobSha: string, sha256: string, bytes: number}} PullFile */
/**
 * The package the pull hands `promotion.promote` (capture-requests R38's shape).
 * @typedef {Object} PullPackage
 * @property {string} bundleId
 * @property {null} base
 * @property {string} snapKey
 * @property {string | null | undefined} author
 * @property {string | null | undefined} actorMemberId
 * @property {string | null | undefined} actorIdentity
 * @property {string | null | undefined} actorViewer
 * @property {PullFile[]} files
 * @property {{object_type: "information", title: string, current_state: "collected", prior_state: null, created: string, last_updated: string, criticality: "supporting"}} meta
 * @property {{sha256: string, path: string, encoding: "binary", bytes: number}[]} register
 */
/** What a promotion the pull made answered, as `within` hands it back: its bundle and digest. @typedef {{bundleId: string, bundleSha?: unknown}} PullPromoted */
/** The bundle a pull filed, or the one already holding its capture (`existed`). @typedef {{bundleId: string, bundleSha: unknown, existed?: true}} PullBundle */
/**
 * An accepted pull: the doorbell's answer, `within` carried as `bundle` (null when the document could not be filed), and
 * the document's digest and whether its reading is still pending (R18).
 * @typedef {(HeldPull & PullFiledParts) | (AlreadyPulled & PullFiledParts) | (Pulled & PullFiledParts)} PullFiled
 */
/** What the pull adds to the doorbell's accepted answer. @typedef {{bundle: PullBundle | null, sha?: string, reading_pending?: boolean}} PullFiledParts */
/** A knock already pulled whose late promotion refused: the promotion's refusal, the knock, and the door's sentence. @typedef {StepRefusal & {knockId: string | null | undefined, detail: string}} PullNotFiled */
/** `pullAndFile`'s answer: a refusal of the doorbell's, as it came, or the pull filed, or its late promotion refused. @typedef {PullAnswer | BadStatus | ResolveNoReason | Resolved | PullFiled | PullNotFiled} PullFileAnswer */

/* The id's stem is record-core's `INFO-<year>-NNNN`; the slug says where the material came from. */
export const PULL_BUNDLE_SLUG = "doorbell-knock";

/** @param {Uint8Array} b */
const hexOf = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/* The knock's instant as a date a member reads ("30 September 2026"), from its ISO instant; an instant that does not parse is
   given as written, never a knock id. */
/** @param {string} instant @returns {string} */
function dateOf(instant) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(instant ?? ""));
  /* the pattern's three groups are each matched whenever `m` is */
  const month = m && m[2] !== undefined ? MONTHS[+m[2] - 1] : undefined;
  return m && month && m[3] !== undefined ? `${+m[3]} ${month} ${m[1]}` : String(instant ?? "");
}
/** @param {string} text */
const enc = (text) => {
  const b = new TextEncoder().encode(text);
  return { text, bytes: b.length, sha256: createSha256().update(b).hex() };
};

/* The bundle, capture-requests R38's shape: the document as `bio/bundle.md`, the doorbell's provenance document as
   `data/provenance.json`, the bytes as a blob at the document's own `file`, and one register row. No contact is in any
   of it (doorbell R13, R16): the document carries none, and nothing here reads the inbox's `contact`. */
/** @param {RecordCore} record @param {PulledDocument} doc @param {PullWho} who @returns {PullPackage} */
function filing(record, doc, { knockId, by, identity, viewer, at }) {
  const cap = doc.capture || {};
  /* record-core answers an id for `INFO`, which is no opaque prefix (its R1, R76); its `MintExhausted`, which alone
     carries `ok`, would fault the promotion as any throw here does */
  const minted = record.allocId("INFO", at.slice(0, 4));
  if ("ok" in minted) throw new Error("no id was allocated");
  const id = `${minted.id}-${PULL_BUNDLE_SLUG}`;
  /* R7 (K5129): the title names the knock's instant, never its id (`screens-intake` R32 (3)): every list draws the stored title. */
  const date = dateOf((doc.source && doc.source.receipt && doc.source.receipt.received) || doc.retrieved || at);
  const title = localize("store-door.title.material_handed_doorbell_on", "Material handed in at the doorbell on {date}", { date }).replace(/[\p{Cc}]+/gu, " ").slice(0, 200);
  const md = ["---",
    `id: ${id}`, "object_type: information", "schema: information@2",
    `title: ${JSON.stringify(title)}`, "current_state: collected", "prior_state: null",
    `created: "${at}"`, `last_updated: "${at}"`,
    "produced_by:", "  mode: assisted", "  capability_tier: session",
    "references: []", "state_history: []", "annotations_open: 0",
    "reeval_pending:", "  flag: false", "  since: null", "  source: null",
    "visuals: []", "criticality: supporting", "source_status: unchanged",
    `content_hash: sha256:${cap.sha256}`,
    "source:", `  locator: ${JSON.stringify(String(doc.locator || `knock:${knockId}`))}`,
    `  retrieved: ${doc.retrieved || at}`,
    "monitoring:", "  enabled: false", "  frequency: none",
    "---", "", "## Summary", "",
    localize("store-door.pull.material_handed_to_the_team", "Material handed to the team at its doorbell as knock {knockId} by an unnamed knocker, and brought into the record by {by}. Its bytes are `{file}`, exactly as received; nothing here summarises them.", { knockId: String(knockId), by: String(by), file: String(doc.file) }), "",
    "## Provenance Notes", "",
    word("store-door.md.received_fetched_address"), "",
    "## Session Log", "",
    `### Session ${at} | Collected | ${by}`,
    `Trigger: knock ${knockId} brought in`,
    "Changes: created from the pulled knock.", "",
    "## Review Notes", ""].join("\n");
  const files = [{ path: "bundle.md", ...enc(md) },
                 { path: "data/provenance.json", ...enc(JSON.stringify({ documents: [doc] }, null, 2)) },
                 { path: doc.file, blobSha: cap.sha256, sha256: cap.sha256, bytes: cap.bytes }];
  const raw = new Uint8Array(4);
  crypto.getRandomValues(raw);
  return {
    bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${hexOf(raw)}`,
    /* The puller is the author, and the session's two identity stamps are op=promote's (control-plane R17). */
    author: by, actorMemberId: by, actorIdentity: identity, actorViewer: viewer,
    files,
    meta: { object_type: "information", title, current_state: "collected", prior_state: null,
            created: at, last_updated: at, criticality: "supporting" },
    register: [{ sha256: cap.sha256, path: doc.file, encoding: "binary", bytes: cap.bytes }],
  };
}

/* The promotion of a document, its id drawn in the same transaction; a refusal rolls both back. */
/** @param {PullDeps} deps @param {PulledDocument} doc @param {PullWho} who */
const promoteIn = ({ record, promotion }, doc, who) =>
  record.transact(() => {
    const pkg = filing(record, doc, who);
    const p = promotion.promote(pkg);
    return p && p.ok === true ? { ...p, bundleId: p.bundleId ?? pkg.bundleId } : (p || { ok: false, reason: "PROMOTE_FAILED" });
  });

/* Inside the pull: a throw still rolls the pull back, and the doorbell answers `PULL_WITHIN_FAILED` with its own fixed
   sentence (doorbell R13), never the thrown message (R6's rule for a thrown error); it is thrown here with no message of
   the store's in it all the same, so nothing of the store's could reach an answer by any route. */
/** @param {PullDeps} deps @param {PulledDocument} doc @param {PullWho} who @throws {Error} */
function promoteOrFault(deps, doc, who) {
  try { return promoteIn(deps, doc, who); }
  catch { throw new Error("the promotion did not complete"); }
}

/* A knock already pulled, promoted in a transaction of its own: a throw is answered PROMOTE_FAILED. */
/** @param {PullDeps} deps @param {PulledDocument} doc @param {PullWho} who */
function promoteLate(deps, doc, who) {
  try { return promoteIn(deps, doc, who); }
  catch { return { ok: /** @type {const} */ (false), reason: "PROMOTE_FAILED", status: 502, detail: localize("store-door.pull.the_promotion_did_not_complete", "the promotion did not complete.") }; }
}

/** @param {PullPromoted} p @returns {PullBundle} */
const bundleOf = (p) => ({ bundleId: p.bundleId, bundleSha: p.bundleSha ?? null });

/* R18 (fix round 4b, F6; K4487): the pull files a document the doorbell built with no reading, and `projectPromotion`
   skips a document with none, so the answer names the document's digest and whether it is still unread: the door reads a
   pending one (control-plane R123). A document carrying a reading, or one `deps.extraction` already holds a reading for,
   is not pending. The answer's `capture` and `document` are handed in as the answer holds them (`document` absent from
   an answer that holds none). */
/**
 * @param {PullDeps} deps
 * @param {{sha256: string}} capture the answer's `capture`
 * @param {PulledDocument | undefined} document the answer's `document`
 * @returns {{sha: string, reading_pending: boolean} | {sha?: undefined, reading_pending?: undefined}}
 */
function readingOfAnswer(deps, capture, document) {
  const sha = (capture && capture.sha256) || (document && document.capture && document.capture.sha256) || null;
  if (typeof sha !== "string" || !sha) return {};
  /* a document the doorbell built carries no reading; one handed on with its reading carries it as `reading` */
  const held = (document && "reading" in document && document.reading)
    || (deps.extraction && typeof deps.extraction.readingOf === "function" && deps.extraction.readingOf(sha));
  return { sha, reading_pending: !held };
}

/** R7: `op=inboxpull`. `deps` is `{doorbell, promotion, record, provenance, extraction?}` of one record (T42, N826: the doorbell's
 *  instance, `doorbellOf`, never capture's copy); `by`, `identity` and `viewer` are the control plane's stamps. Answers
 *  the doorbell's pull answer with `bundle: {bundleId, bundleSha}` beside it, or the first refusal, with nothing written.
 *  `resolve` marks `op=inboxresolve` at `pulled` (doorbell R3, DEC-88 (2)): the same pull reached as the doorbell's
 *  resolve, which takes the member's `reason`, so it is asked of the doorbell's `inboxResolve` (N499, K1117), whose
 *  refusals come first and in its order (`NO_SUCH_KNOCK`; a reason absent, not a string, blank or over its bound
 *  `RESOLVE_NO_REASON`, C-118.7, 400), each before anything is written, and which records the reason on the knock's
 *  row inside the pull, one act with the promotion through the same `within`. A direct pull is
 *  `pullKnock`'s and takes no reason (doorbell R13).
 * @param {PullDeps} deps
 * @param {PullArgs} [args]
 * @returns {Promise<PullFileAnswer>}
 */
export async function pullAndFile(deps, { knockId, by, identity, viewer, resolve = false, reason, now = Date.now } = {}) {
  const { doorbell, provenance } = deps;
  /* N386: the pull's instant, to the second, through record-core's one stamping helper (its R47). */
  const at = stampInstant("second", +now());
  /** @type {PullWho} */
  const who = { knockId, by, identity, viewer, at };
  /* The pull and its promotion, one transaction (doorbell R13's `within`): a refusal of either writes nothing. */
  /** @param {PulledDocument} doc */
  const within = (doc) => promoteOrFault(deps, doc, who);
  const pulled = await (resolve ? doorbell.inboxResolve({ knockId, status: "pulled", by, reason, at, within, viewer })
                                : doorbell.pullKnock({ knockId, by, at, within, viewer }));
  if (!pulled || pulled.ok !== true) return pulled;
  /* The resolve is asked at `pulled`, so it answers as `pullKnock` does (doorbell R3): an accepted answer is a pull's,
     which says whether the knock `existed`. */
  if (!("existed" in pulled)) return pulled;
  if (!pulled.existed) {
    const { within: filed, ...answer } = pulled;
    /* `within` is what this pull's own `within` answered (doorbell R13: an accepted promotion, refusals having refused the
       pull), which the doorbell states as `unknown` */
    return { ...answer, ...readingOfAnswer(deps, answer.capture, answer.document),
             bundle: bundleOf(/** @type {PullPromoted} */ (filed)) };
  }
  /* A knock already pulled (the doorbell called no `within`, so its answer carries none): its bundle is the one holding
     its capture. */
  const { ...answer } = pulled;
  const document = "document" in pulled ? pulled.document : undefined;
  const home = provenance.homeOf(pulled.capture && pulled.capture.sha256);
  if (home) return { ...answer, ...readingOfAnswer(deps, answer.capture, document), bundle: { bundleId: home.bundleId, bundleSha: null, existed: true } };
  /* A pulled knock no bundle holds (pulled through the doorbell's own route, or before N380): its document is promoted now,
     in a transaction of its own; the knock is already pulled, so a refusal leaves it as it was. */
  if (!document) return { ...answer, bundle: null };
  const again = promoteLate(deps, document, { ...who, at: pulled.pulled_at || at });
  if (again && again.ok === true) return { ...answer, ...readingOfAnswer(deps, answer.capture, document), bundle: bundleOf(again) };
  return { ...(again || { ok: false, reason: "PROMOTE_FAILED" }), ok: false, knockId,
           detail: localize("store-door.pull.the_knock_was_already_brought", "the knock was already brought in, and its record was not filed; nothing was written. {String}", { String: String(String((again && again.detail) || "").slice(0, 300)) }) };
}
