/* agent-steps — THE READERS THE SHELL SHARES, AND THE HOST (R43–R49), at the module's interface. Pure but for the host
 * arms, which drive `driveHarness` with recording hosts over the fake plane. Every arm that admits has its refusing or
 * absent counterpart beside it (K874). */
import "../../bio-plane/test/sandbox.mjs";
import { driveHarness, planeAnswer, textOnly, toolContent, droppedNote, loadableLayers, loadLayer, modelHalf,
         MEANING_ARM, RESPONSE_ID, SEGMENT_END_BY } from "../src/index.mjs";
import { MEANING } from "../../bio-plane/src/query.mjs";
import { MODEL_FOR_MODE } from "../../agent-model/src/model.mjs";
import { ACCOUNT } from "./account.mjs";
import { HOST, askPlane } from "./shell.mjs";
import { world, AIK, PACK } from "./world.mjs";
import { MEANING_ARMS } from "./plane-meaning.mjs";
import { member } from "../src/kinds.mjs";
/** @import { Json, JsonList, JsonObject } from '../../agent-harness/src/harness.mjs' */
/** @import { Asked, Clocked, DriveOptions, Host } from '../src/index.mjs' */
/** @import { Meter } from '../../agent-model/src/model.mjs' */
/** @import { WorldInit } from './world.mjs' */

let pass = 0, fail = 0;
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${JSON.stringify(got)}`}`);
  ok ? pass++ : fail++;
};
const section = (/** @type {string} */ s) => console.log(`\n--- ${s} ---`);
/** The keys of a JSON value, as `Object.keys(v)` reads them: of null a TypeError. @param {Json} v @returns {string[]} */
const keysOf = (v) => {
  if (v === null) throw new TypeError("Cannot convert undefined or null to object");
  return Object.keys(v);
};
/** A check-mode run's judgements with nothing reported and nothing found: what world.mjs's `CHECK()` makes, as plain
 *  JSON (its lists are stated `unknown[]` there, which `driveHarness`'s judgements cannot take). @returns {JsonList} */
const CHECK_JSON = () => [{ targets: [] }, { reports: [] }, { candidates: [] }, {}];

section("R44 · a plane answer is read as one of three outcomes, by one function");
{
  /** @type {Asked} */
  const silent = { reached: false, detail: "no route" };
  t("R44: a plane that did not answer is {at, silent: asked}", planeAnswer(silent, "airun"), { at: "airun", silent });
  const refused403 = planeAnswer({ reached: true, status: 403, body: { ok: false, reason: "R1", code: "C1", check: "C-1.1" } }, "x");
  t("R44: a status other than 200 is refused: the code from the body's reason, then code; check; `plane` the whole body unchanged",
    [refused403.at, refused403.refused?.code, refused403.refused?.check, refused403.refused?.plane], ["x", "R1", "C-1.1", { ok: false, reason: "R1", code: "C1", check: "C-1.1" }]);
  const envOk = planeAnswer({ reached: true, status: 200, body: { ok: false, code: "E2" } }, "x");
  t("R44: an envelope whose ok is not true is refused, its code taken from the envelope", [envOk.refused?.code, envOk.refused?.at], ["E2", "x"]);
  const nested = planeAnswer({ reached: true, status: 200, body: { ok: true, result: { ok: false, reason: "MEANING_ROWS_UNKNOWN_ARM", check: "C-23.2" } } }, "meaningrows");
  t("R44: a refusal inside a well-formed 200 answer (ok: true, result.ok: false) is a refusal, the inner code and check kept, never a row-less answer",
    [nested.refused?.code, nested.refused?.check, nested.result ?? null], ["MEANING_ROWS_UNKNOWN_ARM", "C-23.2", null]);
  const result = planeAnswer({ reached: true, status: 200, body: { ok: true, result: { rows: [1] } } }, "x");
  t("R44 (control): a 200 whose inner result states no ok is a result, the inner object", [result.result, result.refused ?? null, result.silent ?? null], [{ rows: [1] }, null, null]);
  const bare = planeAnswer({ reached: true, status: 200, body: { ok: true, hits: [] } }, "x");
  t("R44 (control): with no inner result the envelope is the result", bare.result, { ok: true, hits: [] });
  t("R44: it never throws, whatever it is handed", [planeAnswer({ reached: true, status: 200, body: null }, "x").at, planeAnswer({ reached: true, status: 500, body: "text" }, "x").refused?.at], ["x", "x"]);
  /** @type {Asked} */
  const asked = { reached: true, status: 200, body: { ok: true, result: { a: 1 } } };
  const before = JSON.stringify(asked);
  planeAnswer(asked, "x");
  t("R44: pure: the input is not changed", JSON.stringify(asked), before);
}

