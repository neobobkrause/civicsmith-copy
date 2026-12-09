/* link-sweep — the link sweep (requirements: `build/requirements/link-sweep.md`, R1–R12; K1019, K1036, K1044, K1094,
 * K1122, K1129; Intake Doctrine §4, §6, §9). Moved from `monitoring/sweep.mjs` with N506 (K1159), no meaning changed.
 *
 * A ratified sweep is named standing intent: on its cadence the daemon reads its seed pages, follows one hop to the
 * links on them that its match admits, all within its scope and its budget, and files each document it brings in as
 * its own Information bundle at `collected`, never higher. Who may write a sweep is fenced at the write (R3); what
 * reaches members is derived on read (R9, R11). The daemon it runs under is `monitoring`'s, reached only through its
 * `sweepHost()` (monitoring R65): the pause (its R30), the idempotence key (its R21), the re-entrance guard (its R22),
 * the rank (its R19's rule) and the landing it shares with the named requests (its R28), so a sweep and a tick share
 * one of each. */

import { stampInstant } from "../record-core/index.mjs";
import { isMachineIdentity, createSha256, OBJECT_TYPES } from "../record-grammar/index.mjs";
import { MONITOR_AUTHOR, MONITOR_VIEWER, MONITOR_CADENCE_MS } from "../monitoring/index.mjs";
import { normalizeAddress } from "../subresources.mjs";
import { listFormats, detectFormat } from "../formats.mjs";
import { SWEEP_CADENCES, sweepRefusal } from "./checks.mjs";
import { compileTerm, inScope, isCut } from "./sweep-match.mjs";
import { sweepGrammar } from "./checks.mjs";
import { migrateLinkSweep } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlHandle, SqlValue, Row } from "../record-core/index.mjs" */
/** @import { Membership, ViewerGate } from "../membership/index.mjs" */
/** @import { promotionOf, StepContext } from "../promotion/index.mjs" */
/** @import { ObservationLog } from "../observation-log/index.mjs" */
/** @import { ProjectStage } from "../project-stage/index.mjs" */
/** @import { CaptureRequests, SweepCheck } from "../capture-requests/index.mjs" */
/** @import { CaptureDocument } from "../acquisition/index.mjs" */
/** @import { SweepBudget, SweepRefusal } from "./checks.mjs" */

/* ------------------------------------------------------------------ the kinds this module reads and answers */

/** An object as a guard here reads it, each member not yet read. @typedef {{readonly [key: string]: unknown}} Obj */
/** A value as JSON carries it, as this module parses a file or its own row. @typedef {string | number | boolean | null | JsonList | JsonObject} Json */
/** A list as JSON carries it. @typedef {readonly Json[]} JsonList */
/** An object as JSON carries it. @typedef {{readonly [key: string]: Json}} JsonObject */
/** R1: one entry of a `data/gathering.json`'s `sweeps[]` as the file holds it: an object with a text `id`, the rest
 *  as written (C-18.5 judged it at the write, R2). @typedef {JsonObject & {readonly id: string}} HeldSweep */
/** R1, R4: a held sweep a run can read: its sources, its seeds, a cadence R1 names and a whole-number budget.
 *  @typedef {HeldSweep & {readonly sources: JsonList, readonly seeds: JsonList, readonly cadence: string, readonly budget: SweepBudget}} RunnableSweep */
/** R6: one link a capture holds: its absolute address, and its text (none for a sitemap entry). @typedef {{address: string, text: string}} Link */
/** R6: a tag's inner text, the opening tag, and where its closing tag ends. @typedef {{inner: string, tag: string, end: number}} Span */
/** One sweep the record holds: its full name (`<bundle>#<id>`), its bundle, its entry and its file's `daemon` block.
 *  @typedef {{name: string, bundle: string, sweep: HeldSweep, daemon: JsonObject}} Swept */
/** R4: a sweep due to run, and since when. @typedef {{name: string, bundle: string, sweep: RunnableSweep, daemon: JsonObject, due_at: number}} Due */
/** R8: a sweep's backlog (capture R82's count, as capture answers it), its limit, and whether it holds the sweep.
 *  @typedef {{backlog: unknown, limit: number | null, held: boolean}} Hold */
/** R4: one sweep's standing: due or not, why not (`code`, `why`), when due, its next run, and its hold.
 *  @typedef {Hold & {due: boolean, code?: string, why?: string, due_at: number, next: number | null}} Standing */
/** R8: a run's yield anomaly against the runs before it. @typedef {{kind: string, filed: number, median: number | null}} Anomaly */
/** R4: one sweep a tick ran: its run's number, what it fetched and filed, and its anomaly or note when it has one.
 *  @typedef {{sweep: string, seq: SqlValue | undefined, fetched: number, filed: number, anomaly?: Anomaly, note?: string}} RanLine */
/** R5: one seed's line in a run's detail. Its `target`, `reason` and `reachability` are capture's answers as they came.
 *  @typedef {{seed: Json, outcome: string, sha?: string, file?: string | null, why?: string, unread?: string, target?: unknown,
 *             reason?: unknown, reachability?: unknown}} SeedLine */
/** R6: a redirect out of scope: the address fetched and capture's target. @typedef {{address: Json, target: unknown}} Redirect */
/**
 * R5–R8: what one run records in its `sweep_runs` row's `detail`.
 * @typedef {Object} RunDetail
 * @property {SeedLine[]} seeds
 * @property {number} candidates
 * @property {number} matched
 * @property {Array<{address: string, bundle: unknown}>} documents each landed document and the bundle monitoring filed it in
 * @property {{already_swept: number, already_held: number, budget_spent: number}} skipped
 * @property {Array<{address: string, format: string}>} excluded
 * @property {Array<{address: string, reason: unknown, detail?: unknown}>} failed
 * @property {Redirect[]} redirected
 * @property {number} cut
 * @property {{per_run: number, requests: number}} budget
 * @property {string} [note]
 */
/** A run's `detail` as its row holds it, read back (written here by `#run`; an unreadable one reads as none).
 *  @typedef {{readonly seeds?: readonly SeedLine[], readonly redirected?: readonly Redirect[], readonly [field: string]: unknown}} StoredDetail */
/** R9: one run as a read shows it: its detail, then its row's figures. @typedef {StoredDetail & {seq: number, at: SqlValue | undefined, filed: number, fetched: number, anomaly: Anomaly | null}} Run */
/** R13, R14: a `data/gathering.json` as monitoring's one writer hands it to be changed (its R77): of it this module
 *  reads and writes `sweeps` alone. @typedef {{sweeps?: unknown}} GatheringFile */
/** R5's look written to the observation log. @typedef {{state: string, governed?: boolean, ref?: unknown, detail: string}} Look */
/** R9: one sweep as a read shows it: its definition as quoted data, its ratification, its schedule, its hold and its
 *  last runs. @typedef {{sweep: string, bundle: string, id: string, definition: string, ratified: boolean, ratified_by: unknown,
 *  ratified_at: unknown, due: boolean, why?: string, next: string | null, held: string | null, backlog: unknown,
 *  backlog_limit: number | null, silent: boolean, runs: Run[]}} SweepRead */
/** R11: what one condition's `detail` carries, by its kind. @typedef {{backlog: unknown, limit: number | null}} HeldDetail */
/** @typedef {{filed: number, median: number | null}} AnomalyDetail */
/** @typedef {{seeds: Array<{seed: Json, reachability: unknown}>}} UnreachableDetail */
/** @typedef {{redirects: readonly Redirect[]}} RedirectDetail */
/** @typedef {{runs: number}} SilentDetail */
/** R11: one condition that needs a member's look: the sweep, its kind, since when, and its detail.
 *  @typedef {{sweep: string, kind: "sweep-held-backlog", since: unknown, detail: HeldDetail}
 *          | {sweep: string, kind: "sweep-yield-anomaly", since: unknown, detail: AnomalyDetail}
 *          | {sweep: string, kind: "sweep-seed-unreachable", since: unknown, detail: UnreachableDetail}
 *          | {sweep: string, kind: "sweep-redirect-out-of-scope", since: unknown, detail: RedirectDetail}
 *          | {sweep: string, kind: "sweep-silent", since: unknown, detail: SilentDetail}} SweepCondition */
