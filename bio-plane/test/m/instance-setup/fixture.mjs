/* instance-setup over a Durable Object storage at the plane's shape (K316): `sql.exec` answers a CURSOR, as workerd's
   does, never an array, and refuses a LIKE or GLOB pattern over workerd's 50 bytes (K313), which node:sqlite does not.
   The module runs over the REAL record-core (its schema, settings, purge declarations and first-boot witness); the
   other providers it uses are stand-ins recording what they are asked, so each test drives the module at its
   interface. */
import { DatabaseSync } from "node:sqlite";
import { webcrypto } from "node:crypto";
import { RECORD_SCHEMA, recordOf } from "../../../src/record-core/index.mjs";
import { InstanceSetup, instanceSetupOps } from "../../../src/setup.mjs";
import { AI_ACCOUNT_CHECKS } from "../../../src/ai-accounts/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { registrars } from "../promotion/fixtures.mjs";
import { groupIdentityRegistrar } from "../public-read/fixtures.mjs";
import { linesWorld } from "../lines/fixtures.mjs";
/** @import { DatabaseSync as Database } from "node:sqlite" */
/** @import { SetupEnv, DoorRead, DoorJson, DoorIo, RoomStub, ReportEnv, DeploymentEnv } from "../../../src/setup.mjs" */
/** @import { Bucket } from "../../../src/livefire.mjs" */
/** @import { DoorAnswer } from "../../../src/public-read/door.mjs" */
/** @import { Refusal as AiRefusal } from "../../../src/ai-accounts/index.mjs" */
/** @import { IdentifierScheme, SpaceForm } from "../../../../jurisdictions/types.mjs" */
/** @import { Entities, EntityRow } from "../../../src/entities/index.mjs" */
/** @import { LinesView } from "../lines/fixture.mjs" */

/** The byte cap workerd puts on a LIKE or GLOB pattern (K313). @type {number} */
export const WORKERD_PATTERN_CAP = 50;

/** A value the test's SQLite database binds or answers. @typedef {null | number | bigint | string | Uint8Array} TestValue */
/** A value a statement is handed to bind: a stored value, a boolean (bound 1 or 0) or none (bound null).
 *  @typedef {TestValue | boolean | undefined} TestBinding */
/** A row as the test's SQLite database answers it, one value for each column. @typedef {{[column: string]: TestValue}} TestRow */
/** @param {TestBinding} v @returns {TestValue} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/**
 * What `sql.exec` answers, as workerd's cursor does: read row by row, iterated, all at once (`toArray`), or exactly one.
 * @typedef {{next(): {done: false, value: TestRow} | {done: true, value: undefined}, [Symbol.iterator](): TestCursor,
 *            toArray(): TestRow[], one(): TestRow}} TestCursor
 */
/** @param {TestRow[]} rows @returns {TestCursor} */
function cursor(rows) {
  let i = 0;
  /** @type {TestCursor} */
  const c = {
    /* a row is an object, never undefined, so `value` is exactly the row the index names while one is left */
    next() { const value = rows[i]; if (i < rows.length && value !== undefined) { i++; return { done: false, value }; } return { done: true, value: undefined }; },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() { const rest = c.toArray(); const row = rest[0]; if (rest.length !== 1 || row === undefined) throw new Error(`expected one row, got ${rest.length}`); return row; },
  };
  return c;
}

/** @param {string} q @param {TestBinding[]} args @returns {string[]} */
function patternsOf(q, args) {
  /* the group is not optional, so each match holds it */
  const literal = [...q.matchAll(/\b(?:GLOB|LIKE)\s+'((?:[^']|'')*)'/gi)].map((m) => (m[1] ?? "").replace(/''/g, "'"));
  const bound = /\b(?:GLOB|LIKE)\s+\?|\b(?:glob|like)\s*\(/i.test(q) ? args.filter((a) => typeof a === "string") : [];
  return [...literal, ...bound];
}