section("R45 · what a read hands the model of a file is the text the readers extracted, never its bytes");
{
  const b64 = "QUJD".repeat(80);
  /** @type {JsonList} */
  const intBytes = Array.from({ length: 64 }, (_, i) => i % 256);
  /** @type {JsonList} */
  const shortBytes = Array.from({ length: 63 }, (_, i) => i);
  /** @type {JsonObject} */
  const answer = { text: "the extracted text", blob: b64, url: "data:application/pdf;base64,AAAA", raw: "\u0000\u0001binary\u0002", bytes: 1234,
                   active: ["a", "b"], ints: intBytes, list: ["keep", b64], short: shortBytes };
  const frozen = JSON.stringify(answer);
  const { content, dropped } = textOnly(answer);
  t("R45: a base64 run of 256 characters or more, a data URL, a binary string and a byte array of 64+ are each removed and named by path",
    dropped.map((d) => d.path).sort(), ["blob", "ints", "list[1]", "raw", "url"].sort());
  const short = member(content, "short");
  const shortLength = Array.isArray(short) ? short.length : member(short, "length");
  t("R45: every other value is kept as it was: text, an `active` list, a numeric `bytes`, a short integer array",
    [member(content, "text"), member(content, "active"), member(content, "bytes"), shortLength, member(content, "list")], ["the extracted text", ["a", "b"], 1234, 63, ["keep"]]);
  t("R45: the input is never changed", JSON.stringify(answer), frozen);
  t("R45 (control): a 255-character base64-looking string is kept", textOnly({ s: "QUJD".repeat(63) + "QUJ" }).dropped, []);
  const tool = toolContent(answer);
  t("R45: toolContent hands {answer, bytes_dropped} with the drop named when something was dropped", [keysOf(tool.content).sort(), typeof member(tool.content, "bytes_dropped"), tool.dropped.length], [["answer", "bytes_dropped"], "string", 5]);
  const clean = toolContent({ text: "x" });
  t("R45 (control): nothing dropped, the content is the answer itself and droppedNote is null", [clean.content, clean.dropped, droppedNote(clean.dropped), droppedNote(null)], [{ text: "x" }, [], null, null]);
  t("R45: droppedNote names each drop by path", [droppedNote(dropped)?.includes("blob"), droppedNote(dropped)?.includes("raw")], [true, true]);
}

section("R46 · the pack's suggestions layer is loadable only when the switch that governs the act is on");
{
  /** @type {JsonObject} */
  const pack = { disclosed: { other: "other text", suggestions: "suggestions text", more: "more text" } };
  t("R46: switch off: loadableLayers omits suggestions", loadableLayers(pack, false), ["other", "more"]);
  t("R46: switch on (=== true): it is among them", loadableLayers(pack, true), ["other", "suggestions", "more"]);
  t("R46: anything but === true is off", [loadableLayers(pack, "true"), loadableLayers(pack, 1), loadableLayers(pack, undefined)], [["other", "more"], ["other", "more"], ["other", "more"]]);
  /** @type {{layers: string[], pack: JsonObject | null}} */
  const off = { pack, layers: loadableLayers(pack, false) };
  /** @type {{layers: string[], pack: JsonObject | null}} */
  const on = { pack, layers: loadableLayers(pack, true) };
  const refusedOff = loadLayer(off, { name: "suggestions" });
  t("R46: loadLayer refuses suggestions when off, naming the switch, and admits it when on", [refusedOff.error, /suggestions/.test(String(refusedOff.content)), /switch/.test(String(refusedOff.content)), loadLayer(on, { name: "suggestions" })],
    [true, true, true, { content: "suggestions text" }]);
  t("R46: a name the pack does not hold is refused in either state", [loadLayer(off, { name: "nope" }).error, loadLayer(on, { name: "nope" }).error], [true, true]);
  t("R46 (control): every other layer is loadable in both", [loadLayer(off, { name: "other" }), loadLayer(on, { name: "more" })], [{ content: "other text" }, { content: "more text" }]);
  t("R46: a pack with no disclosed layers offers none", [loadableLayers({}, true), loadableLayers(null, true)], [[], []]);
}

