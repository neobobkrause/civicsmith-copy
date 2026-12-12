/* citation's test fixture: the module over the modules it uses, each the real one (record-core, membership, promotion,
   provenance, content, retrieval with its selections), on a real SQLite database (node:sqlite) standing in for a Durable
   Object's storage, built on retrieval's own fixture world. One provider is partly the test's: `inquiry`'s R13 earned registry answers what a test
   sets in `w.earned`; its R5 leg grammar and R4 roles are inquiry's own exports (the factory's default, the real
   registry, is tested apart). With `{inquiry: true}` the real `inquiry` is booted on the host first, so its check and
   leg projection (its R11, R12) join every promotion and R13 reads the projection back (`restingOn`, K2132). Every test drives
   `citation` at its interface. */
import { world as retrievalWorld, V, sha, provDoc, T0 } from "../retrieval/fixture.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { Citation, citationOf } from "../../../src/citation/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
import { BASIS_ROLES, checkLegExtentGrammar, inquiryOf } from "../../../src/inquiry/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
/** @import { World, Capture, TestStorage } from "../retrieval/fixture.mjs" */
/** @import { RetrievalDeps } from "../../../src/retrieval/index.mjs" */
/** @import { FindItem } from "../../../src/retrieval-browse/findin.mjs" */
/** @import { Content } from "../../../src/content/index.mjs" */
/** @import { Inquiry } from "../../../src/inquiry/index.mjs" */
/** @import { PromoteAccepted, PromoteIdempotent } from "../../../src/promotion/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { InquiryServices, EarnedGrade, Member } from "../../../src/citation/index.mjs" */

/** `world()`'s options: `inquiry` boots the real inquiry first; the rest are handed to retrieval's world.
 *  @typedef {{inquiry?: boolean, members?: string[], admins?: string[], now?: number, deps?: RetrievalDeps,
 *             before?: ((w: {readonly st: TestStorage, readonly [member: string]: unknown}) => void) | null}} WorldOptions */
/** `put`'s options: the captures the bundle registers, its author, its visibility and owner (a project's). @typedef {{captures?: Capture[], author?: string, visibility?: string | undefined, owner?: string | undefined}} PutOptions */
/** A file a promotion carries forward: inline text, or a blob by its reference. @typedef {{path: string, text: string} | {path: string, blobSha: string | null | undefined, bytes: number | undefined}} CarriedFile */
/**
 * `world()`'s answer: retrieval's world, with `content`, the booted `inquiryModule` (null unless asked), the earned
 * registry a test sets (`earned`) and the calls made of it (`earnedCalls`), the inquiry services handed to citation
 * (`inq`), the Citation (`cit`), and the helpers a test writes documents through.
 * @typedef {Omit<World, "project"> & {
 *   content: Content, inquiryModule: Inquiry | null, earned: {[target: string]: EarnedGrade}, earnedCalls: {subject: string | null, targets: Member[]}[],
 *   inq: InquiryServices, cit: Citation,
 *   put: (id: string | null, text: string, options?: PutOptions) => PromoteAccepted | PromoteIdempotent,
 *   revise: (id: string, text: string) => PromoteAccepted | PromoteIdempotent,
 *   info: (id: string, options?: {state?: string, captured?: boolean}) => string | null,
 *   inquiry: (id: string, extra?: string[]) => string,
 *   find: (id: string, term: string, options?: {pages?: {[capSha: string]: string[]}, viewer?: string}) => FindItem[],
 *   project: (title?: string, owner?: string, options?: {extra?: string[], body?: string, visibility?: string | undefined}) => string,
 *   select: (ids: string[], options?: {owner?: string, viewer?: string}) => Promise<string>,
 *   md: (id: string) => string,
 *   fm: (id: string) => FrontMap | null,
 *   snapshot: () => {[table: string]: string},
 *   withDocument: (id: string, text: string | null) => Citation}} CitationWorld */

export { V, sha, T0 };
export const NOW = Date.parse("2026-09-28T01:02:03Z");
export const STAMP = "2026-09-28T01:02:03Z";

/* A value handed on as it is, its kind left unstated where a provider's stated kind cannot yet carry it (ARCH, "A
   conversion leaves unstated what a provider cannot yet take"): inquiry takes its host as leg-earning's, which takes
   duties' `DutiesHost`, whose `SqlHandle` states rows without the `Uint8Array` record-core's `Row` (and node:sqlite)
   hands back. Waits on duties (as citation leaves it, index.mjs). */
/** @param v */
const unstated = (v) => v;