/** The promotion instance `promotionOf` answers. @typedef {ReturnType<typeof promotionOf>} Promotion */
/**
 * What the sweep is handed (`index.mjs`): each module's instance on this host, or a test's own; the later services as
 * functions that reach them on first use.
 * @typedef {Object} LinkSweepDeps
 * @property {{readonly sql: SqlHandle}} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Promotion} promotion
 * @property {(() => number) | null} now the instance clock in milliseconds; null for `Date.now`
 * @property capture capture's instance, reached on first use (`acquire`, `heldCount`, `sourceReachability`); its kind waits on capture's conversion
 * @property {() => ObservationLog} observationLog
 * @property {() => ProjectStage} projectStage
 * @property {() => CaptureRequests} captureRequests
 * @property monitoring monitoring's instance, reached on first use (`sweepHost`, `registerSweep`); its kind waits on monitoring's conversion
 */

/** @type {(v: unknown) => v is Obj} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** A list as a guard here reads it, each element not yet read. @typedef {readonly unknown[]} List */
/** @type {(v: unknown) => v is List} */
const isList = (v) => Array.isArray(v);
/** Whether `v` is JSON throughout, walked without recursion (what `JSON.parse` answers always is).
 *  @type {(v: unknown) => v is Json} */
const isJson = (v) => {
  /** @type {unknown[]} */
  const stack = [v];
  while (stack.length) {
    const x = stack.pop();
    if (x === null || typeof x === "string" || typeof x === "number" || typeof x === "boolean") continue;
    if (isList(x)) { for (const y of x) stack.push(y); continue; }
    if (!isObj(x)) return false;
    for (const y of Object.values(x)) stack.push(y);
  }
  return true;
};
/** What a caught value says: its message when it carries one, else itself, in words. @param {unknown} e @returns {string} */
const failureOf = (e) => String((typeof e === "object" || typeof e === "function") && e !== null && "message" in e && e.message || e);

/** The name this module registers under (monitoring R66; capture-requests R45). */
export const LINK_SWEEP_MODULE = "link-sweep";

/** R4: the most sweeps one tick runs; R9: the runs a read shows; R8's figures. */
export const SWEEP_TICK_BATCH = 5;
export const SWEEP_RUNS_SHOWN = 20;
export const ANOMALY_MIN_RUNS = 4, ANOMALY_WINDOW = 8, ANOMALY_FACTOR = 3, ANOMALY_FLOOR = 5, ANOMALY_DRY_MEDIAN = 2;
export const SILENT_RUNS = 4;
/** R5: the deeming actor a sweep's fetches name (the daemon's own author, monitoring's), and the purpose they state. */
export const SWEEP_ACTOR = MONITOR_AUTHOR;
export const SWEEP_PURPOSE = "sweep";
/** R11: the five kinds of what reaches members. */
export const SWEEP_CONDITION_KINDS = Object.freeze(["sweep-held-backlog", "sweep-yield-anomaly", "sweep-seed-unreachable",
                                                    "sweep-redirect-out-of-scope", "sweep-silent"]);
/** R1, R4: each cadence's interval (monitoring R14's). @type {Readonly<{[cadence: string]: number}>} */
const INTERVAL = Object.freeze({ daily: MONITOR_CADENCE_MS.daily, weekly: MONITOR_CADENCE_MS.weekly, monthly: MONITOR_CADENCE_MS.monthly });
/** R4: the consumer the sweep's claims and re-entrance are kept under (monitoring R21, R22), and its epoch's life. */
export const SWEEP_CONSUMER = "gathering-sweep";
const GJ = "data/gathering.json";

/** A file's text parsed, when it is a JSON object; else null. @param {unknown} t @returns {JsonObject | null} */
const parse = (t) => { try { const g = typeof t === "string" ? JSON.parse(t) : null; return isObj(g) && isJson(g) ? g : null; } catch { return null; } };
/** R1: the sweeps a parsed `data/gathering.json` holds, each an object with a text id. @param {JsonObject | null} g @returns {HeldSweep[]} */
const sweepsOf = (g) => (g && isList(g.sweeps) ? g.sweeps.filter(isHeldSweep) : []);
/** @type {(s: unknown) => s is HeldSweep} */
const isHeldSweep = (s) => isObj(s) && typeof s.id === "string" && isJson(s);
/** A value's canonical text: object keys sorted, so two equal sweeps read the same. @param {Json | undefined} v @returns {string} */
const canon = (v) => (isList(v) ? `[${v.map(canon).join(",")}]` : isObj(v) ? canonFields(v, null) : JSON.stringify(v ?? null));
/** An object's canonical text; with `ratified` given, as the object would read with that `ratified` (R3: a sweep
 *  stopped and nothing else changed). @param {JsonObject} o @param {boolean | null} ratified @returns {string} */
const canonFields = (o, ratified) => {
  const keys = Object.keys(o);
  if (ratified !== null && !keys.includes("ratified")) keys.push("ratified");
  return `{${keys.sort().map((k) => `${JSON.stringify(k)}:${ratified !== null && k === "ratified" ? canon(ratified) : canon(o[k])}`).join(",")}}`;
};
/** @param {readonly number[]} xs @returns {number | null} */
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), h = s.length >> 1;
  return s.length % 2 ? Number(s[h]) : (Number(s[h - 1]) + Number(s[h])) / 2; };
/** @type {(s: unknown) => s is RunnableSweep} */
const runnable = (s) => isHeldSweep(s) && isList(s.sources) && s.sources.length > 0 && isList(s.seeds) && typeof s.cadence === "string" && SWEEP_CADENCES.includes(s.cadence)
  && isObj(s.budget) && Number.isInteger(s.budget.per_run) && Number.isInteger(s.budget.backlog);
const ENTITY = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", "\""], ["apos", "'"], ["nbsp", " "]]);
/** @type {(m: string, e: string) => string} */
const entity = (m, e) => {
  if (e[0] !== "#") return ENTITY.get(e.toLowerCase()) ?? m;
  const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  try { return String.fromCodePoint(n); } catch { return m; }
};
/** A member of an object as `v[k]` reads it; none for anything else. @param {unknown} v @param {string} k @returns {unknown} */
const memberOf = (v, k) => (isObj(v) ? v[k] : undefined);
/** The sweeps by id, a later one with the same id taking the earlier's place. @param {readonly HeldSweep[]} list @returns {Map<string, HeldSweep>} */
const byId = (list) => {
  const m = new Map(/** @type {Array<[string, HeldSweep]>} */ ([]));
  for (const s of list) m.set(s.id, s);
  return m;
};
/** @param {unknown} t @returns {string} */
const decode = (t) => String(t).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,6});/gi, entity);
/** @param {unknown} t @returns {string} */
const strip = (t) => decode(String(t).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
/** @param {string} u @returns {string} */
const decodedAddress = (u) => { try { return decodeURI(u); } catch { return u; } };

/** R6: the links in one seed capture, read from its own bytes: HTML anchors with their text, feed items with their
 *  titles, sitemap entries (address only), each resolved against `base`, in document order. One pass with `indexOf`,
 *  each closing tag found at most once, so the read is linear in the page.
 *  @param {unknown} text the capture's text
 *  @param {string | URL} [base] the address each link is resolved against
 *  @returns {Link[]} */
export function linksOf(text, base) {
  const src = String(text || ""), low = src.toLowerCase();
  /** @type {Link[]} */
  const out = [];
  /** @param {string} h @returns {string | null} */
  const abs = (h) => { try { const u = new URL(decode(h.trim()), base); return u.protocol === "https:" || u.protocol === "http:" ? u.href : null; } catch { return null; } };
  /** @param {string} open @param {string} close @param {number} from @param {number} limit @returns {Span | null} */
  const between = (open, close, from, limit) => {
    const a = low.indexOf(open, from);
    if (a < 0 || (limit >= 0 && a > limit)) return null;
    const s = low.indexOf(">", a);
    const b = s < 0 ? -1 : low.indexOf(close, s);
    return b < 0 ? null : { inner: src.slice(s + 1, b), tag: src.slice(a, s + 1), end: b + close.length };
  };
  /** @param {string} tag @param {string} name */
  const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag); return m ? m[1] ?? m[2] ?? m[3] : null; };
  if (/<(urlset|sitemapindex)\b/.test(low)) {
    /** @type {Span | null} */
    let x;
    for (let p = 0; (x = between("<loc", "</loc>", p, -1)); p = x.end) { const a = abs(strip(x.inner)); if (a) out.push({ address: a, text: "" }); }
    return out;
  }
  if (/<(rss|feed|rdf:rdf)\b/.test(low)) {
    /** @type {[string, string]} */
    const item = low.includes("<item") ? ["<item", "</item>"] : ["<entry", "</entry>"];
    /** @type {Span | null} */
    let x;
    for (let p = 0; (x = between(item[0], item[1], p, -1)); p = x.end) {
      const body = x.inner, bl = body.toLowerCase();
      const t = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(body.slice(0, 65536));
      /** @type {string | null | undefined} */
      let href = null;
      const l = bl.indexOf("<link");
      if (l >= 0) { const e = bl.indexOf(">", l); const tag = body.slice(l, e + 1); href = attr(tag, "href");
        if (!href) { const c = bl.indexOf("</link>", e); href = c > e ? strip(body.slice(e + 1, c)) : null; } }
      const a = href ? abs(href) : null;
      if (a) out.push({ address: a, text: t ? strip((t[1] ?? "").replace(/^<!\[CDATA\[|\]\]>$/g, "")) : "" });
    }
    return out;
  }
  let close = -1;   // the next "</a" at or after the current tag, -2 once none remains
  for (let p = 0; ;) {
    const a = low.indexOf("<a", p);
    if (a < 0) break;
    const s = low.indexOf(">", a);
    if (s < 0) break;
    p = s + 1;
    if (!/[\s>]/.test(low[a + 2] || "")) continue;
    const href = attr(src.slice(a, s + 1), "href");
    const target = href ? abs(href) : null;
    if (!target) continue;
    if (close !== -2 && close < s) { close = low.indexOf("</a", s); if (close < 0) close = -2; }
    const next = low.indexOf("<a", s);
    let end = Math.min(close >= 0 ? close : src.length, s + 1 + 16384);
    if (next >= 0 && next < end) end = next;
    out.push({ address: target, text: strip(src.slice(s + 1, end)) });
  }
  return out;
}