/**
 * The SQL handle of the test's storage: one statement with its bound values, answering a cursor over the rows it read.
 * @typedef {{exec(q: string, ...args: TestBinding[]): TestCursor}} TestSql
 */
/** A test's choice of the writes that fail: a statement and its bound values, truthy for one that fails.
 *  @typedef {(q: string, args: TestBinding[]) => unknown} WriteFailure */
/**
 * One Durable Object storage over the test's database: its SQL handle, the database, each statement run (in order),
 * the writes made to fail, and `transactionSync` nesting as savepoints.
 * @typedef {Object} TestStorage
 * @property {TestSql} sql
 * @property {Database} db
 * @property {string[]} statements
 * @property {(pred: WriteFailure | null) => void} failWrites
 * @property {<T>(fn: () => T) => T} transactionSync
 */
/** One Durable Object storage. `failWrites(pred)` makes a matching write throw, as a store that does not answer.
 *  @param {Database} [db] @returns {TestStorage} */
export function storage(db = new DatabaseSync(":memory:")) {
  let n = 0;
  /** @type {WriteFailure | null} */
  let failing = null;
  /** @type {string[]} */
  const statements = [];
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      statements.push(q);
      if (patternsOf(q, args).some((p) => Buffer.byteLength(p) > WORKERD_PATTERN_CAP)) throw new Error("LIKE or GLOB pattern too complex");
      if (failing && failing(q, args)) throw new Error("the store did not answer this write");
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    sql, db, statements,
    failWrites(pred) { failing = pred; },
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** record-core's schema pass over a storage's database. @param {TestStorage} st @returns {void} */
export const applyRecordSchema = (st) => {
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
};

/* public-read's own answers to a registration (its published fixture). */
const registration = groupIdentityRegistrar();

/**
 * A consumer as this module registers it with scheduler (its name and key, and its three arms), recorded with its
 * module. scheduler states no kind yet, so this is what the stand-in holds: this module's two consumers, whose `due` and
 * `wake` answer the instant of the next run (null for none) and whose `tick` answers the run, `group-domain-recheck`'s
 * (`groupDomainTick`) or `update-check`'s (`updateCheckTick`), which a test reads as the object it is.
 * @typedef {{name: string, key: string, due: () => number | null, wake: () => number | null, tick: (now?: number) => Promise<unknown>}} TestRegistration
 */
/** @typedef {TestRegistration & {module: string}} TestConsumer */
/** What capture hands a `compute` listener, each member as given. @typedef {{metric?: unknown, value?: unknown, detail?: unknown} | null | undefined} TestComputeEvent */
/** A listener as this module registers it with capture, with its event and module.
 *  @typedef {{event: string, module: string, fn: (m: TestComputeEvent) => unknown}} TestListener */
/** What the stand-in governor was asked, in order: an admission of a host, or a host's reported status.
 *  @typedef {["admit", string] | ["report", string, number]} TestGovernorAsk */
/** How a request was asked, as the module's two requests out ask it.
 *  @typedef {{readonly method?: string, readonly redirect?: string, readonly headers?: Headers | Record<string, string>,
 *             readonly body?: object | string | null}} TestFetchInit */
/** A request the stand-in fetch was handed: the address and how it was asked. @typedef {{url: string, init: TestFetchInit | undefined}} TestFetched */
/** The domain's answer to a request: a Response, or a thrown error.
 *  @typedef {(url: string, init: TestFetchInit | undefined) => Response | Promise<Response>} TestAnswer */
/** ai-accounts R21's keep-away setting as the stand-in holds it: `on` true, false, or null when it could not be read.
 *  @typedef {{on: boolean | null, reason: string | null, set_by: string | null, set_at: string | null}} TestKeepAway */
/**
 * The providers this module uses, as stand-ins that record what they were asked: what scheduler was handed
 * (`consumers`, `arms`, `starts`), capture's listeners, the governor's asks (`governed`) and the requests fetched; the
 * administrators, the governor's hold (a refusal's reason, or null) and the keep-away setting, each set by a test; and
 * the stand-ins themselves. A test may add a service a stand-in lacks (membership's `memberList` and `hostingAccess`,
 * public-read's `publishedList`, provenance's `counts`, credentials' `accountReferenceState`).
 * @typedef {Object} TestProviders
 * @property {TestConsumer[]} consumers
 * @property {TestListener[]} listeners
 * @property {number[]} arms
 * @property {string[][]} starts
 * @property {TestGovernorAsk[]} governed
 * @property {TestFetched[]} fetched
 * @property {Set<string>} admins
 * @property {{isAdministrator: (id: string) => boolean, memberList?: () => object, hostingAccess?: () => object}} membership
 * @property promotion promotion's instance over its own doubles (promotion names no kind for its instance yet)
 * @property {{register: (module: string, c: TestRegistration) => unknown, arm: () => Promise<unknown>,
 *             start: () => Promise<unknown>}} scheduler the stand-in, or a test's own (the real scheduler, whose answers
 *   state no kind yet)
 * @property {{on: (event: string, module: string, fn: (m: TestComputeEvent) => unknown) => {ok: true, event: string, module: string}}} capture
 * @property {string | null} governorHold
 * @property {{governorAdmit: (q: {host: string}) => {admitted: false, reason: string} | {admitted: true, wait_ms: number},
 *             governorReport: (q: {host: string, status: number}) => {recorded: true}}} governor
 * @property {TestKeepAway} keepAway
 * @property {{accountReferenceState?: () => object}} credentials
 * @property {{aiKeepAwayState?: () => unknown, aiKeptAway?: () => AiRefusal | null}} aiAccounts ai-accounts' two reads, as
 *   the stand-in answers them (the keep-away setting and its refusal); a test may hand its own setting, which may
 *   answer anything, or leave out either read
 * @property {(() => unknown)[]} identities
 * @property {{registerGroupIdentity: (source?: {readonly identity?: () => unknown}) => {ok: true} | {ok: false, reason: "PROVIDER_MALFORMED" | "PROVIDER_DECLARED", detail: string},
 *             publishedList?: () => object}} publicRead
 * @property {{counts: () => object}} [provenance]
 * @property {TestAnswer} answer
 * @property {(url: string | URL | Request, init?: TestFetchInit) => Promise<Response>} fetch
 */
/* The providers this module uses, as stand-ins that record what they were asked. */
/** @param {{admins?: string[]}} [options] @returns {TestProviders} */
export function providers({ admins = ["admin", "member:ada"] } = {}) {
  /** @type {TestConsumer[]} */
  const consumers = [];
  /** @type {TestListener[]} */
  const listeners = [];
  /** @type {number[]} */
  const arms = [];
  /** @type {string[][]} */
  const starts = [];
  /** @type {TestGovernorAsk[]} */
  const governed = [];
  /** @type {TestFetched[]} */
  const fetched = [];
  /** @type {TestProviders} */
  const p = {
    consumers, listeners, arms, starts, governed, fetched,
    admins: new Set(admins),
    membership: { isAdministrator: (id) => p.admins.has(id) },
    promotion: registrars().p,
    scheduler: {
      register(module, c) { consumers.push({ module, ...c }); return { ok: true, module, name: c.name, key: c.key }; },
      async arm() { arms.push(Date.now()); return null; },
      async start() { starts.push(consumers.map((c) => c.name)); return null; },
    },
    capture: { on(event, module, fn) { listeners.push({ event, module, fn }); return { ok: true, event, module }; } },
    governorHold: null,
    governor: {
      governorAdmit({ host }) { governed.push(["admit", host]); return p.governorHold ? { admitted: false, reason: p.governorHold } : { admitted: true, wait_ms: 0 }; },
      governorReport({ host, status }) { governed.push(["report", host, status]); return { recorded: true }; },
    },
    /* ai-accounts R21's keep-away state (N996; was credentials R52), as a stand-in coded to its requirement: off before
       any set; a test sets `keepAway` to what the setting answers (`on` true, false, or null when it could not be read). */
    keepAway: { on: false, reason: null, set_by: null, set_at: null },
    /* `credentials` is read for `recoveryCodesState` alone (R66); a test hands its own. */
    credentials: {},
    aiAccounts: {
      aiKeepAwayState: () => ({ ...p.keepAway }),
      /* ai-accounts R7: null while not kept away; otherwise its one AI_KEPT_AWAY refusal, its row as ai-accounts holds it,
         carrying the setting as `keep_away` (the three null when the setting could not be read). */
      aiKeptAway: () => (p.keepAway.on === false ? null : {
        ok: false, reason: "AI_KEPT_AWAY", code: "AI_KEPT_AWAY", check: AI_ACCOUNT_CHECKS.AI_KEPT_AWAY.check,
        translation: AI_ACCOUNT_CHECKS.AI_KEPT_AWAY.translation,
        detail: p.keepAway.on === true ? localize("ai-accounts.index.the_team_keeps_its_material", "the team keeps its material away from every assistant, so no account was read or used. Nothing was sent.")
          : localize("ai-accounts.index.whether_the_team_keeps_its", "whether the team keeps its material away from every assistant could not be read, so no account was read or used. Nothing was sent."),
        keep_away: p.keepAway.on === true ? { reason: p.keepAway.reason, set_by: p.keepAway.set_by, set_at: p.keepAway.set_at }
          : { reason: null, set_by: null, set_at: null } }),
    },
    /* public-read R34's registration door, as a stand-in coded to its requirement: once, a door `identity()`, else
       PROVIDER_MALFORMED; a second PROVIDER_DECLARED; each refusal registering nothing. `identities` holds what was
       registered, for a test to read through. */
    identities: [],
    publicRead: {
      registerGroupIdentity({ identity } = {}) {
        if (typeof identity !== "function") return registration.malformed;
        if (p.identities.length) return registration.declared;
        p.identities.push(identity); return registration.first;
      },
    },
    /* The domain's answer: a function of the URL, or a thrown error. */
    answer: () => new Response("", { status: 404 }),
    fetch: async (url, init) => { fetched.push({ url: String(url), init }); return p.answer(String(url), init); },
  };
  return p;
}

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"): the test's storage, which answers
   the plane's cursor but is not the providers' stated storage, and the stand-ins a test hands in `more`. */
/** @param v */
const unstated = (v) => v;

/**
 * How a test boots the module: the storage to boot again, the bindings, the stand-ins, the clock, and `more`, handed to
 * the module beside the stand-ins, each in place of the one of its name (a test's partial stand-ins for providers, so
 * its kind is left unstated: see `unstated` above).
 * @typedef {Object} BootOptions
 * @property {TestStorage | null} [st]
 * @property {SetupEnv} [env]
 * @property {TestProviders | null} [prov]
 * @property {(() => number) | null} [now]
 * @property [more]
 */
/**
 * Boot the module on a storage, as the plane does: record-core is made (and witnesses the first boot) before the
 * record's schema pass, then the module starts. `st` given boots the SAME database again, as a new Durable Object
 * instance over it (a later boot). Answers the module (`m`), the storage and the state it is on (`st`, `ctx`), the real
 * record-core, the stand-ins (`prov`), what `start` answered (`started`, the module's `StartAnswer`, which `setup.mjs`
 * keeps inside its class, so it is not named here) and the bindings.
 * @param {BootOptions} [options]
 */
export async function boot({ st = null, env = {}, prov = null, now = null, more = {} } = {}) {
  const store = st ? storage(st.db) : storage();
  const ctx = { storage: store };
  const record = recordOf(ctx);                 // the first-boot witness, before any table is made
  applyRecordSchema(store);                     // the record's schema pass (CREATE IF NOT EXISTS)
  const p = prov || providers();
  const deps = { record, membership: p.membership, credentials: p.credentials, aiAccounts: p.aiAccounts, promotion: p.promotion, scheduler: p.scheduler, capture: p.capture,
                 governor: p.governor, publicRead: p.publicRead, fetch: p.fetch, sleep: async () => {}, ...(now ? { now } : {}), ...more };
  const m = new InstanceSetup(unstated(ctx), env, deps);
  const started = await m.start();
  return { m, st: store, ctx, record, prov: p, started, env };
}

/* A `doAnswer` as the control plane's reads it (control-plane R23, R25):
   `ok: true` is an answer; `ok: false` below 500 is the store's own refusal, `refused` with its `reply`; anything else
   is a silence, carrying the correlation id of the store's `STORE_INTERNAL_ERROR` when it gave a well-formed one. */
const CORRELATION_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/* the store's reply is this module's own routes' answer (R2): its envelope is read member by member, each only where
   it is present (a member read where it is absent is undefined, as `in` finds it absent) */
/** @type {DoorRead} */
export const doAnswer = async (res) => {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  /* `out` was read from `r`, so `r` is held here */
  const reply = { status: r && typeof r.status === "number" ? r.status : 200, body: out };
  if ("ok" in out && out.ok === true) return { answered: true, result: "result" in out ? out.result : undefined, reply };
  if ("ok" in out && out.ok === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  const correlation = "reason" in out && out.reason === "STORE_INTERNAL_ERROR" && "correlation" in out && typeof out.correlation === "string"
    && CORRELATION_RE.test(out.correlation) ? out.correlation : undefined;
  return correlation ? { answered: false, result: undefined, correlation } : { answered: false, result: undefined };
};
/** @type {DoorJson} */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/**
 * The plane's door functions as this module's reports are handed them: `json`, `storeSilent`, `doAnswer` and, where the
 * plane hands it, `storeRefusal` (the store's own envelope at its status, with `extra` fields over it).
 * A `DoorIo` (setup.mjs's) whose `storeRefusal` is always handed.
 * @typedef {DoorIo & {storeRefusal: (out: DoorAnswer, extra?: {readonly [field: string]: unknown}) => Response}} TestIo
 */
/* The plane's two answers for a reply that is no answer: `storeSilent` (502, the correlation carried when given, no key
   otherwise) and `storeRefusal` (the store's own envelope at its status). `io` hands both, as control-plane does;
   `ioLegacy` hands no `storeRefusal`, as legacy-index's call sites do today. */
/** @type {TestIo} */
export const io = {
  json,
  storeSilent: (op, correlation = undefined) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op, correlation }, 502),
  /* the plane relays a refusal only with the reply `doAnswer` read; one without is the TypeError reading it raised */
  storeRefusal: (/** @type {DoorAnswer} */ out, /** @type {{readonly [field: string]: unknown}} */ extra = {}) => {
    const reply = out.reply;
    if (!reply) throw new TypeError(`Cannot read properties of ${reply} (reading 'body')`);
    return json({ ...reply.body, ...extra }, reply.status);
  },
  doAnswer,
};
/** @type {DoorIo} */
export const ioLegacy = { json: io.json, storeSilent: io.storeSilent, doAnswer };