/** @param {WorldOptions} [opts] @returns {CitationWorld} */
export function world(opts = {}) {
  const rw = retrievalWorld({ members: ["ann", "vera", "ivy"], admins: ["adm"], ...opts });
  const { host, record, membership, promotion, prov, st } = rw;
  const content = contentOf(host, { record, membership, provenance: prov,
    /* With a booted inquiry its write judges a leg's part against the capture's reading (content R7): every capture is
       then read as three pages of its own text layer. */
    extraction: { readingOf: () => {
                    if (!opts.inquiry) return null;
                    return { chain: [{ step: "layer", tier: 1 }], pageCount: 3, reading: { page_boxes: null }, textContainer: null, captureFormat: null };
                  },
                  unitsOf: () => ({ units: [], state: null }), capturesReadFor: () => [],
                  onReading: () => ({ ok: true }) } });
  /* retrieval's world stands in `inquiry_basis` and `connections` with the columns its reads need; a booted inquiry
     makes the real ones (leg-earning's and connections' schemas), so the stand-ins go first. */
  if (opts.inquiry) rw.st.db.exec("DROP TABLE IF EXISTS inquiry_basis; DROP TABLE IF EXISTS connections;");
  /* inquiry takes promotion whole (its facts among it): the same instance retrieval's world made, as promotion states it
     (promotion keeps one per host, K61). */
  const booted = opts.inquiry
    ? inquiryOf(unstated(host), { record, membership, promotion: promotionOf(host, { record, membership }), content, provenance: prov, retrieval: rw.retrieval })
    : null;
  /* inquiry's own lazy services and schemas, made and migrated now as the plane's boot does (plane R3), so the tables its
     check and projection read and write exist. */
  if (booted) { booted.connections.migrate(); booted.migrate(); }
  /* inquiry's services as citation is handed them: the registry answers what a test sets in `w.earned` (read when asked). */
  /** @type {InquiryServices} */
  const inq = {
    earned: (subject, targets) => {
      w.earnedCalls.push({ subject, targets: [...targets] });
      /** @type {{[target: string]: EarnedGrade}} */
      const connection = {};
      for (const t of targets) { const e = w.earned[String(t)]; if (e) connection[String(t)] = e; }
      return { subject_entity: subject, earned: { connection } };
    },
    checkLegExtentGrammar, BASIS_ROLES,
  };
  if (booted) inq.restingOn = (t) => booted.restingOn(t);
  /* promotion is the host's one instance, which retrieval's world made (`promotionOf` answers it again). */
  const cit = citationOf(host, { record, membership, content, retrieval: rw.retrieval,
                                 provenance: prov, inquiry: inq, now: () => NOW });
  let n = 0;
  const key = () => `c${++n}`;
  /** @param {string} id @returns {string} `bundle.md` as `id` holds it now (inline, as every `bundle.md` is) */
  const bundleMd = (id) => {
    const f = record.readFile(id, "bundle.md");
    if (!f || !("text" in f)) throw new TypeError(`Cannot read properties of ${f === null ? "null" : "a blob"} (reading 'text')`);
    return f.text;
  };
  /** @type {CitationWorld} */
  const w = {
    ...rw,
    content,
    /* The booted inquiry itself, for a test that registers with it (its R62, `onMachinePassage`). */
    inquiryModule: booted,
    earned: {},                // target → {grade, why}: what inquiry's registry earns for a leg
    earnedCalls: [],
    inq,
    cit,
    /** A bundle promoted from its whole `bundle.md` text, with the captures it registers. */
    put(id, text, { captures = [], author = "member:ann", visibility, owner } = {}) {
      const files = [{ path: "bundle.md", text }];
      for (const c of captures) files.push({ path: c.path, text: c.text });
      if (captures.length)
        files.push({ path: "data/provenance.json", text: JSON.stringify({ documents: captures.map(provDoc) }, null, 2) });
      const head = id ? record.head(id) : null;
      const r = promotion.promote({ ...(id ? { bundleId: id } : {}), base: head ? head.bundleSha : null, snapKey: key(),
        author, files, meta: {}, ...(owner ? { ownerMemberId: owner } : {}), ...(visibility ? { visibility } : {}),
        register: captures.map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
      if (!r.ok) throw new Error(`fixture promote refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** A revision of `id`'s `bundle.md` to `text`, every other live file carried. */
    revise(id, text) {
      /** @type {CarriedFile[]} */
      const files = [{ path: "bundle.md", text }];
      for (const path of record.livePaths(id) ?? []) if (path !== "bundle.md") {
        const f = record.readFile(id, path);
        const inline = f && "text" in f && typeof f.text === "string" ? f : null;
        files.push(inline ? { path, text: inline.text }
                          : { path, blobSha: f && "blobSha" in f ? f.blobSha : undefined, bytes: f && "bytes" in f ? f.bytes : undefined });
      }
      const head = record.head(id);
      if (!head) throw new TypeError("Cannot read properties of null (reading 'bundleSha')");
      const r = promotion.promote({ bundleId: id, base: head.bundleSha, snapKey: key(), author: "member:ann", files, meta: {} });
      if (!r.ok) throw new Error(`fixture revise refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r;
    },
    /** An information bundle holding one capture (so `content.captureFor` answers it); its capture sha. */
    info(id, { state = "collected", captured = true } = {}) {
      const c = { path: "snapshots/a.txt", text: `the bytes of ${id}`, sha: sha(`the bytes of ${id}`) };
      w.put(id, docMd(id, "information", state), { captures: captured ? [c] : [] });
      return captured ? c.sha : null;
    },
    inquiry(id, extra = []) { w.put(id, inqMd(id, extra)); return id; },
    /** What retrieval's "Find in this" answers for `term` over `id`'s captures (R73, kind `term`), as `viewer` sees it:
     *  each capture's text written as one indexed unit per page first (extraction's index, retrieval's fixture). */
    find(id, term, { pages = {}, viewer = V("ann") } = {}) {
      for (const [capSha, texts] of Object.entries(pages)) texts.forEach((t, i) => w.unit(capSha, id, i, t));
      const r = w.retrieval.findIn({ scope: { ids: [id] }, kinds: ["term"], term, viewer });
      if (!r.ok) throw new Error(`fixture find refused: ${JSON.stringify(r).slice(0, 400)}`);
      const first = r.kinds[0];
      if (!first) throw new TypeError("Cannot read properties of undefined (reading 'items')");
      return first.items;
    },
    /** A project owned by `owner` (joined), hidden unless `visibility` says otherwise. */
    project(title = "The case", owner = "ann", { extra = [], body = "", visibility } = {}) {
      return w.put(null, projMd(title, extra, body), { author: V(owner), owner, visibility }).bundleId;
    },
    /** An enumerated selection of `ids`, owned by `owner`, made through `viewer`. */
    async select(ids, { owner = "o", viewer = V("ann") } = {}) {
      const s = await w.retrieval.selectionCreate({ owner, viewer, ids });
      if (!s.ok) throw new Error(`fixture select refused: ${JSON.stringify(s)}`);
      return s.handle;
    },
    md: (id) => bundleMd(id),
    fm: (id) => parseFrontmatter(bundleMd(id)).data,
    /** Every table's rows, for "nothing was written" and "only these tables moved". */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of [...st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '%fts%' ORDER BY name`)])
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM "${name}"`)]);
      return out;
    },
    /** A Citation over the same modules whose record answers `bundle.md` as `text` for `id` (a document shape the
     *  write path would not have admitted). */
    withDocument(id, text) {
      const rec = new Proxy(record, { get(t, k) {
        if (k === "readFile") return (/** @type {string} */ b, /** @type {string} */ p) => (b === id && p === "bundle.md" ? (text === null ? null : { text, sha256: sha(text ?? "") }) : t.readFile(b, p));
        const v = Reflect.get(t, k); return typeof v === "function" ? v.bind(t) : v;
      } });
      return new Citation({ record: rec, membership, promotion, content: w.content, retrieval: w.retrieval,
                            provenance: prov, inquiry: w.inq, now: () => NOW });
    },
  };
  return w;
}