export class LinkSweep {
  /** @type {LinkSweepDeps} */
  #d;
  #host = null; #scopeRegistered = false;
  /** `d` holds what the sweep uses, each reached through its factory on the same host unless given (`index.mjs`):
   *  `storage`, `record`, `membership`, `promotion`, `capture`, `observationLog`, `projectStage`, `monitoring`,
   *  `captureRequests`, and `now`, the instance clock in milliseconds.
   *  @param {LinkSweepDeps} d */
  constructor(d) {
    this.#d = d;
    /** @type {SqlHandle} */
    this.sql = d.storage.sql;
    /** @type {RecordCore} */
    this.record = d.record;
    /** @type {Membership} */
    this.membership = d.membership;
    /** @type {Promotion} */
    this.promotion = d.promotion;
    /** @type {() => number} the instance clock in milliseconds */
    this.now = typeof d.now === "function" ? d.now : () => Date.now();
    /** monitoring's answer to this module's registration (its R66), which `linkSweepOf` sets at creation; declared here,
     *  not assigned, so the instance holds it only once it is set. @type {unknown} */
    this.registration;
  }
  get capture() { return this.#d.capture(); }
  get observationLog() { return this.#d.observationLog(); }
  get projectStage() { return this.#d.projectStage(); }
  get monitoring() { return this.#d.monitoring(); }
  /** monitoring R65: the services the sweep runs under, asked once. */
  get host() { return this.#host ||= this.monitoring.sweepHost(); }
  /** @param {string} q @param {unknown[]} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {unknown[]} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }

  migrate() { migrateLinkSweep(this.sql); }

  /** R12 (K1099, K1122; capture-requests R45): register, once, with capture-requests the scope check its drain asks,
   *  under this module's name. A registration that is refused or throws is asked again on the next sweep service,
   *  never held as done; one already held by this module (`LISTENER_DECLARED` naming it) is done. */
  registerSweepScope() {
    if (this.#scopeRegistered) return true;
    try {
      const cr = this.#d.captureRequests();
      /** @type {SweepCheck} */
      const check = (a) => this.scopeCheck(a || {});
      const r = cr && typeof cr.registerSweepScope === "function"
        ? cr.registerSweepScope(LINK_SWEEP_MODULE, check) : null;
      this.#scopeRegistered = !!(r && (r.ok === true || (r.reason === "LISTENER_DECLARED" && r.module === LINK_SWEEP_MODULE)));
    } catch { this.#scopeRegistered = false; }
    return this.#scopeRegistered;
  }

  /** R1–R3, R9 (monitoring R66): this module's share of C-18.5, the fence and the slate, handed to monitoring once at
   *  composition. Answers monitoring's answer: `{ok: true}`, or its refusal (a second registration). */
  registerWithMonitoring() {
    return this.monitoring.registerSweep(LINK_SWEEP_MODULE, {
      grammar: (/** @type {unknown} */ entry, /** @type {unknown} */ ids) => sweepGrammar(entry, ids),
      fence: (/** @type {StepContext} */ c, /** @type {unknown} */ nextText) => this.sweepFence(c, nextText),
      dueForSlate: (/** @type {number} */ nowMs, /** @type {(bundle: string) => unknown} */ sees) => this.dueForSlate(nowMs, sees) });
  }

  /* ================================================================== *
   * The fence (R3) and the ratifier
   * ================================================================== */

  /** R3: a non-replay promotion carrying `data/gathering.json`, fenced against the file it replaces. A non-member who
   *  adds, removes or changes a sweep (other than setting `ratified` to `false`) is refused `SWEEP_NOT_A_MEMBER`; a
   *  non-owner of the bundle's project who sets `ratified` to `true` or changes a sweep ratified before or after is
   *  refused `SWEEP_RATIFY_NOT_AN_OWNER`. Null when admitted. Asked by monitoring R27 after the grammar admits the file
   *  (monitoring R66).
   *  @param {StepContext} c the promotion's step argument @param {unknown} nextText the file promoted
   *  @returns {SweepRefusal | null} */
  sweepFence(c, nextText) {
    const prev = parse((() => { const f = this.record.readFile(c.bundleId, GJ); return f && "text" in f ? f.text : null; })());
    const before = byId(sweepsOf(prev)), after = byId(sweepsOf(parse(nextText)));
    /** @type {Array<{id: string, ratified: boolean}>} */
    const touched = [];
    for (const id of new Set([...before.keys(), ...after.keys()])) {
      const p = before.get(id), n = after.get(id);
      if (p && n && canon(p) === canon(n)) continue;
      /* stopping breadth is never refused: the only change is `ratified` true → false */
      if (p && n && p.ratified === true && n.ratified === false && canonFields(p, false) === canon(n)) continue;
      touched.push({ id, ratified: p?.ratified === true || n?.ratified === true });
    }
    if (!touched.length) return null;
    const author = typeof c.author === "string" ? c.author.trim() : "";
    /* DEC-49 REGION is-sweep-member */
    if (!author || isMachineIdentity(author))
      return sweepRefusal("SWEEP_NOT_A_MEMBER", localize("link-sweep.sweep.v1_is_not_a_member", "{v1} is not a member, and only a member adds, removes or changes a sweep; any writer may unratify one. Nothing was written.", { v1: String(author || "an unnamed writer") }), { sweeps: touched.map((t) => t.id) });
    /* END DEC-49 REGION is-sweep-member */
    const ratifying = touched.filter((t) => t.ratified);
    if (!ratifying.length) return null;
    const info = this.record.bundleInfo(c.bundleId);
    /* a project's own bundle belongs to that project (R14, K5170) */
    const project = info ? (info.type === OBJECT_TYPES.PROJ ? info.id : info.project) : (c.docFm && typeof c.docFm.project === "string" ? c.docFm.project : null);
    const member = author.startsWith("member:") ? author.slice(7) : author;
    let owns = false;
    try { owns = !!project && this.membership.isProjectOwner(project, member) === true; } catch { owns = false; }
    /* DEC-49 REGION is-sweep-owner */
    if (!owns)
      return sweepRefusal("SWEEP_RATIFY_NOT_AN_OWNER", project
        ? localize("link-sweep.sweep.member_is_not_an_owner", "{member} is not an owner of {project}, and only an owner ratifies a sweep or changes a ratified one. Nothing was written.", { member: String(member), project: String(project) })
        : localize("link-sweep.sweep.this_list_belongs_to_no", "this list belongs to no project, so it has no owner who could ratify a sweep. Nothing was written."),
        { sweeps: ratifying.map((t) => t.id), project });
    /* END DEC-49 REGION is-sweep-owner */
    return null;
  }

  /** R3: who ratified sweep `id` of `bundle` and when: the promotion that last set `ratified` to `true` or changed the
   *  sweep while ratified, read from the bundle's history (record-core R15–R17's image). Null when it is not ratified.
   *  @param {string} bundle @param {string} id @returns {{by: unknown, at: unknown} | null} */
  ratifier(bundle, id) {
    const img = this.record.readImage(bundle);
    if (!img) return null;
    /** @type {unknown} */
    let man = null;
    try { man = JSON.parse(String(img["_history/manifest.json"] || "null")); } catch { man = null; }
    const entries = (isObj(man) && isList(man.entries) ? man.entries : []).slice().sort((a, b) => Number(memberOf(a, "seq")) - Number(memberOf(b, "seq")));
    /** @param {unknown} t */
    const at = (t) => sweepsOf(parse(t)).find((s) => s.id === id) || null;
    /* the file after each entry: a snapshot is the pre-image of the entry that took it */
    /** @type {Array<string | null>} */
    const after = [];
    let cur = typeof img[GJ] === "string" ? img[GJ] : null;
    for (let i = entries.length - 1; i >= 0; i--) {
      after[i] = cur;
      const e = entries[i];
      const snapshotted = memberOf(e, "snapshotted"), files = memberOf(e, "files");
      if (isList(snapshotted) && snapshotted.includes(GJ)) { const v = img[`_history/data/gathering_${memberOf(e, "key")}.json`]; cur = typeof v === "string" ? v : null; }
      else if (isList(files) && files.includes(GJ)) cur = null;
    }
    /** @type {{by: unknown, at: unknown} | null} */
    let found = null;
    /** @type {string | null | undefined} */
    let prev = cur;
    for (let i = 0; i < entries.length; i++) {
      const p = at(prev), n = at(after[i]);
      if (n && n.ratified === true && (!p || p.ratified !== true || canon(p) !== canon(n)))
        found = { by: memberOf(entries[i], "author") ?? null, at: memberOf(entries[i], "created") ?? null };
      if (!n || n.ratified !== true) found = null;
      prev = after[i];
    }
    return found;
  }

  /* ================================================================== *
   * What is held and due (R4, R8)
   * ================================================================== */

  /** Every sweep in every `data/gathering.json` the record holds (read as the daemon, monitoring R36), or only those the viewer's
   *  gate admits; each `{name, bundle, sweep, daemon}`.
   *  @param {ViewerGate | null} [gate] @returns {Swept[]} */
  #all(gate = null) {
    const files = gate
      ? this.#rows(`SELECT f.bundle_id AS bundle_id, f.content AS content FROM files f JOIN bundles b ON b.bundle_id = f.bundle_id
                     WHERE f.path = '${GJ}' AND (${gate.sql}) ORDER BY f.bundle_id`, ...gate.args)
      : this.#rows(`SELECT bundle_id, content FROM files WHERE path = '${GJ}' ORDER BY bundle_id`);
    /** @type {Swept[]} */
    const out = [];
    for (const f of files) {
      const g = parse(f.content);
      const daemon = g && isObj(g.daemon) ? g.daemon : {};
      for (const s of sweepsOf(g)) out.push({ name: `${f.bundle_id}#${s.id}`, bundle: String(f.bundle_id), sweep: s, daemon });
    }
    return out;
  }

  /** R9: a sweep's last runs, newest first, each read back from its own `sweep_runs` row.
   *  @param {string} name @param {number} [limit] @returns {Run[]} */
  #runs(name, limit = SWEEP_RUNS_SHOWN) {
    return this.#rows(`SELECT * FROM sweep_runs WHERE sweep = ? ORDER BY seq DESC LIMIT ?`, name, limit).map((r) => {
      /** @type {StoredDetail} */
      let d = {};
      try { d = /** @type {StoredDetail} this module's own row, as `#run` wrote it */ (JSON.parse(String(r.detail || "{}"))); } catch { d = {}; }
      /** @type {Anomaly | null} */
      let anomaly = null;
      try { anomaly = r.anomaly ? /** @type {Anomaly} this module's own row, as `#run` wrote it */ (JSON.parse(String(r.anomaly))) : null; } catch { anomaly = null; }
      return { ...d, seq: Number(r.seq), at: r.at, filed: Number(r.filed), fetched: Number(r.fetched), anomaly };
    });
  }

  /** R8: the backlog (capture R82) and whether it holds the sweep; null backlog (unreadable) holds it (K1129).
   *  @param {Swept} x @returns {Hold} */
  #held(x) {
    let n = null;
    try { n = this.capture.heldCount({ sweep: x.name }); } catch { n = null; }
    const b = x.sweep.budget;
    const limit = isObj(b) && typeof b.backlog === "number" && Number.isInteger(b.backlog) ? b.backlog : null;
    const held = n === null || n === undefined || !Number.isFinite(Number(n)) || (limit !== null && Number(n) >= limit);
    return { backlog: n === undefined ? null : n, limit, held };
  }

  /** R4: one sweep's standing: `due`, `next`, and when not due the reason.
   *  @param {Swept} x @param {unknown} paused @param {number} nowMs @returns {Standing} */
  #standing(x, nowMs, paused) {
    const s = x.sweep;
    const last = this.#one(`SELECT at FROM sweep_runs WHERE sweep = ? ORDER BY seq DESC LIMIT 1`, x.name);
    const lastMs = last ? Date.parse(String(last.at)) : NaN;
    const iv = INTERVAL[String(s.cadence)] ?? null;
    const dueAt = Number.isFinite(lastMs) && iv ? lastMs + iv : 0;
    const h = this.#held(x);
    /** @param {string} code @param {string} why @returns {Standing} */
    const no = (code, why) => ({ due: false, code, why, due_at: dueAt, next: null, ...h });
    if (s.ratified !== true) return no("not_ratified", localize("link-sweep.sweep.not_ratified", "not ratified"));
    if (!runnable(s)) return no("definition", word("link-sweep.no.definition_run_read"));
    if (paused) return no("paused", word("link-sweep.no.daemon_paused"));
    if (x.daemon.enabled === false) return no("daemon_off", localize("link-sweep.sweep.its_bundle_s_daemon", "its bundle's daemon block says enabled: false"));
    if (this.#closed(x.bundle)) return no("closed", word("link-sweep.no.project_closed"));
    if (h.held) return no("held", localize("link-sweep.sweep.held_backlog", "held: backlog"));
    return dueAt <= nowMs ? { due: true, due_at: dueAt, next: null, ...h } : { due: false, due_at: dueAt, next: dueAt, ...h };
  }

  /** R4: whether the bundle's project is closed (project-stage R2's rule 1). @param {string} bundle @returns {boolean} */
  #closed(bundle) {
    const info = this.record.bundleInfo(bundle);
    const project = info ? (info.type === OBJECT_TYPES.PROJ ? info.id : info.project) : null;
    if (!project) return false;
    try { const st = this.projectStage.projectStage({ project, viewer: MONITOR_VIEWER }); return !!st && "stage" in st && st.stage === "closed"; }
    catch { return false; }
  }

