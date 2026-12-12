/* plane R36 (T42; N832; D21; extraction R72; reading-pipeline R29; K2484, K2611, K2613): the one transcriber the
   composition root registers with `extraction` (`registerTranscriber("plane", t)`), built on the object's own instances
   so `extraction` reaches nothing above its layer. It decides nothing about a page and holds no table: whether the AI's
   part may run is `ai-runs`' `partAdmitted("transcribe")` (R40, T46: run-rules' bar on its R75 records, or the
   test-instance exception, whose label the transcription hands `extraction`), whether a project keeps its material away is `ai-accounts`' (its R7),
   the account and its limit are `ai-accounts`' (R53, was `credentials`') and `ai-use`'s (asked by `reading-pipeline.tier4Extend`), the rendering is
   `pdf-pixels`' (a PDF page by its page renderer, a picture file by its picture renderer), the reading `agent-worker`'s, and the count `ai-use`'s (R9). The account's secret leaves the object only
   in the one `POST /transcribe` request body. */
import { recordOf } from "../record-core/index.mjs";
import { aiAccountsOf } from "../ai-accounts/index.mjs";
import { aiUseOf } from "../ai-use/index.mjs";
import { aiRunsOf } from "../ai-runs/index.mjs";
import { tokenRefusal, doorHeaders } from "./ask.mjs";
import { renderPageToPixels } from "../../../pdf-worker/src/pagepixels.mjs";
import { renderPictureToPixels } from "../../../pdf-worker/src/picturepixels.mjs";
import { readRange } from "../acquisition/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { boundOf } from "../read-bounds.mjs";
import { pendingOf } from "./pending.mjs";
/** @import { RecordContext } from "../record-core/index.mjs" */
/** @import { StoreContext, AiAccounts, Refusal as AccountsRefusal } from "../ai-accounts/index.mjs" */
/** @import { AiUseContext, UseRefusal } from "../ai-use/index.mjs" */
/** @import { RunsHost, RunsEnv } from "../ai-runs/index.mjs" */
/** @import { ProvenanceHost } from "../provenance/index.mjs" */
/** @import { UntestedLabel } from "../run-rules/index.mjs" */
/** @import { PageRendered, Refusal as PixelsRefusal, RenderOptions } from "../../../pdf-worker/src/pagepixels.mjs" */
/** @import { PictureRendered, PictureOptions } from "../../../pdf-worker/src/picturepixels.mjs" */

/* =====================================================================
 * THE KINDS THIS FILE ACCEPTS AND HANDS BACK.
 * ===================================================================== */
/**
 * The Durable Object's state the transcriber is made on (K61): its storage, as each provider it opens on the same state
 * accepts it (record-core, ai-accounts, ai-use, ai-runs, provenance; ARCH's decision "A user states the host its providers
 * accept").
 * @typedef {RecordContext & StoreContext & AiUseContext & RunsHost & ProvenanceHost} TranscribeHost
 */
/** The Worker's bindings the transcriber reads: `agent-worker`'s (`AGENT_WORKER`), and those `ai-runs` reads. @typedef {RunsEnv} TranscribeEnv */
/** R36: a page's renderer, `pdf-pixels`' page renderer or a caller's stand-in of its contract. @typedef {(bytes: Uint8Array, page: number, options: RenderOptions) => Promise<PageRendered | PixelsRefusal>} PageRenderer */
/** R36 (T43): a picture file's renderer, `pdf-pixels`' picture renderer or a caller's stand-in of its contract. @typedef {(bytes: Uint8Array, page: number, options: PictureOptions) => Promise<PictureRendered | PixelsRefusal>} PictureRenderer */
/** R36: a page sent, as `agent-worker` R72 takes it: the page, its PNG's media type, the PNG in base64. @typedef {{page: number, media_type: string, data: string}} SentPage */
/**
 * R36 (T44), R106: an asked page not sent, and why: the renderer's refusal key (`pdf-pixels` R39), `DECODE_FAILED`,
 * `IMAGE_TOO_LARGE`, `TRANSCRIBE_PAGES_MAX` or `OWED`; with the JPEG process when the refusal's detail names one.
 * @typedef {{page: number, reason: string, process?: string}} PageRefusal
 */
