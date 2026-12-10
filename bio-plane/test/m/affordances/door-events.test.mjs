/* R39 at the door (E14, T51 fix round 5): the events' five vocabularies are in the answer `op=affordances` gives when the
   door composes it in a Worker isolate where `events` has not started. `events` registers itself as a connection owner at
   `start()`, which runs in the Durable Object only (events/index.mjs `start`); a Worker isolate that never hosted the
   Durable Object has no `events` in `connection-grammar`'s registry. The Miniflare plane runs both in one isolate, so it
   cannot show that; this test composes the door's answer in this Node process (events imported, never started, as in a
   Worker) over the real store, the Durable Object in Miniflare, asked as the door asks it. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { Miniflare } from "miniflare";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { owners } from "../../../src/connection-grammar/index.mjs";
import { DATED_KINDS, EVENT_KINDS, STATUSES, ROLES, RELATION_KINDS } from "../../../src/events/index.mjs";
import { affordancesOp, vocabulariesFor } from "../../../src/affordances.mjs";

const ENTRY = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "src", "plane", "index.mjs");
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY,
  script: readFileSync(ENTRY, "utf8"), modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "evv-plane", ADMIN_TOKEN: "adm-evv", MEMBER_TOKEN: "mem-evv", VERSION: "test",
              GOVERNOR_APPETITE_PER_MIN: "600000" },
});
after(() => mf.dispose());

/** An answer, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => v !== null && typeof v === "object";
/** The value at `path`, member by member, as reading `v.a.b` reads it: a member of null or undefined throws a TypeError,
 *  a member of any other value that is no object is undefined.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const get = (v, ...path) => {
  let cur = v;
  for (const k of path) {
    if (cur === null || cur === undefined) throw new TypeError(`Cannot read properties of ${cur} (reading '${k}')`);
    cur = isAnswer(cur) ? cur[k] : undefined;
  }
  return cur;
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the test door's `doAnswer`,
   which hands back the stub's answer as it came, its result read off the store's JSON, where affordances'
   `AffordancesDoor` states it answers its `StoreAnswer`: affordances offers no reader of a `StoreAnswer` from JSON, and a
   kind written for it here would relabel affordances' own (S4). It waits on affordances. */
/** @param {*} v @returns {*} */
const unstated = (v) => v;

/* The few members of Miniflare this test uses (the tool's description of `miniflare` leaves the namespace's kind
   unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's fetch, whose
   answer's JSON is read here. */
/** @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => isAnswer(v) && typeof v.get === "function" && typeof v.idFromName === "function";
/** Miniflare, held as the one member asked for a namespace: its answer is read as unknown and guarded above.
 *  @typedef {{getDurableObjectNamespace(binding: string): Promise<unknown>}} Spaces */
/** @param {unknown} v @returns {v is Spaces} */
const isSpaces = (v) => isAnswer(v) && typeof v.getDurableObjectNamespace === "function";
/** The Miniflare made, as `Spaces`: one without the member throws a TypeError, as calling it did.
 *  @param {unknown} made @returns {Spaces} */
const spacesOf = (made) => { if (!isSpaces(made)) throw new TypeError("mf.getDurableObjectNamespace is not a function"); return made; };
/** The namespace Miniflare answers for STORE; anything else throws a TypeError, as calling its members would.
 *  @returns {Promise<Namespace>} */
const storeNamespace = async () => {
  /** @type {unknown} */
  const ns = await spacesOf(mf).getDurableObjectNamespace("STORE");
  if (!isNamespace(ns)) throw new TypeError("Miniflare answered no Durable Object namespace for STORE");
  return ns;
};
/** What the door's `json` answers, as this test hands it in. @typedef {{status: number, json(): Promise<unknown>}} Reply */
/** @param {unknown} v @returns {v is Reply} */
const isReply = (v) => isAnswer(v) && typeof v.json === "function";

/** The events' five vocabularies, each with its owner's values, in the order the door's answer is read.
 *  @type {ReadonlyArray<readonly [string, readonly string[]]>} */
