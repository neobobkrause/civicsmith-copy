/* The REAL plane behind the served `capture` page, for this module's fix-round-10 tests (K4990, K4993, K4995: a test takes another module's answer from the
 * provider's own code, never builds it). Miniflare (real DO and R2) loaded from the plane's file path as `t51-seam-g126h.test.mjs` does; every request the page makes is
 * forwarded to the real door with the founder's session, its raw body (a File) as bytes. `deferred` is the one named edit tests make to a real upload answer: the live
 * door defers a picture's reading (K4428: why is open for the redeploy), the local one reads it inline. */
import "../../sandbox.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { generate } from "../../corpus.mjs";
import { open, fill, press, idle } from "./page.mjs";
/** @import { RequestInit, Response as MfResponse } from "miniflare" */
/** @import { CorpusRecipe } from "../../corpus.mjs" */
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */

/* ------------------------------------------------------------------ reading what the door answers
 *
 * The door's answers are this module's own (R2, case 6): read member by member, as the plain reads they replace read
 * them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = isMembers(at) ? at[k] : undefined;
  }
  return at;
};
/** `const { a, b, ...rest } = v`: v's own members but those named, as object rest takes them; null or undefined throws
 *  the TypeError destructuring it did. @param {unknown} v @param {...string} named @returns {Members} */
const rest = (v, ...named) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot destructure '${v}' as it is ${v}.`);
  /** @type {{[member: string]: unknown}} */
  const out = {};
  /* an object's own members, a text's characters; a number or a boolean has none */
  const entries = isMembers(v) ? Object.entries(v) : typeof v === "string" ? Object.entries(v) : [];
  for (const [k, x] of entries) if (!named.includes(k)) out[k] = x;
  return out;
};

/** The founder's session, as a request's header. @typedef {{authorization: string}} Auth */
/** What the page's plane hands back for an op: the door's status and its JSON. @typedef {{status: number, json: unknown}} DoorAnswer */
/** The page's plane table: each op forwarded to the door. @typedef {{[op: string]: (req: PageRequest) => Promise<DoorAnswer>}} DoorTable */
/** Named edits of one real answer, by op. @typedef {{readonly [op: string]: (json: unknown) => unknown}} Edits */
/**
 * @typedef {Object} RealPlane
 * @property {(url: string, init?: RequestInit<{}>) => Promise<MfResponse>} door
 * @property {() => Promise<Auth>} founder
 * @property {(auth: Auth, edit?: Edits) => DoorTable} viaDoor
 * @property {(json: unknown) => unknown} deferred
 * @property {(auth: Auth, recipe: CorpusRecipe, name: string, edit?: Edits) => Promise<Page>} uploaded
 * @property {(p: Page, drawn: () => unknown, steps?: number) => Promise<unknown>} ticksUntil
 * @property {() => Promise<void>} dispose
 */

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ORIGIN = "https://group.example";
/* every op the capture screen's flows reach on the way from an upload to its reading */
const OPS = ["captureupload", "allocid", "promote", "heldat", "heldcaptures", "opencaptures", "capturerequests", "reading", "readheld", "search", "projectlist", "image", "memberlist", "captureseenin", "select", "release", "heldsetaside", "heldrestore"];

/** @param {string} tag @returns {RealPlane} */
export function realPlane(tag) {
  const ADM = `adm-${tag}-0123456789abcdef`, PASSWORD = `the founder's long password, ${tag}`;
  const mf = new Miniflare({
    modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
    modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
    compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
    durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
    bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: `mem-${tag}-0123456789abcdef`, PROBE_TOKEN: `prb-${tag}-0123456789abcdef`, VERSION: "4.7.2", INSTANCE_NAME: `${tag}-town` },
  });
  /** @param {string} url @param {RequestInit<{}>} [init] @returns {Promise<MfResponse>} */
  const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);

  /** @returns {Promise<Auth>} */
  async function founder() {
    await (await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) })).arrayBuffer();
    const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
    assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
    return { authorization: `Bearer ${get(signed, "result", "token")}` };
  }

  /* the page's plane table: each op forwarded to the real door; `edit[op]` is a NAMED edit of one real answer. The table
     is built member by member, the object `Object.fromEntries` made, so no host kind is handed to the page as the
     product's (R15); each request is a literal handed straight to the door, its headers the object the spreads made. */
  /** @param {Auth} auth @param {Edits} [edit] @returns {DoorTable} */
  function viaDoor(auth, edit = {}) {
    /** @type {DoorTable} */
    const table = {};
    for (const op of OPS) table[op] = async (req) => {
      const has = req.init.body !== undefined;
      const raw = has && typeof req.init.body !== "string" ? Buffer.from(await req.init.body.arrayBuffer()) : null;
      const address = `/api/?${new URLSearchParams(req.query)}`;
      const headers = raw ? { ...auth } : { ...auth, "content-type": "application/json" };
      const r = has ? await door(address, { method: "POST", headers, body: raw || req.init.body })
                    : await door(address, { method: "GET", headers });
      /** @type {unknown} */
      const json = await r.json();
      const named = edit[op];
      return { status: r.status, json: named ? named(json) : json };
    };
    return table;
  }

  /* the upload answer given `reading_pending: true` and no reading of its own */
  /** @param {unknown} json @returns {unknown} */
  const deferred = (json) => {
    if (!isMembers(json) || !json.result) return json;
    const answer = rest(json.result, "reading", "text_units", "completeness");
    const document = rest(answer.document || {}, "reading", "text_units");
    return { ...json, result: { ...answer, ...(answer.document ? { document } : {}), reading_pending: true } };
  };

  /* a generated file uploaded through the served File tab, and the page after the promotion has settled */
  /** @param {Auth} auth @param {CorpusRecipe} recipe @param {string} name @param {Edits} [edit] @returns {Promise<Page>} */
  async function uploaded(auth, recipe, name, edit = {}) {
    const f = generate(recipe), bytes = Buffer.from(await f.bytes());
    /* `{ captureupload: deferred, ...edit }`, as the spread makes it: the deferred upload, then each named edit */
    /** @type {{[op: string]: (json: unknown) => unknown}} */
    const edits = { captureupload: deferred };
    for (const [op, named] of Object.entries(edit)) edits[op] = named;
    const p = await open("/app/capture/file", { plane: viaDoor(auth, edits) });
    fill(p, { "ci-file": new File([bytes], name, { type: f.type }), "ci-how-made": true, "ci-where": "City hall", "ci-what": "The scan." });
    await press(p, "captureupload");
    await p.clock.tick(1);
    await idle(p, 3000);
    return p;
  }

  /* the page's clock is ticked, a step of thirty seconds at a time, until what the test waits for is drawn (the plane's own jobs run on its alarm, however loaded the
     machine is): a bound of counts, never a time (R66) */
  /** @param {Page} p @param {() => unknown} drawn @param {number} [steps] @returns {Promise<unknown>} */
  async function ticksUntil(p, drawn, steps = 20) {
    for (let i = 0; i < steps && !drawn(); i++) { await p.clock.tick(i === 0 ? 21000 : 30000); await idle(p, 3000); }
    return drawn();
  }

  return { door, founder, viaDoor, deferred, uploaded, ticksUntil, dispose: () => mf.dispose() };
}