  /** R4: the plan: due sweeps longest-overdue first then by full name, the earliest `next`, and whether some sweep is
   *  held or waiting on the pause (each re-read one archive interval on, monitoring R20's `recheckMs`).
   *  @param {number} nowMs @returns {{due: Due[], next: number | null, recheck: boolean}} */
  plan(nowMs) {
    const paused = this.host.paused().paused;
    /** @type {Due[]} */
    const due = [];
    /** @type {number | null} */
    let next = null;
    let recheck = false;
    for (const x of this.#all()) {
      if (x.sweep.ratified !== true) continue;
      const st = this.#standing(x, nowMs, paused);
      /* a due sweep is runnable (`#standing`), read again here so its kind says so */
      if (st.due && runnable(x.sweep)) due.push({ ...x, sweep: x.sweep, due_at: st.due_at });
      else if (st.next !== null) next = next === null ? st.next : Math.min(next, st.next);
      else if (st.code === "held" || st.code === "paused") recheck = true;
    }
    due.sort((a, b) => a.due_at - b.due_at || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return { due, next, recheck };
  }

  /** R4: for `scheduler`'s `gathering-sweep` consumer: `now` while a sweep is due, else null.
   *  @param {number} now @returns {number | null} */
  sweepDue(now) { this.registerSweepScope(); return this.plan(now).due.length ? now : null; }
  /** R4: now + 1 s while one is due, else the earliest next run (a held or paused sweep looked at again one archive
   *  interval on), else null.
   *  @param {number} now @returns {number | null} */
  sweepWake(now) {
    this.registerSweepScope();
    const p = this.plan(now);
    if (p.due.length) return now + 1000;
    const re = p.recheck ? now + this.host.recheckMs() : null;
    return p.next === null ? re : re === null ? p.next : Math.min(p.next, re);
  }

  /* ================================================================== *
   * The run (R4–R8, R10)
   * ================================================================== */

  /** R4: the tick: at most SWEEP_TICK_BATCH due sweeps (ten times that read when the scheduler ranks), each claimed
   *  under the consumer's epoch (monitoring R21), not re-entrant (monitoring R22). `daemon.sweep_budget` caps the
   *  fetches a bundle's sweeps make in this tick together.
   *  @param {number} now @param {unknown} [rank] the scheduler's rank, handed to monitoring's (its R19) */
  async sweepTick(now, rank = null) {
    this.registerSweepScope();
    const h = this.host;
    const nowMs = Number.isFinite(now) ? now : this.now();
    const at = stampInstant("second", nowMs);
    const pause = h.paused();
    if (pause.paused) return { paused: pause, at, ran: [], skipped: [], failed: [] };
    if (h.running.has(SWEEP_CONSUMER)) return { busy: true, paused: pause, at, ran: [], skipped: [], failed: [] };
    h.running.add(SWEEP_CONSUMER);
    try {
      const plan = this.plan(nowMs);
      const read = typeof rank === "function" ? plan.due.slice(0, SWEEP_TICK_BATCH * 10) : plan.due;
      /** @type {Due[]} the due sweeps handed to monitoring's rank, in its order */
      const batch = h.ranked(read, (/** @type {Due} */ x) => ({ kind: "sweep", id: x.name, waitingSince: x.due_at > 0 ? x.due_at : null }),
                             rank, nowMs).slice(0, SWEEP_TICK_BATCH);
      const epoch = h.openEpoch(SWEEP_CONSUMER, nowMs, INTERVAL.daily);
      /** @type {RanLine[]} */
      const ran = [];
      /** @type {Array<{sweep: string, reason: string}>} */
      const skipped = [];
      /** @type {Array<{sweep: string, reason: string}>} */
      const failed = [];
      /** @type {Map<string, number>} */
      const spentBy = new Map(/** @type {Array<[string, number]>} */ ([]));
      for (const x of batch) {
        if (!h.claim(SWEEP_CONSUMER, x.name, epoch)) { skipped.push({ sweep: x.name, reason: word("monitoring.claimed_tick_finish") }); continue; }
        const sb = x.daemon.sweep_budget;
        const cap = typeof sb === "number" && Number.isInteger(sb) && sb >= 0 ? sb - (spentBy.get(x.bundle) || 0) : null;
        try {
          const r = await this.#run(x, nowMs, cap);
          spentBy.set(x.bundle, (spentBy.get(x.bundle) || 0) + r.fetched);
          /** @type {RanLine} */
          const line = { sweep: x.name, seq: r.seq, fetched: r.fetched, filed: r.filed };
          if (r.anomaly) line.anomaly = r.anomaly;
          if (r.note) line.note = r.note;
          ran.push(line);
        } catch (e) { failed.push({ sweep: x.name, reason: failureOf(e).slice(0, 160) }); }
      }
      if (!failed.length && !skipped.length) h.closeEpoch(SWEEP_CONSUMER, epoch);
      return { paused: pause, at, epoch, due: plan.due.length, ran, skipped, failed };
    } finally { h.running.delete(SWEEP_CONSUMER); }
  }

  /** R12: requests capture-requests filed under this sweep since its last run, read from the captures' `matched_sweep`
   *  (the register documents' origin), not this module's own fetches.
   *  @param {string} name @param {SqlValue | undefined} since @returns {number} */
  #requestsSince(name, since) {
    try {
      const r = this.#one(`SELECT count(*) AS n FROM files f, json_each(CASE WHEN json_valid(f.content) THEN f.content ELSE '{}' END, '$.documents') d
                            WHERE f.path = 'data/provenance.json' AND d.type = 'object'
                              AND json_extract(d.value, '$.origin.matched_sweep') = ?
                              AND COALESCE(json_extract(d.value, '$.origin.deeming_actor'), '') <> ?
                              AND (? IS NULL OR json_extract(d.value, '$.retrieved') > ?)`, name, SWEEP_ACTOR, since, since);
      return Number(r && r.n) || 0;
    } catch { return 0; }
  }

  /** R5, R6: one fetch through capture's `acquire` (its R73), as the sweep's; capture's answer's body as it came.
   *  @param {Due} x @param {Json} locator @param {unknown} [heldSha] the seed's last capture, for an unchanged answer */
  async #acquire(x, locator, heldSha = null) {
    const opts = { cls: "daemon", member: false, captureRequest: { locator, purpose: SWEEP_PURPOSE, agent: null, render: false,
      origin: { kind: "sweep", matched_sweep: x.name, deeming_actor: SWEEP_ACTOR }, scope: [...x.sweep.sources],
      ...(heldSha ? { heldSha } : null) } };
    try { const r = await this.capture.acquire({}, opts); return (r && r.body) || { ok: false, reason: "NO_ANSWER" }; }
    catch (e) { return { ok: false, reason: failureOf(e).slice(0, 160) }; }
  }

  /** R5: a look written to the observation log; one that cannot be written is let be.
   *  @param {Due} x @param {unknown} address @param {Look} row @param {string} at */
  #look(x, address, row, at) {
    try {
      this.observationLog.observe({ actorClass: "plane", actor: null, authorityKind: "sweep", authority: x.name, level: "document",
        subjectKind: "address", subject: normalizeAddress(address), state: row.state, governed: row.governed === true,
        condition: row.governed ? "source-unreachable-governed" : null, resultKind: row.ref ? "capture" : null,
        resultRef: row.ref || null, detail: String(row.detail).slice(0, 300) }, at);
    } catch { /* a look that could not be written does not undo the fetch */ }
  }

  /** A capture's bytes from the evidence store, or null. @param {unknown} sha @returns {Promise<Uint8Array | null>} */
  async #bytes(sha) {
    const store = typeof this.record.evidenceStore === "function" ? this.record.evidenceStore() : null;
    if (!store || !/^[0-9a-f]{64}$/.test(String(sha))) return null;
    try { const o = await store.get(sha); return o ? new Uint8Array(await o.arrayBuffer()) : null; } catch { return null; }
  }

  /** One run of one sweep (R5–R8, R10), recorded as one `sweep_runs` row. `cap` is what is left of the bundle's
   *  `daemon.sweep_budget` in this tick (null: no cap).
   *  @param {Due} x @param {number} nowMs @param {number | null} cap
   *  @returns {Promise<{seq: SqlValue | undefined, fetched: number, filed: number, anomaly: Anomaly | null, note: string | null}>} */
  async #run(x, nowMs, cap) {
    const s = x.sweep, at = stampInstant("second", nowMs);
    const prior = this.#runs(x.name, ANOMALY_WINDOW);
    /** @type {Map<Json, unknown>} */
    const lastSeeds = new Map(/** @type {Array<[Json, unknown]>} */ ([]));
    for (const r of [...prior].reverse()) for (const sd of r.seeds || []) if (sd.sha) lastSeeds.set(sd.seed, sd.sha);
    const requests = this.#requestsSince(x.name, prior.length ? prior[0]?.at : null);
    let left = Math.max(0, s.budget.per_run - requests);
    if (cap !== null) left = Math.min(left, Math.max(0, cap));
    const note = cap !== null && cap <= 0 ? localize("link-sweep.sweep.its_bundle_s_daemon_2", "its bundle's daemon sweep_budget allows no fetch in this tick, so the run made none") : null;
    /** @type {RunDetail} */
    const d = { seeds: [], candidates: 0, matched: 0, documents: [], skipped: { already_swept: 0, already_held: 0, budget_spent: 0 },
                excluded: [], failed: [], redirected: [], cut: 0, budget: { per_run: s.budget.per_run, requests }, ...(note ? { note } : null) };
    let fetched = 0;
    const m = s.match;
    /** @type {JsonList} */
    const termList = isObj(m) && isList(m.terms) ? m.terms : [];
    const terms = termList.map(compileTerm).filter((t) => t.ok);
    const paths = isObj(m) && isList(m.paths) && m.paths.length ? m.paths : null;
    const formats = isObj(m) && isList(m.formats) && m.formats.length ? m.formats : null;
    /** @type {Array<{seed: Json, sha: unknown, links: Link[]}>} */
    const lists = [];
    /* R5: the seeds */
    for (const seed of s.seeds) {
      if (left <= 0) { d.seeds.push({ seed, outcome: "budget_spent" }); continue; }
      const held = lastSeeds.get(seed) || null;
      const a = await this.#acquire(x, seed, held);
      if (a.reason === "HOST_COOLING_OFF") { d.seeds.push({ seed, outcome: "governed" }); this.#look(x, seed, { state: "LOOKED_INDETERMINATE", governed: true, detail: localize("link-sweep.sweep.governed_the_per_host", "governed; the per-host governor held the seed's fetch") }, at); continue; }
      left--; fetched++;
      const sha = a.ok ? (a.document?.capture?.sha256 || a.capture?.sha256 || null) : null;
      if (a.ok && sha) {
        const unchanged = a.unchanged === true || sha === held;
        /** @type {SeedLine} */
        const entry = { seed, outcome: unchanged ? "unchanged" : "captured", sha };
        if (!unchanged) { const f = await this.#fileSeed(x, a.document, at); entry.file = f.file; if (f.why) entry.why = f.why; }
        d.seeds.push(entry);
        this.#look(x, seed, { state: "PRESENT", ref: sha, detail: localize("link-sweep.sweep.seed_outcome_for_the_sweep", "seed {outcome} for the sweep {name}", { outcome: String(entry.outcome), name: String(x.name) }) }, at);
        const bytes = await this.#bytes(sha);
        if (bytes) lists.push({ seed, sha, links: linksOf(new TextDecoder("utf-8", { fatal: false }).decode(bytes), a.document?.locator || seed) });
        else entry.unread = word("link-sweep.unread");
        continue;
      }
      const reason = a.code === "SWEEP_REDIRECT_OUT_OF_SCOPE" ? "out_of_scope_redirect" : a.reason || a.code || "failed";
      if (reason === "out_of_scope_redirect") { d.seeds.push({ seed, outcome: reason, target: a.target ?? null }); d.redirected.push({ address: seed, target: a.target ?? null }); }
      else {
        let reach = null;
        try { reach = this.capture.sourceReachability({ addressNorm: normalizeAddress(seed), now: at }); } catch { reach = null; }
        d.seeds.push({ seed, outcome: "failed", reason, reachability: reach });
      }
      this.#look(x, seed, { state: "LOOKED_INDETERMINATE", detail: a.target
        ? localize("link-sweep.sweep.seed_reason_to_target", "seed {reason} to {target}", { reason: String(reason), target: String(a.target) })
        : localize("link-sweep.sweep.seed_reason", "seed {reason}", { reason: String(reason) }) }, at);
    }
    /* R6: the candidates, one hop, in seed order and then link order */
    /** @type {Set<string>} */
    const seen = new Set();
    for (const l of lists) for (const link of l.links) {
      /** @type {string} */
      let norm;
      try { norm = normalizeAddress(link.address); } catch { continue; }
      if (seen.has(norm)) continue;
      seen.add(norm);
      d.candidates++;
      if (!inScope(link.address, s.sources) || (paths && !inScope(link.address, paths))) continue;
      const addr = decodedAddress(link.address);
      if (isCut(link.text) || isCut(addr)) d.cut++;
      if (terms.length && !terms.some((t) => t.test(link.text) || t.test(addr))) continue;
      d.matched++;
      if (this.#one(`SELECT 1 AS x FROM sweep_filed WHERE sweep = ? AND address_norm = ?`, x.name, norm)) { d.skipped.already_swept++; continue; }
      if (this.#one(`SELECT 1 AS x FROM captured_locators cl JOIN register r ON r.capture_sha = cl.capture_sha WHERE cl.address_norm = ? LIMIT 1`, norm)) { d.skipped.already_held++; continue; }
      if (left <= 0) { d.skipped.budget_spent++; continue; }
      const a = await this.#acquire(x, link.address);
      if (a.reason === "HOST_COOLING_OFF") { this.#look(x, link.address, { state: "LOOKED_INDETERMINATE", governed: true, detail: localize("link-sweep.sweep.governed_the_per_host_2", "governed; the per-host governor held the fetch") }, at); continue; }
      left--; fetched++;
      if (a.code === "SWEEP_REDIRECT_OUT_OF_SCOPE") {
        d.redirected.push({ address: link.address, target: a.target ?? null });
        this.#look(x, link.address, { state: "LOOKED_INDETERMINATE", detail: localize("link-sweep.sweep.out_of_scope_redirect_to", "out_of_scope_redirect to {target}", { target: String(a.target) }) }, at);
        continue;
      }
      const doc = a.ok ? a.document : null, sha = doc?.capture?.sha256;
      if (!doc || !sha) { d.failed.push({ address: link.address, reason: a.reason || a.code || "failed" });
        this.#look(x, link.address, { state: "LOOKED_INDETERMINATE", detail: localize("link-sweep.sweep.failed_reason", "failed; {reason}", { reason: String(a.reason || a.code || localize("link-sweep.sweep.no_answer", "no answer")) }) }, at); continue; }
      /* R7: the format, from the bytes */
      const bytes = formats ? await this.#bytes(sha) : null;
      const detected = formats && bytes ? detectFormat(bytes, doc.capture.content_type ?? null) : null;
      /* `detectFormat` answers at once for bytes; a promise carries no format */
      const format = formats ? (bytes && detected ? ("format" in detected ? detected.format : undefined) : null) : null;
      if (formats && !formats.some((f) => f === format)) {
        d.excluded.push({ address: link.address, format: format ?? "undetermined" });
        this.#look(x, link.address, { state: "LOOKED_INDETERMINATE", detail: localize("link-sweep.sweep.format_excluded_format", "format_excluded; {format}", { format: String(format ?? localize("link-sweep.sweep.undetermined", "undetermined")) }) }, at);
        continue;
      }
      this.#look(x, link.address, { state: "PRESENT", ref: sha, detail: localize("link-sweep.sweep.fetched_for_the_sweep_name", "fetched for the sweep {name}", { name: String(x.name) }) }, at);
      if (a.existed === true) { d.skipped.already_held++; continue; }
      const landed = this.host.land({ id: x.name, bundle: x.bundle, locators: [link.address], target: link.text || null }, { locator: link.address, doc }, at, {
        title: word("link-sweep.title.swept", { name: String(x.name), address: String(link.text || link.address) }),
        notes: word("link-sweep.notes", { name: String(x.name), seed: String(l.seed), sha: String(l.sha), at: String(at) }),
        trigger: `ratified sweep ${x.name}`, summary: word("link-sweep.summary", { address: String(link.address), name: String(x.name) }) });
      if (landed && landed.ok) {
        this.sql.exec(`INSERT OR IGNORE INTO sweep_filed (sweep, address_norm, bundle_id, filed, at) VALUES (?, ?, ?, ?, ?)`,
                         x.name, norm, x.bundle, landed.bundle_id, at);
        d.documents.push({ address: link.address, bundle: landed.bundle_id });
      } else d.failed.push({ address: link.address, reason: landed?.reason || "NOT_FILED", detail: landed?.detail ?? null });
    }
    /* R8: the anomaly, against the last ANOMALY_WINDOW runs */
    const filed = d.documents.length;
    const med = median(prior.map((r) => r.filed));
    /** @type {Anomaly | null} */
    let anomaly = null;
    if (prior.length + 1 >= ANOMALY_MIN_RUNS) {
      if (filed > ANOMALY_FACTOR * Number(med) && filed > ANOMALY_FLOOR) anomaly = { kind: "surge", filed, median: med };
      else if (filed === 0 && Number(med) >= ANOMALY_DRY_MEDIAN) anomaly = { kind: "dry", filed, median: med };
    }
    const seq = (this.#one(`SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM sweep_runs WHERE sweep = ?`, x.name) || { n: 1 }).n;
    this.sql.exec(`INSERT INTO sweep_runs (sweep, seq, bundle_id, at, filed, fetched, detail, anomaly) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                     x.name, seq, x.bundle, at, filed, fetched, JSON.stringify(d), anomaly ? JSON.stringify(anomaly) : null);
    return { seq, fetched, filed, anomaly, note };
  }