const FIVE = [["event_kinds", EVENT_KINDS], ["dated_fact_kinds", DATED_KINDS], ["event_statuses", STATUSES],
  ["participant_roles", ROLES], ["event_relation_kinds", RELATION_KINDS]];

/* the door's arm, over the real store, in an isolate where events never started */
/** @param {string} [query] @returns {Promise<{status: unknown, result: unknown}>} */
async function door(query = "") {
  const ns = await storeNamespace();
  const real = ns.get(ns.idFromName("bio"));
  /* the store's answer as the door reads it (`doAnswer`'s shape, which lives in a later module): the real Durable Object's body */
  const stub = { fetch: /** @param {string} u */ async (u) => { const b = await (await real.fetch(String(u))).json(); return { answered: true, result: get(b, "result") ?? b }; } };
  /** @param {unknown} body @param {number} status @returns {Reply} */
  const json = (body, status) => ({ status, json: async () => body });
  /** @param {unknown} r */
  const doAnswer = async (r) => r;
  /** @param {string} op @returns {never} */
  const storeSilent = (op) => { throw new Error(`store silent: ${op}`); };
  /** @param {unknown} out @returns {never} */
  const storeRefusal = (out) => { throw new Error(`store refused: ${JSON.stringify(out)}`); };
  /** @type {unknown} the door's answer: what `json` above made */
  const res = await affordancesOp(new URL(`http://x/api/?op=affordances${query}`), stub,
    { json, doAnswer: unstated(doAnswer), storeSilent, storeRefusal, gate: { needs: () => null, mode: () => "session" }, viewer: null, identity: null, author: null, by: null,
      storeName: "t", cls: "admin" });
  const status = get(res, "status");
  if (!isReply(res)) throw new TypeError("res.json is not a function");
  return { status, result: get(await res.json(), "result") };
}

test("R39: this isolate has not started events (the Worker's case)", () => {
  assert.equal(owners().some((o) => o.owner === "events"), false);
});

test("R39: the door's op=affordances answer holds the events' five vocabularies, the owner's values, a word each", async () => {
  const { status, result } = await door();
  assert.equal(status, 200);
  const v = get(result, "vocabularies");
  for (const [key, values] of FIVE) {
    assert.ok(get(v, key), `${key} is in the door's answer`);
    assert.deepEqual(get(v, key, "values"), [...values], key);
    for (const val of values) assert.equal(typeof get(v, key, "words", val, "word"), "string", `${key}.${val} has a word`);
  }
});

test("R39: a role's word at the door is the one the Durable Object composes (the owner's registered word), not a provisional one", async () => {
  const { result } = await door();
  const ns = await storeNamespace();
  const fromStore = (await (await ns.get(ns.idFromName("bio")).fetch("http://do/affordancevocab")).json());
  const stored = get(get(fromStore, "result") ?? fromStore, "events_vocabularies");
  assert.deepEqual(get(result, "vocabularies", "participant_roles"), get(stored, "participant_roles"));
  for (const r of ROLES) assert.notEqual(get(result, "vocabularies", "participant_roles", "words", r, "provisional"), true, r);
});

test("R39: vocabulariesFor, which both arms of the door use, fills only the five, only from a well-formed store answer, and leaves the rest", () => {
  const good = { values: ["x"], words: { x: { word: "x" } } };
  const withStore = vocabulariesFor(null, unstated({ events_vocabularies: { event_kinds: good, line_kinds: good, participant_roles: { values: "no" } } }));
  assert.deepEqual(withStore.event_kinds, good);
  assert.equal(Object.hasOwn(withStore, "participant_roles"), false, "a malformed vocabulary is left out");
  assert.notDeepEqual(withStore.line_kinds, good, "only the events' five are carried");
  assert.equal(Object.hasOwn(vocabulariesFor(null, {}), "event_kinds"), false, "a store that carries none leaves them out, never empty");
  assert.equal(Object.hasOwn(vocabulariesFor(null), "event_kinds"), false);
});