/* The frame this module's routes pass on the instance (N348): `control-plane`'s door (its R25, R26, R35), which joins
   `instanceSetupOps` to its one route map. `control-plane` comes after this module in the order, so its tests are the
   ones that drive the real door; this is that door's behaviour as this module's routes meet it: an absent body is
   null, a body that is not JSON is 400 `BAD_JSON` before the route runs, an answer is `{ok: true, result}`, and a route
   that throws is 500 `STORE_INTERNAL_ERROR` with a correlation id and no stack, message or path. `null` for a route
   that is not this module's, so the caller answers it. */
/** @param {InstanceSetup} m @param {Request} req @returns {Promise<Response | null>} */
export async function frame(m, req) {
  const url = new URL(req.url);
  const op = url.pathname.slice(1);
  if (!Object.hasOwn(instanceSetupOps(m, url, null), op)) return null;
  /** @type {unknown} */
  let body = null;
  if (req.method === "POST") {
    const raw = await req.text();
    if (raw.trim() !== "") {
      try { body = JSON.parse(raw); }
      // fixtures-contract: store-door store-replies
      catch { return Response.json({ ok: false, reason: "BAD_JSON", detail: "the request body is not valid JSON" }, { status: 400 }); }
    }
  }
  try {
    /* the op is one of the routes (it was found above); each arm is an arrow, so it is called the same on its own */
    const route = instanceSetupOps(m, url, body)[op];
    if (!route) throw new TypeError("instanceSetupOps(...)[op] is not a function");
    const answer = await route();
    /* store-door R13 (K2157): a byte answer (R86's `grouplogo`) is a Response, returned as its owner made it */
    if (answer instanceof Response) return answer;
    return Response.json({ ok: true, result: answer });
  }
  catch {
    // fixtures-contract: store-door store-replies
    return Response.json({ ok: false, error: "internal error", reason: "STORE_INTERNAL_ERROR", code: "STORE_INTERNAL_ERROR",
                           correlation: webcrypto.randomUUID() }, { status: 500 });
  }
}