section("R47 · the model half keeps the usage of each conversation until it is reported");
{
  /** @type {Meter} a model half's meter, handed on unread */
  const meter = { turns: 0, turnsBound: 0, bytes: 0, bytesBound: 0, stopped: null };
  const half = modelHalf({ reference: { kind: "apikey", key: "k" }, runner: null, meter, suggestions: true, traced: { trace: "t" } });
  t("R47: the half's shape: reference, runner, meter, suggestions, traced, pack null, layers and messages empty",
    [half.reference, half.runner, half.meter === meter, half.suggestions, half.traced, half.pack, half.layers, half.messages], [{ kind: "apikey", key: "k" }, null, true, true, { trace: "t" }, null, [], []]);
  t("R47: suggestions is true only when === true", [modelHalf({ meter, suggestions: "yes" }).suggestions, modelHalf({ meter }).suggestions, modelHalf({ meter, suggestions: false }).suggestions], [false, false, false]);
  half.spent({ usage: { in: 1 }, model: "m-own", effort: "low", calls: 3 }, "check");
  half.spent({ usage: { in: 2 } }, "check");
  half.spent({ usage: { in: 3 } }, "plan");
  half.spent({}, "check");
  half.spent(null, "check");
  const drained = half.drain();
  t("R47: one entry per conversation that states usage: its own model/effort/calls, else the mode's model, null effort, null calls; none for one that states none",
    drained, [{ mode: "check", model: "m-own", effort: "low", usage: { in: 1 }, calls: 3 }, { mode: "check", model: MODEL_FOR_MODE.check, effort: null, usage: { in: 2 }, calls: null },
              { mode: "plan", model: MODEL_FOR_MODE.plan, effort: null, usage: { in: 3 }, calls: null }]);
  t("R47: drain empties the list, and nothing outlives the half", [half.drain(), modelHalf({ meter }).drain()], [[], []]);
  t("R47 (control): `calls` absent is null, never invented", drained[1]?.calls, null);
  half.spent({ usage: { in: 4 }, model: undefined }, "unknown-mode");
  t("R47: a mode with no model and no stated one leaves model null", half.drain()[0]?.model, null);
}

section("R48 · the names the module and its shell share are declared here once");
{
  t("R48: MEANING_ARM is leg", MEANING_ARM, "leg");
  t("R48 (control): it is an arm the plane's meaning check admits, and a key of query-language's MEANING (or the plane's arm list holds it)",
    [MEANING_ARMS.includes(MEANING_ARM), Object.keys(MEANING).includes(MEANING_ARM)], [true, true]);
  t("R48: RESPONSE_ID is <action id>#<ord>", [RESPONSE_ID.exec("ACT-1#0")?.slice(1), RESPONSE_ID.exec("ACT-1#12")?.slice(1)], [["ACT-1", "0"], ["ACT-1", "12"]]);
  t("R48 (control): no ordinal, a leading-zero ordinal, a negative one and an empty id are none", ["ACT-1", "ACT-1#", "ACT-1#01", "ACT-1#-1", "#1"].map((s) => RESPONSE_ID.test(s)), [false, false, false, false, false]);
  t("R48: SEGMENT_END_BY is frozen with the four names", [Object.isFrozen(SEGMENT_END_BY), { ...SEGMENT_END_BY }],
    [true, { table: "the table", plane: "the plane's own exit", refusal: "a refusal", error: "an error" }]);
}

