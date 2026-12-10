/* leg-earning over the modules it uses, each the real one (record-core, membership, promotion, provenance, content,
   extraction, entities, connections), on a real SQLite database (node:sqlite) standing in for a Durable Object's
   storage. What a later module registers (publication's fact `caseMember`) is a stand-in the test controls. An inquiry
   is created through promotion, and its legs are written by this module's one write (`writeBasis`, R12) as `inquiry`'s
   projection writes them (inquiry is a later module, P4). Every test drives `leg-earning` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { contentOf, legContentId } from "../../../src/content/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { legEarningOf } from "../../../src/leg-earning/index.mjs";
/** @import { LegEarningHost, BasisLegInput } from "../../../src/leg-earning/index.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Deps as ConnectionsDeps } from "../../../src/connections/index.mjs" */

/** A value node:sqlite stores or reads back. @typedef {null | number | bigint | string | Uint8Array} SqlCell */
/** A row as the stand-in storage answers it, column by column (a plain object): the providers' row kind, since the
 *  tables these modules make hold no BLOB column and node:sqlite hands their rows no Uint8Array.
 *  @typedef {{ readonly [column: string]: string | number | bigint | null }} FixtureRow */
/**
 * The stand-in storage's SQL: one statement run, its rows answered as an array; `undefined` is bound as null and a
 * boolean as 1 or 0.
 * @typedef {{ exec(q: string, ...args: unknown[]): FixtureRow[] }} FixtureSql
 */
/**
 * The node:sqlite stand-in for a Durable Object's storage.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db the database itself
 * @property {FixtureSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` inside a savepoint, rolled back when it throws
 */
/** A text-source chain a capture's reading carries: its steps, as the test writes them. @typedef {ReadonlyArray<object>} ChainSpec */
/**
 * `doc`'s options: `via` the route each capture was fetched by (none recorded when null or empty); `chain` the chain
 * each capture's reading carries (null for a reading with none, a function of the capture's index answering either or
 * undefined for no reading).
 * @typedef {{ via?: string | null | undefined, chain?: ChainSpec | null | undefined | ((i: number) => ChainSpec | null | undefined) }} DocOptions
 */
/** A capture `doc` registers. @typedef {{ path: string, text: string, sha: string }} DocCapture */
/** One leg `inquiryMd` writes. @typedef {{ target: string, role?: string | undefined, grade?: string | undefined, grade_axis?: string | undefined, grade_source?: string | undefined, ground?: string | undefined, author?: string | undefined, date?: string | undefined, note?: string | undefined, content_id?: string | undefined, status?: string | undefined }} LegSpec */
/** One reference `inquiryMd` writes. @typedef {{ target: string, rel?: string | undefined, status?: string | undefined, reason?: string | undefined }} RefSpec */
/** One ground `inquiryMd` writes. @typedef {{ ground: string, asserted_by: string, at: string }} GroundSpec */
/**
 * `inquiryMd`'s options; `history` is `[]` written as is, or the lines of `state_history`; `extra`, further front-matter
 * lines; `body`, the session log's lines.
 * @typedef {{ question?: string | undefined, legs?: LegSpec[] | undefined, refs?: RefSpec[] | null | undefined,
 *   state?: string | undefined, prior?: string | undefined, extra?: string[] | undefined, grounds?: GroundSpec[] | null | undefined,
 *   subject?: string | null | undefined, history?: string | string[] | undefined, disposition?: string | undefined,
 *   body?: string[] | undefined }} InquiryOptions
 */
/** `world().inquiry`'s options: `inquiryMd`'s, and `pkg`, members the promotion's package carries beside them. @typedef {InquiryOptions & { pkg?: { readonly [member: string]: unknown } | null | undefined }} InquiryWorldOptions */
/** A project's citation: a target, or a target with its status. @typedef {string | { target: string, status?: string | undefined }} ProjectCite */
/** `world`'s options. @typedef {{ caseMembers?: Set<string> | undefined, group?: string | undefined, caseFact?: boolean | undefined }} WorldOptions */