/** R36: what `renderAsked` answers, the pages sent and the pages refused. @typedef {{sent: SentPage[], refused: PageRefusal[]}} RenderedPages */
/**
 * R36, R47: the paying account `accountFor` answered (ai-accounts R7), as the transcription reads it: its kind, level,
 * project and key; any member may be absent.
 * @typedef {{readonly kind?: string, readonly level?: string, readonly project?: unknown, readonly key?: string}} TranscribeAccount
 */
/**
 * R36: what the AI path is asked: the account, the capture's digest and the pages; `store` and `use` are named by the
 * asker and not read.
 * @typedef {{account?: TranscribeAccount | null, capture_sha?: unknown, pages?: unknown, store?: unknown, use?: unknown}} TranscribeAsk
 */
/**
 * R36, R106 (T44): the AI path's own refusals before agent-worker is asked: no binding, no evidence held or readable,
 * agent-worker silent, or no page rendered (each asked page named, and the pages owed).
 * A capture over the load ceiling also names its size and the ceiling, and every asked page as owed.
 * @typedef {{ok: false, reason: "AGENT_WORKER_UNBOUND" | "EVIDENCE_ABSENT" | "AGENT_WORKER_SILENT"}
 *   | {ok: false, reason: "NO_PAGE_RENDERED", asked: number[], sent: SentPage[], refused?: PageRefusal[], owed: number[]}
 *   | {ok: false, reason: "NO_PAGE_RENDERED", asked: number[], sent: SentPage[], refused: PageRefusal[], owed: number[],
 *     size: number, limit: number}} TranscribeRefusal
 */
/**
 * R36, R106: agent-worker's answer, relayed with the pages asked, sent, left unread and owed (a posted answer), or with
 * its reason and HTTP status (a refusal). Its other members are agent-worker's, relayed as it wrote them.
 * @typedef {{readonly [member: string]: unknown, asked: number[], sent: number[], unread?: PageRefusal[], owed: number[]}
 *   | {readonly [member: string]: unknown, ok: false, reason: unknown, status?: number}} TranscribeRelayed
 */
/** R36: what the AI path answers. @typedef {TranscribeRefusal | TranscribeRelayed} TranscribeAnswer */
/** R36: the AI path, `transcribe({account, capture_sha, pages})`. @typedef {(ask?: TranscribeAsk) => Promise<TranscribeAnswer>} TranscribePath */
/** R40: what `ai-runs.partAdmitted` said, read at each call: admitted or not, and the test-instance label. @typedef {{readonly admitted: boolean, readonly untested: Readonly<UntestedLabel> | null}} Admission */
/** R3 of `ai-use`: what `useCheck` is asked, handed on as it came. @typedef {{owner?: unknown, member?: unknown, use?: string | null, at?: unknown}} UseAsk */
/** What `transcription` is asked: the acting member, the project, the act's instant, and the door's trace and member reference. @typedef {{member?: string | null, project?: string | null, at?: string | null, trace?: string | null, memberRef?: string | null}} TranscriptionAsk */
/**
 * R36, R40: one act's transcription, as `extraction` reads it: the member, project and instant, the accounts, the
 * test-instance label, the use check, the AI path, and the act's id (`act`, a getter set once the object is made; it
 * carries the capture's digest once the AI path has heard it).
 * @typedef {Object} Transcription
 * @property {string | null} member
 * @property {string | null} project
 * @property {string} at
 * @property {AiAccounts} accounts
 * @property {Readonly<UntestedLabel> | null} untested
 * @property {(q: UseAsk) => UseRefusal | null} useCheck
 * @property {TranscribePath} transcribe
 * @property {string} [act]
 */
/** What a project keeping its material away is asked (ai-accounts R7). @typedef {{project?: string | null, use?: string | null}} KeptAwayAsk */
/**
 * R36: the transcriber `extraction` is handed (its R72): whether it is deployed, whether a project keeps the AI away,
 * and one act's transcription.
 * @typedef {Object} TranscriberHandle
 * @property {() => boolean} deployable
 * @property {(q?: KeptAwayAsk) => AccountsRefusal | null} keptAway
 * @property {(q?: TranscriptionAsk) => Transcription} transcription
 */