  /** R5: a seed's new capture filed in the sweep's own bundle as a monitor snapshot with its register row, in the way
   *  monitoring R9 files a tick's bytes (a mechanical `sweep` promotion that changes no field). A refusal is kept as
   *  `why`.
   *  @param {Due} x @param {CaptureDocument} doc the seed's document, as capture relays acquisition's answer @param {string} at
   *  @returns {Promise<{file: string | null, why: string | null}>} */
  async #fileSeed(x, doc, at) {
    const sha = doc.capture.sha256, bytes = doc.capture.bytes;
    const leaf = ((String(doc.locator || "").split("?")[0] ?? "").split("/").pop() || "seed").replace(/[^A-Za-z0-9._-]/g, "-").slice(0, 80) || "seed";
    const file = `snapshots/monitor-${sha.slice(0, 12)}-${leaf}`;
    const img = this.record.readImage(x.bundle);
    if (!img || typeof img["bundle.md"] !== "string" || !Number.isSafeInteger(bytes)) return { file: null, why: word("link-sweep.why.sweep_bundle_capture") };
    /** @param {string} t */
    const hex = (t) => createSha256().update(new TextEncoder().encode(t)).hex();
    /** @type {Obj[]} */
    const files = [];
    let has = false;
    for (const [path, v] of Object.entries(img)) {
      if (path.startsWith("_history/")) continue;
      if (typeof v === "string") files.push({ path, text: v, bytes: new TextEncoder().encode(v).length, sha256: hex(v) });
      else { files.push({ path, blobSha: v.blobSha, sha256: v.sha256, bytes: v.bytes }); if (v.sha256 === sha) has = true; }
    }
    if (has) return { file: null, why: word("link-sweep.why.sweep_bundle_already") };
    const fm = this.record.head(x.bundle);
    const p = await this.promotion.promote({ bundleId: x.bundle, base: hex(img["bundle.md"]), author: SWEEP_ACTOR,
      snapKey: `${at.replace(/[-:]/g, "")}_${[...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, "0")).join("")}`,
      writer: "mechanical", operation: "sweep", meta: { object_type: fm?.type, title: fm?.title, current_state: fm?.currentState },
      files: [...files, { path: file, blobSha: sha, sha256: sha, bytes }],
      register: [{ sha256: sha, path: file, encoding: "binary", bytes }] });
    return p && p.ok ? { file, why: null } : { file: null, why: word("link-sweep.why.promotion_filing_refused", { given: String(p?.reason || p?.code || localize("link-sweep.sweep.no_reason_given", "no reason given")) }) };
  }

  /* ================================================================== *
   * Reads (R9, R11, monitoring R30's slate) and the scope check (R12)
   * ================================================================== */

  /** R9: every sweep in a `gathering.json` the viewer may see (`op=sweeps`), through monitoring's gate (its R65).
   *  @param {{viewer?: unknown, now?: unknown}} [args] */
  sweeps({ viewer = null, now = null } = {}) {
    this.registerSweepScope();
    const nowMs = Number.isFinite(Number(now)) && now !== null && now !== "" ? Number(now) : this.now();
    const pause = this.host.paused();
    const items = this.#all(this.host.gate(viewer)).map((x) => /** @returns {SweepRead} */ {
      const paused = pause.paused;
      const st = this.#standing(x, nowMs, paused);
      const runs = this.#runs(x.name);
      const r = x.sweep.ratified === true ? this.ratifier(x.bundle, x.sweep.id) : null;
      return { sweep: x.name, bundle: x.bundle, id: x.sweep.id, definition: JSON.stringify(x.sweep), ratified: x.sweep.ratified === true,
               ratified_by: r ? r.by : null, ratified_at: r ? r.at : null, due: st.due, ...(st.why ? { why: st.why } : null),
               next: st.next !== null ? stampInstant("second", st.next) : null, held: st.held ? "backlog" : null,
               backlog: st.backlog, backlog_limit: st.limit, silent: this.#silent(runs, st.held), runs };
    });
    return { ok: true, as_of: stampInstant("second", nowMs), paused: pause, sweeps: items, formats: listFormats() };
  }

  /* ================================================================== *
   * Writing a sweep (R13, R14): a member's two doors, each through monitoring's one writer of the file (its R77)
   * ================================================================== */

  /** R13, R14: the gate both doors share, in R13's order before the write: a machine or nameless author
   *  (`MACHINE_CANNOT_SET_SWEEP`), the required argument, then a bundle absent or unseen (`ABSENT`, identically) and,
   *  when a sweep is named, one the file lacks (`NO_SUCH_SWEEP`). Answers `{refusal}` or `{who, bundle, file, entry}`.
   *  @param {"sweepset" | "sweepratify"} op
   *  @param {{bundle?: unknown, sweep: unknown, author: unknown, viewer: unknown, required: "bundle" | "sweep"}} args */
  #door(op, { bundle, sweep, author, viewer, required }) {
    const who = typeof author === "string" ? author.trim() : "";
    /* DEC-49 REGION is-sweep-set-member */
    if (!who || isMachineIdentity(who)) return { refusal: sweepRefusal("MACHINE_CANNOT_SET_SWEEP", localize("link-sweep.sweep.a_sweep_is_defined_or", "a sweep is defined, changed or ratified by a named member; a machine may stop one and never sets one. Nothing was written.")) };
    /* END DEC-49 REGION is-sweep-set-member */
    /** @param {string} argument */
    const missing = (argument) => ({ refusal: { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", code: "REQUIRED_ARGUMENT_MISSING", op, argument,
      shape: "a non-empty string in the POST body", error: `${op} needs ${argument}`,
      detail: `op=${op} needs '${argument}' in the shape a non-empty string in the POST body, and this request carried none the operation could use. Nothing was changed.` } });
    const name = typeof sweep === "string" && sweep ? sweep : null;
    const cut = name ? name.lastIndexOf("#") : -1;
    const id = name && cut > 0 ? name.slice(cut + 1) : null;
    const given = required === "sweep" ? (name && cut > 0 ? name.slice(0, cut) : null) : bundle;
    if (required === "sweep" && !name) return missing("sweep");
    if (required === "bundle" && (typeof bundle !== "string" || !bundle)) return missing("bundle");
    const seen = typeof given === "string" && given && this.membership.inSight(given, viewer) ? given : null;
    const img = seen ? this.record.readImage(seen) : null;
    if (!seen || !img || typeof img["bundle.md"] !== "string") return { refusal: { ok: false, reason: "ABSENT", bundle: given ?? null } };
    const file = parse(typeof img[GJ] === "string" ? img[GJ] : null);
    const entry = name ? sweepsOf(file).find((s) => s.id === id) || null : null;
    if (name && !entry) return { refusal: { ok: false, reason: "NO_SUCH_SWEEP", code: "NO_SUCH_SWEEP", sweep: name,
      detail: localize("link-sweep.sweep.no_sweep_is_named_string_2", "no sweep is named {String} in this bundle. Nothing was written.", { String: String(name.slice(0, 80)) }) } };
    return { who, bundle: seen, file, entry, id };
  }

  /** R13 (T51; K4189; UC-034): a member adds a sweep (its id minted from the title, unique, written `ratified: false`)
   *  or, with `sweep`, changes one and leaves `ratified` as it is, through monitoring's `write` (its R77). The fields are
   *  R1's and nothing else, stored as given; the grammar, the term check and the fence are monitoring's R27 and this
   *  module's registered arms, relayed from the write, never re-checked here. Answers the sweep as `sweeps` (R9) reads it.
   *  @param {{bundle?: unknown, sweep?: unknown, title?: unknown, sources?: unknown, seeds?: unknown, match?: unknown,
   *           cadence?: unknown, budget?: unknown, author?: unknown, viewer?: unknown}} [args] */
  async sweepSet({ bundle = null, sweep = null, title, sources, seeds, match, cadence, budget, author = null, viewer = null } = {}) {
    const d = this.#door("sweepset", { bundle, sweep, author, viewer, required: "bundle" });
    if ("refusal" in d) return d.refusal;
    let minted = d.id;
    const member = d.who.startsWith("member:") ? d.who.slice(7) : d.who;
    const r = await this.host.write({ bundle: d.bundle, author: d.who, viewer,
      log: d.entry ? localize("link-sweep.sweep.sweep_v1_changed_by_member", "Sweep {v1} changed by {member}: its definition only; it stays as ratified as it was, and nothing was fetched.", { v1: String(d.id), member: String(member) })
                   : localize("link-sweep.sweep.sweep_added_by_member", "A sweep added by {member}, not ratified; nothing was fetched.", { member: String(member) }),
      mutate: (/** @type {GatheringFile} */ g) => {
        const held = isList(g.sweeps) ? g.sweeps : [];
        if (d.entry) {
          const at = held.findIndex((s) => isObj(s) && s.id === d.id);
          g.sweeps = held.map((s, i) => (i === at && isObj(s) ? { id: d.id, title, ratified: s.ratified, sources, seeds, match, cadence, budget } : s));
        } else {
          minted = this.#mint(title, held);
          g.sweeps = [...held, { id: minted, title, ratified: false, sources, seeds, match, cadence, budget }];
        }
        return g;
      } });
    if (!r || r.ok !== true) return r && typeof r === "object" ? r : { ok: false, reason: null, detail: localize("link-sweep.sweep.the_write_gave_no_answer", "the write gave no answer. Nothing was written.") };
    return this.#answer(d.bundle, minted, viewer);
  }

  /** R14 (T51; K4189; R3; UC-035): sets only `ratified` of `sweep` (`<bundle>#<id>`). To `true` the project's owner only
   *  (the fence's `SWEEP_RATIFY_NOT_AN_OWNER`, relayed); to `false` any member who may write the bundle. Already in the
   *  asked state answers `{ok: true, existed: true}` and writes nothing. Answers `{ok, sweep, ratified, ratified_by,
   *  ratified_at, due, next}`.
   *  @param {{sweep?: unknown, ratified?: unknown, author?: unknown, viewer?: unknown}} [args] */
  async sweepRatify({ sweep = null, ratified, author = null, viewer = null } = {}) {
    const d = this.#door("sweepratify", { sweep, author, viewer, required: "sweep" });
    if ("refusal" in d) return d.refusal;
    if (typeof ratified !== "boolean")
      return { ok: false, reason: "REQUIRED_ARGUMENT_MISSING", code: "REQUIRED_ARGUMENT_MISSING", op: "sweepratify", argument: "ratified", shape: "true or false in the POST body",
               error: "sweepratify needs ratified", detail: "op=sweepratify needs 'ratified' in the shape true or false in the POST body, and this request carried none the operation could use. Nothing was changed." };
    if ((d.entry?.ratified === true) === ratified) return { ok: true, existed: true, sweep, ratified };
    const member = d.who.startsWith("member:") ? d.who.slice(7) : d.who;
    const r = await this.host.write({ bundle: d.bundle, author: d.who, viewer,
      log: ratified ? localize("link-sweep.sweep.sweep_v1_ratified_by_member", "Sweep {v1} ratified by {member}: its fetches may now run within its scope and budget, each filing at collected.", { v1: String(d.id), member: String(member) })
                    : localize("link-sweep.sweep.sweep_v1_stopped_by_member", "Sweep {v1} stopped by {member}: it is not ratified, so it no longer runs.", { v1: String(d.id), member: String(member) }),
      mutate: (/** @type {GatheringFile} */ g) => { g.sweeps = (isList(g.sweeps) ? g.sweeps : []).map((s) => (isObj(s) && s.id === d.id ? { ...s, ratified } : s)); return g; } });
    if (!r || r.ok !== true) return r && typeof r === "object" ? r : { ok: false, reason: null, detail: localize("link-sweep.sweep.the_write_gave_no_answer", "the write gave no answer. Nothing was written.") };
    const a = this.#read(d.bundle, d.id, viewer);
    return { ok: true, sweep, ratified: a?.ratified, ratified_by: a?.ratified_by, ratified_at: a?.ratified_at, due: a?.due, next: a?.next };
  }

  /** R13: a sweep id minted from its title in R1's form (lowercase letters, digits and hyphens, at most 40), unique among
   *  the file's, with a numeral from 2 when the title's is taken.
   *  @param {unknown} title @param {readonly unknown[]} held the file's `sweeps[]` @returns {string} */
  #mint(title, held) {
    const taken = new Set(held.filter((s) => isObj(s) && typeof s.id === "string").map((s) => memberOf(s, "id")));
    const base = String(typeof title === "string" ? title : "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36).replace(/-+$/, "") || "sweep";
    if (!taken.has(base)) return base;
    for (let n = 2; ; n++) { const id = `${base}-${n}`; if (!taken.has(id)) return id; }
  }

  /** R13, R14: the written sweep as `sweeps` (R9) reads it, or none.
   *  @param {string} bundle @param {string | null} id @param {unknown} viewer @returns {SweepRead | undefined} */
  #read(bundle, id, viewer) {
    return this.sweeps({ viewer }).sweeps.find((y) => y.sweep === `${bundle}#${id}`);
  }

  /** R13, R14: the written sweep as `sweeps` (R9) reads it.
   *  @param {string} bundle @param {string | null} id @param {unknown} viewer */
  #answer(bundle, id, viewer) {
    const x = this.#read(bundle, id, viewer);
    return { ok: true, ...(x || { sweep: `${bundle}#${id}` }) };
  }

  /** R11: four runs in a row that filed nothing, the sweep not held. @param {readonly Run[]} runs @param {boolean} held @returns {boolean} */
  #silent(runs, held) { return !held && runs.length >= SILENT_RUNS && runs.slice(0, SILENT_RUNS).every((r) => r.filed === 0); }

  /** R11: each sweep's conditions that need a member's look, derived on read and writing nothing.
   *  @param {{viewer?: unknown, now?: unknown}} [args] @returns {{ok: true, conditions: SweepCondition[]}} */
  sweepConditions({ viewer = null, now = null } = {}) {
    /** @type {SweepCondition[]} */
    const out = [];
    for (const x of this.sweeps({ viewer, now }).sweeps) {
      if (!x.ratified) continue;
      const last = x.runs[0] || null;
      const sweep = x.sweep;
      if (x.held) out.push({ sweep, kind: "sweep-held-backlog", since: last ? last.at : null, detail: { backlog: x.backlog, limit: x.backlog_limit } });
      if (last && last.anomaly) out.push({ sweep, kind: "sweep-yield-anomaly", since: last.at, detail: { filed: last.anomaly.filed, median: last.anomaly.median } });
      const failed = last ? (last.seeds || []).filter((s) => s.outcome === "failed") : [];
      if (failed.length) out.push({ sweep, kind: "sweep-seed-unreachable", since: last?.at, detail: { seeds: failed.map((s) => ({ seed: s.seed, reachability: s.reachability ?? null })) } });
      if (last && last.redirected && last.redirected.length) out.push({ sweep, kind: "sweep-redirect-out-of-scope", since: last.at, detail: { redirects: last.redirected } });
      if (x.silent) out.push({ sweep, kind: "sweep-silent", since: x.runs[SILENT_RUNS - 1]?.at, detail: { runs: SILENT_RUNS } });
    }
    return { ok: true, conditions: out };
  }

  /** R9 (monitoring R30, R66): the due sweeps the viewer `sees`, for the slate, each with its definition as quoted
   *  data; monitoring sets them inside its fixed framing.
   *  @param {number} nowMs @param {(bundle: string) => unknown} sees the viewer's sight */
  dueForSlate(nowMs, sees) {
    return this.plan(nowMs).due.filter((x) => sees(x.bundle))
      .map((x) => ({ kind: "ratified-sweep", bundle: x.bundle, id: x.sweep.id, definition: x.sweep }));
  }

  /** R12: capture-requests R45's scope check: the sweep ratified and not held, and every locator in its scope, by the
   *  matcher a run uses (R1's `inScope`).
   *  @param {{sweep?: unknown, locators?: unknown}} [args] */
  scopeCheck({ sweep = null, locators = [] } = {}) {
    const x = this.#all().find((y) => y.name === sweep);
    if (!x) return { ok: false, reason: "unknown", detail: localize("link-sweep.sweep.no_sweep_is_named_string", "no sweep is named {String}", { String: String(String(sweep).slice(0, 80)) }) };
    if (x.sweep.ratified !== true || !runnable(x.sweep)) return { ok: false, reason: "unratified" };
    if (this.#held(x).held) return { ok: false, reason: "held", detail: localize("link-sweep.sweep.the_sweep_s_backlog_is", "the sweep's backlog is at or over its limit") };
    const out = (isList(locators) ? locators : []).filter((l) => !inScope(l, x.sweep.sources));
    if (!isList(locators) || !locators.length || out.length)
      return { ok: false, reason: "out-of-scope", detail: out.length ? localize("link-sweep.sweep.string_is_outside_the_sweeps", "{String} is outside the sweep's sources", { String: String(String(out[0]).slice(0, 120)) }) : localize("link-sweep.sweep.no_locator_was_named", "no locator was named") };
    return { ok: true, scope: [...x.sweep.sources] };
  }
}

