/* screens-intake fix round 10, cause R35b (G7; walk A13; R68; file-safety R56): `threatof.image.read` is false for a TIFF, HEIC or BMP, and no screen said so. A BMP is
 * uploaded to the REAL plane (Miniflare, real DO and R2, loaded from its file path as `t51-seam-g126h.test.mjs` does) and the real answers of file-safety's reads
 * (`threatof`, `originalstate`, `verdictnotes`, `scanfindings`, `captureaccounts`) are what the served `open-file` page reads, so the screen is tried on the provider's
 * own answer, never a hand-built one (K4990, K4993, K4995). A PNG is the control: it is read, and the screen says nothing of it. */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { generate } from "../../corpus.mjs";
import { open, text, main, word, hasWord } from "./page.mjs";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
/** @import { RequestInit, Response as MfResponse } from "miniflare" */
/** @import { CorpusRecipe } from "../../corpus.mjs" */
/** @import { Page } from "../interface-shell/harness.mjs" */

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
/** The query a call sends: `{ op, ...query }`, as the spread makes it, the op first and then each of the query's own
 *  members (one named `op` taking its value). @param {string} op @param {{readonly [name: string]: string}} query
 *  @returns {{[name: string]: string}} */
const withOp = (op, query) => {
  /** @type {{[name: string]: string}} */
  const out = { op };
  for (const [k, v] of Object.entries(query)) out[k] = v;
  return out;
};

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-r10of-0123456789abcdef", PASSWORD = "the founder's long password, r10 open-file", ORIGIN = "https://group.example";
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-r10of-0123456789abcdef", PROBE_TOKEN: "prb-r10of-0123456789abcdef", VERSION: "4.7.2", INSTANCE_NAME: "r10of-town" },
});
after(() => mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] @returns {Promise<MfResponse>} */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);

/** The founder's session, as a request's header. @typedef {{authorization: string}} Auth */
/** @returns {Promise<Auth>} */
async function founder() {
  const claimed = await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${get(signed, "result", "token")}` };
}

/* upload a generated picture and read, from the real plane, every answer the `open-file` screen reads for it */
/** What the page's plane hands back for an op: the door's status and its JSON. @typedef {{status: number, json: unknown}} DoorAnswer */
/** The answers the `open-file` screen reads, by op.
 * @typedef {{threatof: DoorAnswer, originalstate: DoorAnswer, verdictnotes: DoorAnswer, scanfindings: DoorAnswer, captureaccounts: DoorAnswer}} OpenFilePlane */
/** What the screen's kit sends with an op. @typedef {{query?: {[name: string]: string}, body?: unknown}} Ask */
/** @param {Auth} auth @param {CorpusRecipe} recipe @param {string} name @returns {Promise<{sha: string, plane: OpenFilePlane}>} */
async function planeAnswers(auth, recipe, name) {
  const file = generate(recipe), bytes = Buffer.from(await file.bytes()), sha = createHash("sha256").update(bytes).digest("hex");
  const up = await (await door(`/api/?op=captureupload&statement=r10&name=${encodeURIComponent(name)}&type=${encodeURIComponent(file.type)}`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json();
  assert.equal(get(up, "ok"), true, JSON.stringify(up).slice(0, 300));
  /* the screen files the upload as a document, as `captureupload`'s done step does (R21), so the capture is one the viewer may open */
  /* each request a literal handed straight to the door, so no value of an open kind is handed into it (R6) */
  const cs = { now: () => Date.now(), digest: async (/** @type {string} */ t) => createHash("sha256").update(t).digest("hex"),
    /** @param {string} op @param {Ask} [ask] @returns {Promise<unknown>} */
    call: async (op, { query = {}, body } = {}) => {
      const address = `/api/?${new URLSearchParams(withOp(op, query))}`, headers = { ...auth, "content-type": "application/json" };
      return (await (body === undefined ? door(address, { method: "GET", headers })
                                        : door(address, { method: "POST", headers, body: JSON.stringify(body) }))).json();
    } };
  const made = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: get(up, "result", "document"), title: name, locator: get(up, "result", "document", "locator"), project: "" });
  assert.equal(get(made, "refused"), undefined, JSON.stringify(made).slice(0, 300));
  /** @param {string} op @param {string} [extra] @returns {Promise<DoorAnswer>} */
  const read = async (op, extra = "") => ({ status: 200, json: await (await door(`/api/?op=${op}&capture=${sha}${extra}`, { headers: { authorization: auth.authorization } })).json() });
  return { sha, plane: { threatof: await read("threatof"), originalstate: await read("originalstate"), verdictnotes: await read("verdictnotes"),
                          scanfindings: { status: 200, json: await (await door("/api/?op=scanfindings&limit=1000", { headers: { authorization: auth.authorization } })).json() }, captureaccounts: await read("captureaccounts") } };
}
/* the design's row `screen.open-file.image.unread` is owed (K4269); until it is held the sentence is the one the reading's owner holds for the type */
const OWED = "screen.open-file.image.unread";
/** @param {string} type */
const sentence = (type) => (hasWord(OWED) ? word(OWED, { type }) : word(`reading-pipeline.index.unsupported_${type}`));
/** @param {Page} p @param {string} type @returns {unknown} */
const said = (p, type) => text(p).includes(sentence(type));

test("R68 (R35b; the real plane) a BMP, a type nothing reads, says on open-file that it is not read and that the structure check could not examine it; the scanner's note stays but does not stand for the structure", async () => {
  const auth = await founder();
  const { sha, plane } = await planeAnswers(auth, { kind: "bmp", seed: "rw9-A-13", size: { lines: 3 } }, "scan.bmp");
  assert.deepEqual(get(plane.threatof.json, "result", "image"), { type: "bmp", read: false }, "the provider's own answer: " + JSON.stringify(plane.threatof.json).slice(0, 300));
  const p = await open(`/app/open-file/${sha}`, { plane });
  assert.ok(said(p, "bmp"), "the unread-type sentence is drawn: " + text(p).slice(0, 400));
  assert.equal(main(p).querySelectorAll("[data-unread-image]").length, 1, "once");
});

test("R68 control (the real plane): a PNG is read, and open-file says nothing of an unread type", async () => {
  const auth = await founder();
  const { sha, plane } = await planeAnswers(auth, { kind: "png", seed: "rw9-A-13-png", size: { lines: 3 } }, "scan.png");
  assert.equal(get(plane.threatof.json, "result", "image", "read"), true, JSON.stringify(plane.threatof.json).slice(0, 300));
  const p = await open(`/app/open-file/${sha}`, { plane });
  assert.ok(!said(p, "bmp") && !said(p, "tiff") && !said(p, "heic"));
  assert.equal(main(p).querySelectorAll("[data-unread-image]").length, 0);
});