/** @param {string | Uint8Array} s @returns {string} the SHA-256 of text (its UTF-8) or bytes, lowercase hex */
export const sha = (s) => createHash("sha256").update(typeof s === "string" ? Buffer.from(s, "utf8") : s).digest("hex");
/** A binding as node:sqlite takes it: `undefined` as null, a boolean as 1 or 0; any other value it cannot bind is
 *  refused, as node:sqlite refuses it.
 *  @param {unknown} v @returns {SqlCell} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter");
};

/** @returns {FixtureStorage} a fresh in-memory storage */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {FixtureSql} */
  const sql = {
    exec(q, ...args) {
      const st = db.prepare(q);
      return st.columns().length
        ? st.all(...args.map(bind)).map((r) => /** @type {FixtureRow} the fixture's own rows, which hold no blob */ ({ ...r }))
        : (st.run(...args.map(bind)), []);
    },
  };
  return {
    db, sql,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** @param {string} id @returns {string} a member's viewer id */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:daemon";
export const NOW = "2026-09-28T01:00:00Z";

/** @param {WorldOptions} [options] */
export function world({ caseMembers = new Set(), group = "test-group", caseFact = true } = {}) {
  const st = storage();
  /** @type {LegEarningHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  const groupRef = { value: group };
  promotion.registerFact("producingGroup", "instance-setup", () => groupRef.value);
  if (caseFact) promotion.registerFact("caseMember", "publication", (/** @type {unknown} */ id) => typeof id === "string" && caseMembers.has(id));
  const prov = provenanceOf(host, { record, membership, promotion, now: () => clock.now });
  prov.migrate();
  const extraction = extractionOf(host, { record, membership, calibration: { onCalibration() { return { ok: true }; } } });
  extraction.migrate();
  extraction.joinPromotion(promotion);   /* a document's reading (and its text chain) lands through the promotion, R20 */
  const content = contentOf(host, { record, membership, provenance: prov, extraction, now: () => clock.now });
  content.migrate();
  const capture = {};   /* connections' link projection is not driven here */
  const entities = entitiesOf(host, { record, membership, provenance: prov, now: () => clock.now });
  entities.migrate();
  /* The real providers carry more than connections' dep facades name (K61); the facades describe only what it reads,
     so the wired-up providers are handed in as the Partial<Deps> the factory accepts, as connections' own fixture does. */
  const connections = connectionsOf(host, /** @type {Partial<ConnectionsDeps>} the real providers, as connections reads them */
    (/** @type {unknown} */ ({ record, membership, promotion, content, extraction, capture, entities })));
  connections.migrate();
  const k = legEarningOf(host, { record, membership, promotion, content, connections, entities, provenance: prov,
                                 now: () => clock.now });
  let n = 0;
  /** @param {string} q @param {...unknown} a @returns {FixtureRow[]} */
  const rows = (q, ...a) => st.sql.exec(q, ...a);
  /** @param {string} id @returns {string | null} `id`'s bundle.md, as the fixture's bundles hold it inline */
  const text = (id) => {
    const f = record.readFile(id, "bundle.md");
    return f && "text" in f ? f.text : null;
  };
  /** A promotion of `text` as `id`'s bundle.md over its head (or a creation).
   *  @param {string} id @param {string} md @param {string | null} [base] @param {{ readonly [member: string]: unknown } | null} [extra] */
  const promote = (id, md, base = undefined, extra = {}) => {
    const head = record.head(id);
    const b = base === undefined ? (head ? head.bundleSha : null) : base;
    return promotion.promote({ bundleId: id, base: b, snapKey: `k${++n}`, author: "member:alice",
      files: [{ path: "bundle.md", text: md }], meta: { object_type: "inquiry" }, ...(extra || {}) });
  };
  /** The legs of `id`'s current document written through R12's one write, as inquiry's projection (inquiry R12)
   *  writes them: each document leg's content row the one it names, else minted through content over the capture
   *  content's plan resolves, else none (R3's backfill reads it later). Answers `{content}` as the projection lists
   *  what it named or minted.
   *  @param {string} id */
  const legs = (id) => {
    const fm = parseFm(text(id)) || {};
    const basis = fm.basis;
    /** @type {Array<FrontMap | FrontValue[]>} */
    const found = [];
    if (Array.isArray(basis)) for (const l of basis) if (l && typeof l === "object") found.push(l);
    const plan = content.citationPlan(found);
    /** @type {Array<{ ord: number, target: string, content_id: string }>} */
    const projected = [];
    /** @type {BasisLegInput[]} */
    const rowsOut = found.map((l, i) => {
      /** @type {FrontMap} a leg's members (an array's, by index, as spreading it gives them) */
      const leg = Array.isArray(l) ? Object.fromEntries(l.map((v, j) => [String(j), v])) : l;
      /** @type {string | null} */
      let cid = null;
      const cp = plan.get(i);
      const target = leg.target;
      if (cp && cp.isInfo && typeof target === "string") {
        cid = legContentId(leg);
        if (!cid && cp.captureSha) {
          const m = content.mint({ bundleId: target, captureSha: cp.captureSha, extent: cp.extent, ctx: cp.ctx });
          if (m.ok) cid = m.content_id;
        }
        if (cid) projected.push({ ord: i, target, content_id: cid });
      }
      return { ...leg, ord: i, at: leg.date ?? null, content_id: cid };
    });
    const wrote = k.writeBasis(id, rowsOut);
    if (!wrote.ok) throw new Error(`fixture basis refused: ${JSON.stringify(wrote)}`);
    return projected.length ? { content: projected } : {};
  };
  const w = {
    st, host, record, membership, promotion, prov, extraction, content, entities, connections, k, clock, caseMembers, groupRef,
    /** @param {string} q @param {...unknown} a @returns {FixtureRow | null} */
    row: (q, ...a) => st.sql.exec(q, ...a)[0] ?? null,
    rows,
    /** @param {string} t @returns {SqlCell | undefined} */
    count: (t) => {
      const r = st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`)[0];
      if (!r) throw new TypeError(`Cannot read properties of undefined (reading 'n')`);
      return r.n;
    },
    /** An information bundle registering one capture per text, fetched directly from an address. `chain`, when given
     *  (a text-source chain, null for a reading with none, or a function of the capture's index answering either or
     *  undefined for no reading), gives each capture a reading carrying it, which extraction projects through the
     *  promotion (its R19, R20).
     *  @param {string} id @param {string[]} [texts] @param {DocOptions} [options] @returns {string[]} */
    doc(id, texts = ["the text of " + id], { via = "direct", chain = undefined } = {}) {
      /** @type {DocCapture[]} */
      const caps = texts.map((t, i) => ({ path: `snapshots/c${i}.txt`, text: t, sha: sha(t) }));
      const files = [{ path: "bundle.md", text: infoMd(id) }];
      for (const c of caps) files.push({ path: c.path, text: c.text });
      /** @param {number} i */
      const readingOf = (i) => {
        const ch = typeof chain === "function" ? chain(i) : chain;
        return ch === undefined ? null
          : { content_type: "meeting_calendar", reader_version: 1, found: false, at: "2026-09-27T00:00:00Z",
              entities: [], facts: {}, ...(ch === null ? {} : { text_source: ch }) };
      };
      files.push({ path: "data/provenance.json", text: JSON.stringify({ documents: caps.map((c, i) =>
        (readingOf(i) ? { ...provDoc(c), reading: readingOf(i) } : provDoc(c))) }, null, 2) });
      const r = promotion.promote({ bundleId: id, base: null, snapKey: `k${++n}`, author: "member:alice", files,
        meta: { object_type: "information" },
        register: caps.map((c) => ({ sha256: c.sha, path: c.path, encoding: "utf8", bytes: Buffer.byteLength(c.text) })) });
      if (!r.ok) throw new Error(`fixture doc refused: ${JSON.stringify(r).slice(0, 400)}`);
      if (via) for (const c of caps)
        prov.recordReceipt({ address: `https://example.org/${id}/${c.path}`, addressNorm: `example.org/${id}/${c.path}`,
                             captureSha: c.sha, retrieved: "2026-09-27T00:00:00Z", via });
      return caps.map((c) => c.sha);
    },
    /** An inquiry, created through promotion, its legs written by R12's one write as inquiry's projection writes them
     *  (`legs(id)`).
     *  @param {string} id @param {InquiryWorldOptions} [opts] */
    inquiry(id, opts = {}) {
      const r = promote(id, inquiryMd(id, opts), null, opts.pkg);
      if (!r.ok) throw new Error(`fixture inquiry refused: ${JSON.stringify(r).slice(0, 600)}`);
      return { ...r, ...legs(id) };
    },
    /** A promotion of an inquiry document, its legs then written as `legs(id)` writes them; the promotion's answer
     *  with the legs' `content`.
     *  @param {string} id @param {string} md */
    promoteInquiry(id, md) {
      const r = promote(id, md);
      return r.ok ? { ...r, ...legs(id) } : r;
    },
    legs,
    promote,
    text,
    /** @param {string} title @param {string} owner @param {ProjectCite[]} [cites] @returns {string} */
    project(title, owner, cites = []) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: `member:${owner}`, ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title, cites) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    /** @param {string} id @param {{ role?: string | undefined }} [options] @returns {void} */
    member(id, { role = "member" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
    },
    /** @param {string} id @param {string} [label] @returns {void} */
    entity(id, label = id) { st.sql.exec(`INSERT OR IGNORE INTO entities (entity_id, kind, label, at) VALUES (?, 'body', ?, ?)`, id, label, clock.now); },
    /** @param {string} capSha @param {string} bundleId @param {string} ref @param {string} entityId @param {string} grade @returns {void} */
    resolve(capSha, bundleId, ref, entityId, grade) {
      st.sql.exec(`INSERT OR REPLACE INTO resolutions (capture_sha, bundle_id, ref, entity_id, grade, method, established, at)
                   VALUES (?, ?, ?, ?, ?, 'test', ?, ?)`, capSha, bundleId, ref, entityId, grade,
                  grade === "A" || grade === "B" ? 1 : 0, clock.now);
    },
    /** @param {string} id @returns {FrontMap | null} */
    fm: (id) => parseFm(text(id)),
  };
  return w;
}