section("R43 · the module reaches the plane, words its refusals and holds a model half only through its host");
{
  /** @type {Array<{op: string, credential: string | null | undefined, store: string | null | undefined}>} */
  const calls = [];
  const w = world();
  /** @type {string[]} */
  const touched = [];
  const tripwire = new Proxy({}, { get(_, k) { if (k === "CLOCK") return undefined; touched.push(String(k)); return undefined; }, has(_, k) { touched.push(String(k)); return false; },
    ownKeys() { touched.push("(ownKeys)"); return []; } });
  /** @type {Host<Clocked>} */
  const host = { ...HOST, askPlane: async (env, op, credential, store, query, body) => { calls.push({ op, credential, store }); return askPlane({ PLANE: { fetch: w.fetch } }, op, credential, store, query, body); } };
  const drive = await driveHarness(host, tripwire, { runId: "RUN-W", store: "scratch", credential: AIK, account: ACCOUNT, judgements: CHECK_JSON(), maxSteps: 400 });
  t("R43: every request the module made reached the plane through host.askPlane, carrying the run's credential exactly as handed, in the run's namespace",
    [calls.length > 5, calls.length === w.rec.calls.length, [...new Set(calls.map((c) => c.credential))], [...new Set(calls.map((c) => c.store))]], [true, true, [AIK], ["scratch"]]);
  t("R43 (control): env with every key but CLOCK a tripwire is never touched", [touched, drive.ended?.bound], [[], "completed"]);
  /** @type {{[name: string]: object}} markers the host's refusals hand back, compared by identity */
  const marks = { planeSilent: { marker: "ps" }, planeRefused: { marker: "pr" }, modelSilent: { marker: "ms" }, modelRefused: { marker: "mr" }, refusal: { marker: "rf" } };
  const idHost = { askPlane: async (/** @type {unknown} */ env, /** @type {string} */ op) => (op === "airun" ? { reached: false, detail: "d" } : { reached: true, status: 200, body: { ok: true, result: {} } }),
    refusal: () => marks.refusal, planeSilent: () => marks.planeSilent, planeRefused: () => marks.planeRefused, modelSilent: () => marks.modelSilent, modelRefused: () => marks.modelRefused };
  const run = (h, opts = {}) => driveHarness(h, {}, { runId: "R", store: "scratch", credential: AIK, account: ACCOUNT, judgements: CHECK_JSON(), maxSteps: 50, ...opts });
  t("R43: a segment's refusals are the host's, by identity: a silent plane is host.planeSilent's answer", (await run(idHost)).refusal === marks.planeSilent, true);
  // fixtures-own: input the host's askPlane answer handed to my own driveHarness (a reached 403 whose body the module reads opaquely)
  const refusedHost = { ...idHost, askPlane: async (/** @type {unknown} */ env, /** @type {string} */ op) => (op === "airun" ? { reached: true, status: 403, body: { ok: false, reason: "X" } } : { reached: true, status: 200, body: { ok: true, result: {} } }) };
  t("R43: a refused read is host.planeRefused's", (await run(refusedHost)).refusal === marks.planeRefused, true);
  const noRun = { ...idHost, askPlane: async () => ({ reached: true, status: 200, body: { ok: true, result: { session: null } } }) };
  t("R43: no such run is host.refusal's, with the module's code", (await run(noRun)).refusal === marks.refusal, true);
  /** @type {unknown[] | null} */
  let refusalArgs = null;
  const spyRefusal = { ...noRun, refusal: (/** @type {unknown[]} */ ...a) => { refusalArgs = a; return marks.refusal; } };
  await run(spyRefusal);
  t("R43: the module words only the codes it names: refusal(code, detail, status, extra) is called with NO_SUCH_RUN, 404 and the run's id", [refusalArgs?.[0], refusalArgs?.[2], refusalArgs?.[3]], ["NO_SUCH_RUN", 404, { run_id: "R" }]);
  t("R43: the host is exactly six functions: the module never needs a seventh (a host of exactly the six drives a whole run)", Object.keys(HOST).sort(), ["askPlane", "modelRefused", "modelSilent", "planeRefused", "planeSilent", "refusal"]);
}

section("R49 · the module keeps no state between calls");
{
  const a = world({ session: { context: { type: "inquiry", id: "INQ-A" } } }), b = world({ session: { context: { type: "inquiry", id: "INQ-B" } } });
  /** @type {string[]} */
  const seenA = [];
  /** @type {string[]} */
  const seenB = [];
  /** @param {{fetch: (url: string, init?: WorldInit) => Promise<Response>}} w @param {string[]} seen @returns {Host<Clocked>} */
  const hostOf = (w, seen) => ({ ...HOST, askPlane: async (env, op, credential, store, query, body) => { seen.push(op); await new Promise((r) => setTimeout(r, 0)); return askPlane({ PLANE: { fetch: w.fetch } }, op, credential, store, query, body); } });
  /** @param {string} run @returns {DriveOptions} */
  const opts = (run) => ({ runId: run, store: "scratch", credential: AIK, account: ACCOUNT, judgements: CHECK_JSON(), maxSteps: 400 });
  const [da, db] = await Promise.all([driveHarness(hostOf(a, seenA), {}, opts("RUN-A")), driveHarness(hostOf(b, seenB), {}, opts("RUN-B"))]);
  t("R49: two interleaved segments over two hosts see only their own requests", [seenA.length === a.rec.calls.length, seenB.length === b.rec.calls.length,
    a.rec.calls.every((c) => c.query.run === undefined || c.query.run === "RUN-A"), b.rec.calls.every((c) => c.query.run === undefined || c.query.run === "RUN-B")], [true, true, true, true]);
  t("R49: each answered its own run (targets differ)", [da.target?.id, db.target?.id], ["INQ-A", "INQ-B"]);
  const again = await driveHarness(hostOf(world({ session: { context: { type: "inquiry", id: "INQ-A" } } }), []), {}, opts("RUN-A"));
  t("R49 (control): a third segment after the two is as the first was: nothing carried over", [again.trace?.length, again.passes, again.ended], [da.trace?.length, da.passes, da.ended]);
}

console.log(`\nreaders: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