/** A stub whose fetch reaches this module's routes through `frame`, with `extra` answering any other path
 *  (`bootstrap`, `stats`, …).
 *  @param {InstanceSetup} m @param {{readonly [path: string]: (req: Request) => unknown}} [extra]
 *  @param {{silent?: string[]}} [options] the paths answered 500, as a store that does not answer
 *  @returns {RoomStub} */
export function stubOver(m, extra = {}, { silent = [] } = {}) {
  return {
    async fetch(input, init) {
      const req = input instanceof Request ? input : new Request(input, init);
      const path = new URL(req.url).pathname.slice(1);
      if (silent.includes(path)) return new Response("boom", { status: 500 });
      const mine = await frame(m, req);
      if (mine) return mine;
      /* each extra answer is an arrow, so it is called the same without `extra` as its receiver */
      const other = extra[path];
      if (other) return Response.json({ ok: true, result: await other(req) });
      return Response.json({ ok: false, error: "unknown op: " + path }, { status: 400 });
    },
  };
}
/** The Worker's environment over a stub: `STORE` reaching it under any name, beside `more`'s bindings.
 *  @param {RoomStub} stub @param {DeploymentEnv & {readonly CAPTURES?: Bucket, readonly PUBLISHED?: Bucket}} [more]
 *  @returns {ReportEnv} */