import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @param {string | null} t @returns {FrontMap | null} */
const parseFm = (t) => (t ? parseFrontmatter(t).data : null);

/** An inquiry document. `legs`: [{target, role?, grade?, grade_axis?, grade_source?, ground?, author?, date?, note?,
 *  content_id?}]; `refs` defaults to a confirmed `cites` entry per leg target.
 *  @param {string} id @param {InquiryOptions} [options] @returns {string} */
export function inquiryMd(id, { question = `Is ${id} answered?`, legs = [], refs = null, state = "open",
                               prior = "null", extra = [], grounds = null, subject = null, history = "[]",
                               disposition = '""', body = [] } = {}) {
  /** @type {RefSpec[]} */
  const references = refs ?? [...new Set(legs.map((l) => l.target))].map((t) => ({ target: t, rel: "cites" }));
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "${question}"`,
    `current_state: ${state}`, `prior_state: ${prior}`, `created: "2026-09-27T00:00:00Z"`,
    `last_updated: "2026-09-27T00:00:00Z"`, "group: test-group",
    ...(references.length
      ? ["references:", ...references.flatMap((r) => [`  - target: ${r.target}`, `    rel: ${r.rel || "cites"}`,
          `    status: ${r.status || "confirmed"}`, ...(r.reason ? [`    reason: "${r.reason}"`] : [])])]
      : ["references: []"]),
    ...(history === "[]" ? ["state_history: []"] : ["state_history:", ...history]),
    "surfaced_by: human", `disposition_reason: ${disposition}`,
    ...(subject ? [`subject_entity: ${subject}`] : []),
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
      ...(l.grade ? [`    grade: ${l.grade}`] : []), ...(l.grade_axis ? [`    grade_axis: ${l.grade_axis}`] : []),
      ...(l.grade_source ? [`    grade_source: ${l.grade_source}`] : []), ...(l.ground ? [`    ground: ${l.ground}`] : []),
      ...(l.author ? [`    author: ${l.author}`] : []), ...(l.date ? [`    date: ${l.date}`] : []),
      ...(l.content_id ? [`    content_id: ${l.content_id}`] : []), ...(l.note ? [`    note: "${l.note}"`] : []),
      ...(l.status ? [`    status: ${l.status}`] : [])])] : []),
    ...(grounds ? ["grounds:", ...grounds.flatMap((g) => [`  - ground: ${g.ground}`, `    asserted_by: ${g.asserted_by}`,
      `    at: "${g.at}"`])] : []),
    ...extra,
    "---", "", "## Question", "", question, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", ...body, "## Review Notes", ""].join("\n");
}

/** @param {string} id @returns {string} an information document */
export function infoMd(id) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@1", `title: "Document ${id}"`,
          "current_state: collected", "prior_state: null", `created: "2026-09-27T00:00:00Z"`,
          `last_updated: "2026-09-27T00:00:00Z"`, "references: []", "state_history: []", "criticality: supporting",
          "---", "", "## Summary", "", "A document.", ""].join("\n");
}

/** @param {string} title @param {ProjectCite[]} [cites] @returns {string} a project document citing `cites` */
export function projMd(title, cites = []) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          ...(cites.length ? ["references:", ...cites.flatMap((c) => [`  - target: ${typeof c === "string" ? c : c.target || String(c)}`, "    rel: cites",
            `    status: ${(typeof c === "string" ? undefined : c.status) || "confirmed"}`])] : ["references: []"]),
          "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");
}

/** A capture's entry in a bundle's `data/provenance.json`. @param {{ readonly path: string, readonly text: string, readonly sha: string }} c */
export function provDoc(c) {
  return {
    file: c.path, locator: `https://example.org/${c.path}`, retrieved: "2026-09-27T00:00:00Z",
    authority: "the publisher", authority_state: "determined", authority_basis: "named on the document",
    capture: { method: "acquire", grade: "B", actor_class: "session", sha256: c.sha, encoding: "utf8",
               bytes: Buffer.byteLength(c.text) },
    origin: { kind: "named_request" },
  };
}