/** @param {string} id @param {string} type @param {string} [state] @param {string[]} [extra] @returns {string} */
export function docMd(id, type, state = "collected", extra = []) {
  return ["---", `id: ${id}`, `object_type: ${type}`, `schema: ${type}@1`, `title: "Document ${id}"`,
          `current_state: ${state}`, "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`,
          "group: test-group", "references: []", "state_history: []", "criticality: supporting", ...extra,
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} id @param {string[]} [extra] @returns {string} */
export function inqMd(id, extra = []) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "Question ${id}"`,
          "current_state: open", "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`, "group: test-group",
          "surfaced_by: human", "references: []", "state_history: []", ...extra, "---", "",
          "## Question", "", `What happened in ${id}?`, "", "## Session Log", "", "## Review Notes", ""].join("\n");
}

/** @param {string} title @param {string[]} [extra] @param {string} [body] @returns {string} */
export function projMd(title, extra = [], body = "") {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`, "group: test-group", "references: []",
          "state_history: []", ...extra, "---", "", "## Objective", "", "Find out.", body, ""].join("\n");
}

/** @param {string} id @param {string} state @returns {string} */
export function biasMd(id, state) {
  return ["---", `id: ${id}`, "object_type: bias", "schema: bias@1", 'title: "House lens"', `current_state: ${state}`,
          "prior_state: null", `created: "${T0}"`, `last_updated: "${T0}"`, "group: test-group",
          "references: []", "state_history: []", "statements: []", "---", "", "## Statements", "", "The lens.", ""].join("\n");
}