/**
 * D12, ai-use R1: the usage an answer carries, counted under this act: the paying owner, the member, the use and mode
 * (`transcribe`), the engine, the usage and calls as agent-worker answered them, the instant and the act's id. It names
 * no effort (`effort` is never present).
 * @typedef {{owner: string, member: string | null, use: string, mode: string, model: string | null, usage: object,
 *   calls: unknown, at: string, act: string, effort?: never}} UsageEntry
 */
/** The AI path's own parts of the act: the member, the act's instant, its id, the digest's hearer, the door's stamps. @typedef {{member: string | null, at: string, act: () => string, onSha: (sha: string) => void, trace?: string | null, memberRef?: string | null}} AiPathParts */

/** R36: at most this many pages are rendered and sent for one act, `agent-worker`'s `TRANSCRIBE_PAGES_MAX` (its R72;
 *  K2611), held equal to it by this module's test (the plane does not bundle agent-worker). */
export const TRANSCRIBE_PAGES_MAX = 8;
/** R36: a rendered page's PNG over this many bytes is not sent, `agent-worker`'s `TRANSCRIBE_IMAGE_MAX_BYTES` (its R72),
 *  held equal by this module's test. */
export const TRANSCRIBE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** R36 (T43; N853b; K2691, K2716): the long edge, in pixels, a picture file's page is reduced to at most before it is
 *  sent: the provider's standard vision tier's long edge, so no model downscales it, and under the 2,000 px a request
 *  of more than 20 images is held to (platform.claude.com, "Resolution and token cost", read 2026-10-11). */
export const TRANSCRIBE_PICTURE_EDGE = 1568;
/** The one picture kind `agent-worker` R63 admits: a PNG Civicsmith rendered itself, never the file's own stream. */
const PNG = "image/png";
const USE = "transcribe";

/* The host as it is handed to `pendingOf`, its kind left unstated (ARCH's decision "A conversion leaves unstated what a provider cannot yet
   take"): the ledger's host is the scheduler's with extraction's and capture's (`PendingHost`), the same Durable Object's state this
   transcriber is made on, which `TranscribeHost` does not state; stating it there changes what `transcriberOf` accepts, which is ARCH's to
   decide. */
/** @param v */
const unstated = (v) => v;

/** @param {unknown} m @returns {unknown} */
const idOf = (m) => (typeof m === "string" && m.startsWith("member:") ? m.slice(7) : m);

/* R36: the paying owner as `ai-use` R1 spells it, from the account `credentials.accountFor` answered. */
/** @param {TranscribeAccount} account @param {unknown} member @returns {string} */
function ownerOf(account, member) {
  if (account && account.level === "project") return `project:${account.project}`;
  if (account && account.level === "group") return "group";
  return `member:${idOf(member)}`;
}

