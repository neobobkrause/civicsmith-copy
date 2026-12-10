/* plane R36 (the AI path of the transcriber), the provider's run of the `transcribe-answer` contract (fix round 10; K5202, plan item 101 (4)(a)): the users'
   hand-built `transcribe` answers (extraction, reading-pipeline) are stated as data, `{ok: true, engine, version, pages: [{page, text}]}`, and this test runs
   that contract against the REAL AI path: `transcriberOf(...).transcription(...).transcribe`, the function a caller is handed, over a held scan, with
   agent-worker's `/transcribe` answering the shape the users state. The path's answer is the users' answer plus what it adds (`asked`, `sent`, `owed`), and each
   field the users read is checked on what the path answers. */
import "../../../src/store-assembly/register.mjs";   /* R68: the start's registration before any op table is read */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { store } from "./fixture.mjs";
import { transcriberOf } from "../../../src/store-assembly/transcribe.mjs";
/** @import { PlaneHost } from "../../../src/plane/store.mjs" */

/** The fixture's state, a stand-in over node:sqlite, as the Store takes it and hands it to each module's `…Of` (plane's
 *  `PlaneHost`, which store-assembly leaves unstated). @param {PlaneHost} ctx @returns {PlaneHost} */
const host = (ctx) => ctx;
/** A value a member is read off, as the language reads it: anything but undefined and null. Here: the AI path's answer and what the stand-in was posted, read by member.
 *  @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below walks or maps; anything else throws a `TypeError`, as walking or mapping it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** A value whose own keys are listed: undefined or null throws the `TypeError` listing them threw.
 *  @param {unknown} v @param {string} what @returns {{}} */
const keyed = (v, what) => { if (v === undefined || v === null) throw new TypeError(`Cannot convert undefined or null to object (${what})`); return v; };
/** A value the code below reads a member of: absent, it throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };

const SCAN = new Uint8Array(readFileSync(fileURLToPath(new URL("../../../../pdf-worker/test/fixtures/scan-dct-page.pdf", import.meta.url))));
const SENTINEL = "sk-ant-SENTINEL-R36-TRANSCRIBE-ANSWER";
/** @param {Uint8Array} b */
const shaOf = (b) => createHash("sha256").update(b).digest("hex");

/* the evidence bucket (`CAPTURES`), in memory: the scan held as its digest's object */
function bucket() {
  const held = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  const object = (/** @type {string} */ k, /** @type {Uint8Array} */ b) => ({ key: k, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) });
  return { held,
    async put(/** @type {string} */ k, /** @type {unknown} */ v) { const b = v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)); held.set(k, b); return { key: k, size: b.length }; },
    async get(/** @type {string} */ k) { return held.has(k) ? object(k, must(held.get(k), "held.get(k)")) : null; },
    async head(/** @type {string} */ k) { return held.has(k) ? { key: k, size: must(held.get(k), "held.get(k)").length } : null; },
    async delete(/** @type {string} */ k) { held.delete(k); },
    async list() { return { objects: [...held.keys()].map((key) => ({ key })), truncated: false }; } };
}

/* agent-worker's `/transcribe`, answering the shape the users state: one text per page asked */
function worker() {
  /** @type {unknown[]} the bodies posted, each read member by member */
  const seen = [];
  return { seen, fetch: async (/** @type {unknown} */ u, /** @type {unknown} */ init) => {
    /** @type {unknown} */
    const body = JSON.parse(String(at(init, "body")));
    seen.push(body);
    const answer = { ok: true, engine: "claude-test", version: "2026-01", pages: list(at(body, "pages"), "body.pages").map((p) => ({ page: at(p, "page"), text: `AI text of page ${at(p, "page")}` })),
      not_transcribed: [], usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_cost_usd: 0 }, calls: list(at(body, "pages"), "body.pages").length };
    return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json" } });
  } };
}

/* the users' answer, as they state it: `transcribe({account, capture_sha, pages})` answers `{ok, engine, version, pages}`, the pages by number */
/** @param {number[]} pages */
async function answerOf(pages) {
  const evidence = bucket(), w = worker();
  const x = await store({ env: { CAPTURES: evidence, AGENT_WORKER: w } });
  const d = shaOf(SCAN);
  await evidence.put(`bio/captures/${d}`, SCAN);
  const tx = transcriberOf(host(x.ctx), x.env).transcription({ member: "member:ann", project: null, at: "2026-10-25T00:00:00Z" });
  /* the account as the users hand it, `ok` beside the members the path reads */
  const account = { ok: true, kind: "apikey", level: "member", key: SENTINEL };
  const answer = await tx.transcribe({ account, capture_sha: d, pages });
  return { answer, seen: w.seen, d };
}

test("R36 (the transcribe-answer contract, extraction and reading-pipeline): the AI path answers `{ok: true, engine, version, pages: [{page, text}]}` for the pages asked, the users' shape, with the pages sent and owed named", async () => {
  const { answer, seen, d } = await answerOf([0]);
  assert.equal(answer.ok, true, JSON.stringify(answer));
  assert.equal(typeof at(answer, "engine"), "string", "the engine is named");
  assert.ok(Number(at(answer, "engine", "length")) > 0);
  assert.equal(typeof at(answer, "version"), "string", "the version is named");
  const pages = at(answer, "pages");
  assert.ok(isList(pages) && pages.length === 1, "one text per page sent");
  for (const p of list(at(answer, "pages"), "answer.pages")) {
    assert.deepEqual(Object.keys(keyed(p, "p")).sort(), ["page", "text"], "each page is {page, text}, nothing more");
    assert.equal(typeof at(p, "page"), "number", "the page is a number, as the users ask it");
    assert.equal(typeof at(p, "text"), "string");
  }
  assert.deepEqual(list(at(answer, "pages"), "answer.pages").map((p) => at(p, "page")), [0]);
  assert.deepEqual(at(answer, "sent"), [0], "the page the path sent is the page asked");
  assert.deepEqual(at(answer, "asked"), [0]);
  assert.deepEqual(at(answer, "owed"), []);
  assert.equal(seen.length, 1, "one post to agent-worker");
  assert.equal(at(seen[0], "capture_sha"), d);
});

test("R36 (the transcribe-answer contract): the answer's pages follow the pages asked, in order, and a page the scan does not have is named, never answered", async () => {
  const { answer } = await answerOf([0, 0]);
  assert.equal(answer.ok, true);
  assert.deepEqual(list(at(answer, "pages"), "answer.pages").map((p) => at(p, "page")), [0], "a page asked twice is answered once");
  const { answer: missing } = await answerOf([1]);
  assert.equal(missing.ok, false, "a page the scan does not have is not answered as text");
  assert.equal(at(missing, "pages"), undefined);
});