export const envOver = (stub, more = {}) => ({ STORE: { idFromName: (n) => n, get: () => stub }, ...more });

export { instanceSetupOps };

/* A small test counter in the style every module suite uses: the title names the requirement. */
/** A response's status and its body as JSON. @param {Response} res @returns {Promise<{status: number, body: unknown}>} */
export const read = async (res) => ({ status: res.status, body: await res.json() });

/**
 * The test's own additions to the registry's view: the schemes, and per space the forms the test's schemes are in.
 * @typedef {{identifier_schemes?: IdentifierScheme[], spaces?: {readonly [space: string]: {readonly forms?: SpaceForm[]}}}} TestViewAdds
 */
/** An identifier entities holds for an entity the test's seeding made, as the test reads it from entities' own table:
 *  the entity, the scheme and id, the basis as its JSON reads back, and who held it.
 *  @typedef {{entity_id: string, scheme: string, id: string, basis: unknown, by: string | null}} TestIdentHeld */
/** A line lines holds that the test's seeding drew, as the test reads it from lines' own table: its id, kind, ends and
 *  capacity, its validity and basis as their JSON reads back, and who asserted it.
 *  @typedef {{line_id: string, kind: string, from: string, to: string, capacity: string | null, valid: unknown, basis: unknown, by: string}} TestLineDrawn */