/* Base64 of a byte array, in chunks (no `Buffer` is assumed in the runtime). */
/** @param {Uint8Array} bytes @returns {string} */
function base64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** R106 (fix round 9, G126e; K4835): the largest capture the transcriber loads into a request, the inline ceiling G126e names ("none loads a
 *  PDF over 2 MB in a request"), `READ_BOUNDS`' row `pdf.request_bytes` (RUNTIME-LIMITS #11, K4902), quoted; a capture over it is not loaded,
 *  and the pages asked are owed as a job row. */
export const TRANSCRIBE_LOAD_MAX = boundOf("pdf", "request_bytes");
/** R106: why an asked page was not sent beyond the renderer's own refusals. */
export const PAGES_MAX = "TRANSCRIBE_PAGES_MAX";
export const OWED = "OWED";

/* R36: the asked pages, whole numbers of zero or more, each once, in ascending order. */
/** @param {unknown} pages @returns {number[]} */
const pagesWanted = (pages) => [...new Set((Array.isArray(pages) ? pages : []).filter((p) => Number.isInteger(p) && p >= 0))].sort((a, b) => a - b);
/* R36: at most TRANSCRIBE_PAGES_MAX of them are rendered; R106: the rest are named, never dropped. */
/** @param {unknown} pages @returns {number[]} */
const pagesAsked = (pages) => pagesWanted(pages).slice(0, TRANSCRIBE_PAGES_MAX);

/* R36 (T44; N869; DEC-191 (4), (5); K2719): an asked page not sent, as `refused` names it: the renderer's refusal key
   (`pdf-pixels` R39) and, when its detail names one, the JPEG process. */
/** @param {number} page @param {PixelsRefusal | null} r @returns {PageRefusal} */
function refusalOf(page, r) {
  const reason = r && typeof r.reason === "string" && r.reason ? r.reason : "DECODE_FAILED";
  return { page, reason, ...(r && typeof r.process === "string" && r.process ? { process: r.process } : {}) };
}

/** R36: each asked page rendered by `pdf-pixels` with `decodeDct: true`, as `agent-worker` R72's `{page, media_type,
 *  data}`; a page the page renderer answers `NOT_A_PDF` for is rendered by its picture renderer instead, grey, its long
 *  edge at most TRANSCRIBE_PICTURE_EDGE (T43; N853b). A page either renderer refuses (or that throws), whose picture is
 *  not a PNG, or whose PNG is over TRANSCRIBE_IMAGE_MAX_BYTES is not sent and stays unread; (T44) each such page is
 *  answered in `refused` as `{page, reason, process?}`: the renderer's refusal, `DECODE_FAILED` for a renderer that
 *  throws or answers no PNG, `IMAGE_TOO_LARGE` for a PNG over the cap. One page is rendered at a time.
 *  @param {Uint8Array} bytes @param {unknown} pages @param {PageRenderer} [render] @param {PictureRenderer} [picture]
 *  @returns {Promise<RenderedPages>} */
export async function renderAsked(bytes, pages, render = renderPageToPixels, picture = renderPictureToPixels) {
  /** @type {SentPage[]} */
  const sent = [];
  /** @type {PageRefusal[]} */
  const refused = [];
  for (const page of pagesAsked(pages)) {
    /** @type {PageRendered | PictureRendered | PixelsRefusal | null} */
    let r;
    try { r = await render(bytes, page, { decodeDct: true }); } catch { r = null; }
    if (r && r.ok === false && r.reason === "NOT_A_PDF") {
      try { r = await picture(bytes, page, { maxEdge: TRANSCRIBE_PICTURE_EDGE, grey: true }); } catch { r = null; }
    }
    if (!r || r.ok !== true) { refused.push(refusalOf(page, r)); continue; }
    const png = r.mediaType !== PNG ? null : r.bytes instanceof Uint8Array ? r.bytes : r.bytes ? new Uint8Array(r.bytes) : null;
    if (!png || png.length === 0) { refused.push({ page, reason: "DECODE_FAILED" }); continue; }
    if (png.length > TRANSCRIBE_IMAGE_MAX_BYTES) { refused.push({ page, reason: "IMAGE_TOO_LARGE" }); continue; }
    sent.push({ page, media_type: PNG, data: base64(png) });
  }
  return { sent, refused };
}

/** R36: the pages `renderAsked` sends, alone.
 *  @param {Uint8Array} bytes @param {unknown} pages @param {PageRenderer} [render] @param {PictureRenderer} [picture]
 *  @returns {Promise<SentPage[]>} */
export async function renderPages(bytes, pages, render = renderPageToPixels, picture = renderPictureToPixels) {
  return (await renderAsked(bytes, pages, render, picture)).sent;
}

/** R36's AI path for one act of `member`, on this object: `transcribe({account, capture_sha, store, pages, use})`.
 *  `onSha` hears the capture's digest, so the act's id can carry it.
 *  @param {TranscribeHost} ctx @param {TranscribeEnv | null | undefined} env @param {AiPathParts} parts @returns {TranscribePath} */
function aiPath(ctx, env, { member, at, act, onSha, trace = null, memberRef = null }) {
  return async function transcribe({ account = null, capture_sha = null, pages = [] } = {}) {
    const w = env && env.AGENT_WORKER;
    if (!w || typeof w.fetch !== "function") return { ok: false, reason: "AGENT_WORKER_UNBOUND" };
    const sha = typeof capture_sha === "string" ? capture_sha : "";
    onSha(sha);
    /* R106: the pages asked, those beyond TRANSCRIBE_PAGES_MAX named and owed, never dropped */
    const wanted = pagesWanted(pages), beyond = wanted.slice(TRANSCRIBE_PAGES_MAX);
    /** @param {number[]} left @returns {boolean | null} */
    const owe = (left) => {
      if (!left.length || !/^[0-9a-f]{64}$/.test(sha)) return null;
      try { const r = pendingOf(unstated(ctx)).registerJob({ kind: "ocr", sha, detail: { pages: left, next_page: left[0] }, owed: left.length }); return r && r.ok === true; }
      catch { return false; }
    };
    /** @param {SentPage[]} sent @param {PageRefusal[]} refused */
    const stated = (sent, refused) => ({ asked: wanted, sent, ...(refused.length ? { refused } : {}) });
    const size = await sizeOf(ctx, sha);
    if (size === null) return { ok: false, reason: "EVIDENCE_ABSENT" };
    /* R106: a capture over the ceiling is not loaded into the request: every asked page is owed as a job row, and named */
    if (size > TRANSCRIBE_LOAD_MAX) {
      const owed = owe(wanted);
      return { ok: false, reason: "NO_PAGE_RENDERED", asked: wanted, sent: [], size, limit: TRANSCRIBE_LOAD_MAX,
               refused: wanted.map((page) => ({ page, reason: OWED })), owed: owed === true ? wanted : [] };
    }
    /* R106: the bytes by ranges of the capture, by its whole digest, whether it is held whole or in parts (acquisition's `readRange`) */
    const got = await readRange({ core: recordOf(ctx), provenance: provenanceOf(ctx) }, sha, 0, size).catch(() => null);
    const bytes = got instanceof Uint8Array && got.length ? got : null;
    if (!bytes) return { ok: false, reason: "EVIDENCE_ABSENT" };
    const { sent: rendered, refused: unrendered } = await renderAsked(bytes, pages);
    const refused = [...unrendered, ...beyond.map((page) => ({ page, reason: PAGES_MAX }))];
    const owedBeyond = owe(beyond) === true ? beyond : [];
    /* Nothing rendered: nothing is sent, and no account leaves the object; (T44) each asked page says why. */
    if (!rendered.length) return { ok: false, reason: "NO_PAGE_RENDERED", ...stated([], refused), owed: owedBeyond };
    /** @type {TranscribeAccount} */
    const a = account && typeof account === "object" ? account : {};
    /* agent-worker R6's wire shape: `accountFor`'s `key` named `secret` (R47, T47: a sign-in's held token as an API
       key's), the acting member, no suggestions; a project's account names its project. */
    const body = JSON.stringify({ capture_sha: sha, pages: rendered,
      account: { kind: a.kind, level: a.level, ...(a.level === "project" ? { project: a.project } : {}), secret: a.key,
                 member, suggestions: false } });
    let answer, status = null;
    try {
      const res = await w.fetch("https://agent-worker/transcribe", { method: "POST",
        headers: doorHeaders({ trace, memberRef }), body });
      status = Number.isInteger(res.status) ? res.status : null;
      answer = await res.json();
    } catch { return { ok: false, reason: "AGENT_WORKER_SILENT" }; }
    if (!answer || typeof answer !== "object" || Array.isArray(answer)) return { ok: false, reason: "AGENT_WORKER_SILENT" };
    /* R47 (T47; K3084; credentials R70): an answer refusing a sign-in's token has credentials drop the token it holds
       for the member whose sign-in served, as the ask and the draft do */
    tokenRefusal(aiAccountsOf(ctx), a)(answer);
    /* Whatever else it says, usage it carries is counted, in one transaction, under this act (D12). */
    if (answer.usage && typeof answer.usage === "object") {
      /** @type {UsageEntry} */
      const entry = { owner: ownerOf(a, member), member, use: USE, mode: USE,
        model: typeof answer.engine === "string" && answer.engine ? answer.engine : null, usage: answer.usage,
        calls: answer.calls, at, act: act() };
      try { recordOf(ctx).transact(() => aiUseOf(ctx).countUsage(entry)); } catch { /* refused: rolled back, nothing counted */ }
    }
    /* R106: a posted answer names the pages asked, sent and left unread (`unread`: the renderer's refusals and those beyond the cap), and
       the pages owed; it carries no `refused`, which is the NO_PAGE_RENDERED answer's (T44) */
    if (answer.ok === true) return { ...answer, asked: wanted, sent: rendered.map((p) => p.page), ...(refused.length ? { unread: refused } : {}), owed: owedBeyond };
    /* R36 (T46; N886; extraction R75): a refusal agent-worker answers is relayed with its own HTTP status, never read from
       the body alone, so extraction answers it as that refusal at that status. */
    return { ...answer, ok: false, reason: answer.reason ?? answer.code ?? null,
             ...(status !== null && status >= 400 ? { status } : {}) };
  };
}

/* R106: the capture's size, from the store's own record (held whole: its head; held in parts: the parts the register names), or null when
   none is held; nothing of its bytes is read */
/** @param {TranscribeHost} ctx @param {string} sha @returns {Promise<number | null>} */
async function sizeOf(ctx, sha) {
  if (!/^[0-9a-f]{64}$/.test(sha)) return null;
  try {
    const ev = recordOf(ctx).evidenceStore();
    const head = ev && typeof ev.head === "function" ? await ev.head(sha) : null;
    if (head && Number.isSafeInteger(Number(head.size))) return Number(head.size);
    /* the register's parts are provenance's to name (its R78): asked of provenance's own instance on this storage */
    const parts = provenanceOf(ctx).partsOf(sha);
    return Array.isArray(parts) && parts.length ? parts.reduce((n, p) => n + (Number(p.bytes) || 0), 0) : null;
  } catch { return null; }
}

/** R36: the transcriber, `{deployable(), keptAway({project, use}), transcription({member, project, at})}`. */
class Transcriber {
  /** @type {TranscribeHost} */
  #ctx;
  /** @type {TranscribeEnv | null | undefined} */
  #env;
  /** @param {TranscribeHost} ctx @param {TranscribeEnv | null | undefined} env */
  constructor(ctx, env) { this.#ctx = ctx; this.#env = env; }

  /* R40 (T46; N897 (2)): `ai-runs.partAdmitted("transcribe")`, the one gate, read at each call; anything that throws is
     not admitted. */
  /** @returns {Admission} */
  #admitted() {
    try {
      const said = aiRunsOf(this.#ctx, this.#env).partAdmitted(USE);
      return said && said.admitted === true ? { admitted: true, untested: said.untested ?? null } : { admitted: false, untested: null };
    } catch { return { admitted: false, untested: null }; }
  }

  /** @returns {boolean} */
  deployable() { return this.#admitted().admitted === true; }

  /** @param {KeptAwayAsk} [q] @returns {AccountsRefusal | null} */
  keptAway({ project = null, use = null } = {}) { return aiAccountsOf(this.#ctx).aiKeptAway({ project, use }); }

  /* The act's id is minted here at `at` and carries the capture's digest once the AI path is asked for it. */
  /** @param {TranscriptionAsk} [q] @returns {Transcription} */
  transcription({ member = null, project = null, at = null, trace = null, memberRef = null } = {}) {
    const instant = typeof at === "string" && at ? at : new Date().toISOString();
    let prefix = "";
    const act = () => `${USE}:${prefix}:${instant}`;
    const ctx = this.#ctx, aiUse = aiUseOf(ctx);
    /* R40 (T46; extraction R74): `untested`, the test-instance label when the part runs on the exception, else null */
    /** @type {Transcription} */
    const tx = { member, project, at: instant, accounts: aiAccountsOf(ctx), untested: this.#admitted().untested,
      useCheck: (q) => aiUse.useCheck(q),
      transcribe: aiPath(ctx, this.#env, { member, at: instant, act, trace, memberRef,
                          onSha: (sha) => { prefix = sha.slice(0, 16); } }) };
    Object.defineProperty(tx, "act", { get: act, enumerable: true });
    return tx;
  }
}

/* K61: one transcriber per storage. (T46; R40) A test's own set is ai-runs' (`assistantGateOf`'s, handed to ai-runs at
   its construction), never the transcriber's. */
/** @type {WeakMap<object, Transcriber>} */
const OF = new WeakMap();
/** R36: this object's transcriber.
 *  @param {TranscribeHost} ctx @param {TranscribeEnv | null} [env] @returns {TranscriberHandle} */
export function transcriberOf(ctx, env) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let t = OF.get(storage);
  if (!t) { t = new Transcriber(ctx, env); OF.set(storage, t); }
  return t;
}