/**
 * The registry the test seeds into, and what the seeding wrote there: the real `entities` and `lines`, the entities
 * made (`ents`, by id), the identifiers held for them (`idents`) and the lines drawn (`drawn`), each read when asked.
 * @typedef {{entities: Entities, lines: LinesView, readonly ents: Map<string, EntityRow>, readonly idents: TestIdentHeld[],
 *            readonly drawn: TestLineDrawn[]}} TestRegistry
 */
/* The registry R50–R52 seed into: the REAL `entities` and `lines` over their own published world (lines' `linesWorld`,
   whose `w.ents` and `w.l` are the modules' real code over a real record). `view()` is what the active profiles add to the
   test profile's view, `{identifier_schemes, spaces}`: its schemes replace any of the same name and its forms in a space
   come before the held ones (the first form to match a value names it). `ents`, `idents` and `drawn` read what the
   real modules wrote, from their own tables, for a test to inspect; the world's own entities and lines are not among
   them. `captures` are the shas the record holds, for a line's basis to cite. */
/** @param {() => TestViewAdds} view @param {string[]} [captures] @returns {Promise<TestRegistry>} */
export async function registryOver(view, captures = []) {
  const { w } = linesWorld();
  captures.forEach((sha, i) => w.held(`INFO-2026-${String(7000 + i)}`, sha));
  const base = w.ents.view();
  const before = new Set(w.rows(`SELECT entity_id FROM entities`).map((r) => r.entity_id));
  const lineBefore = new Set(w.rows(`SELECT line_id FROM lines`).map((r) => r.line_id));
  /* lines' world always holds its schemes (its test view adds one), so the held list is there */
  const baseSchemes = base.identifier_schemes ?? [];
  w.ents.view = () => {
    const { identifier_schemes: added = [], spaces: more = {} } = view();
    const names = new Set(added.map((x) => x.scheme));
    /** @type {{[space: string]: {readonly label?: string, readonly forms?: SpaceForm[]}}} */
    const spaces = { ...base.spaces };
    for (const [k, v] of Object.entries(more)) spaces[k] = { ...(spaces[k] || {}), ...v, forms: [...(v.forms || []), ...((spaces[k] || {}).forms || [])] };
    return { ...base, identifier_schemes: [...baseSchemes.filter((x) => !names.has(x.scheme)), ...added], spaces, conflicts: [] };
  };
  /** @param {unknown} t @returns {unknown} */
  const json = (t) => { try { return JSON.parse(String(t)); } catch { return t; } };
  return {
    entities: w.ents, lines: w.l,
    get ents() { return new Map(w.rows(`SELECT * FROM entities ORDER BY entity_id`).filter((r) => !before.has(r.entity_id)).map((r) => [r.entity_id, r])); },
    get idents() { return w.rows(`SELECT * FROM entity_identifiers WHERE withdrawn_at IS NULL ORDER BY rowid`)
      .filter((r) => !before.has(r.entity_id)).map((r) => ({ entity_id: r.entity_id, scheme: r.scheme, id: r.id, basis: json(r.basis), by: r.held_by })); },
    get drawn() { return w.rows(`SELECT * FROM lines ORDER BY rowid`)
      .filter((r) => !lineBefore.has(r.line_id)).map((r) => ({ line_id: r.line_id, kind: r.kind, from: r.from_entity, to: r.to_entity, capacity: r.capacity, valid: json(r.valid_json),
                   basis: json(r.basis_json), by: r.asserted_by })); },
  };
}
