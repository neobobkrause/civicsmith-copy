/* R085 (S4 N1, N4; K3557) — R107 a segment refused at dispatch does not lapse silently; R108 dedup logs every candidate it
 * drops, whatever its level.
 *
 * A check run is driven in this process over a recording plane that keeps the run's published state and log as the real
 * plane does (the last tick's `state`, every appended entry), and a model that answers as the Messages API does. The
 * first segment is stopped on its own bound (`max_steps`) after `dedup`, so the state it publishes holds a composed
 * candidate queue; the plane then publishes another pack and the second segment is refused SKILL_VERSION_MISMATCH.
 * Every arm that admits has its refusing counterpart beside it. */
import "../../bio-plane/test/sandbox.mjs";
import worker from "./shell.mjs";
import { ACCOUNT } from "./account.mjs";
import { field, member } from "../src/kinds.mjs";
/** @import { Json, JsonList, JsonObject } from '../../agent-harness/src/harness.mjs' */
/** @import { PlaneInit } from './shell.mjs' */

/**
 * @typedef {Object} PlaneCallBody a body the module posts to the stub plane, as this suite reads it
 * @property {Json} [run]
 * @property {Json} [bound]
 * @property {Json} [name]
 * @property {Json} [target]
 * @property {Json} [state]
 * @property {Json[]} [log]
 */
/** @typedef {{op: string, body: PlaneCallBody | null, query: {[name: string]: string}}} PlaneCallSeen one call the stub plane saw */
/**
 * @typedef {Object} PlaneRec what the stub plane keeps of a run, as the real one keeps it, and how it answers
 * @property {PlaneCallSeen[]} calls
 * @property {JsonList} log
 * @property {Json | undefined} state
 * @property {Array<Json | undefined>} wrote
 * @property {Json} closed
 * @property {JsonObject} pack
 * @property {Json[]} held
 * @property {Json} [payer]
 * @property {Array<Json | undefined>} [suggestRefuses]
 */
/**
 * @typedef {Object} ModelBlock one block of a message's content, as this suite reads it
 * @property {string} type
 * @property {Json} [tool_use_id]
 * @property {string} [text]
 */
/** @typedef {{role: string, content: string | ModelBlock[]}} ModelMessage one message of a model request */
/** @typedef {{tools?: Array<{name: string}>, messages: ModelMessage[]}} ModelRequest a request the model API is sent */
/**
 * @typedef {Object} RunOut the test shell's answer to `POST /run`, as this suite reads it
 * @property {Json} [ok]
 * @property {Json} [code]
 * @property {Json} [recorded]
 * @property {Json} [rendered]
 * @property {Json} [turns_run]
 * @property {{written?: Json, closed?: Json, not_accepted?: Json}} [lapse]
 */

/** The value, present; reading a member of null or undefined throws, as reading it off the value did.
 *  @template T @param {T | null | undefined} x @returns {T} */
const must = (x) => {
  if (x === null || x === undefined) throw new TypeError(`Cannot read properties of ${x}`);
  return x;
};
/** `v?.length` of a JSON value: a text's or a list's length, an object's own `length` member, and none of any other.
 *  @param {Json | undefined} v @returns {Json | undefined} */
const lengthOf = (v) => {
  if (typeof v === "string") return v.length;
  if (Array.isArray(v)) return v.length;
  return field(v, "length");
};
/** The list a JSON value is, where `.map` is called on it: any other value has no `map`, and calling it throws.
 *  @param {Json | undefined} v @returns {JsonList} */
const listOf = (v) => {
  if (!Array.isArray(v)) throw new TypeError("map is not a function");
  return v;
};
/** `v.includes(x)` of a JSON value: a text's or a list's; any other value has no `includes`, and calling it throws.
 *  @param {Json | undefined} v @param {string} x @returns {boolean} */
const includes = (v, x) => {
  if (typeof v === "string") return v.includes(x);
  if (Array.isArray(v)) return v.includes(x);
  throw new TypeError("includes is not a function");
};

let pass = 0, fail = 0;
/** @param {string} name @param {unknown} got @param {unknown} want */
const t = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass += 1; else fail += 1;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`}`);
};

const AIK = "aik-" + "e".repeat(64);
/** @param {string} tag @returns {JsonObject} */
const mkPack = (tag) => ({ id: "investigative-session", edition: tag, version: `investigative-session@${tag}+0000000000000000`,
                           resident: { objective: { text: "find what the record holds" }, disclosable: [] }, disclosed: {} });
const OLD = mkPack("old"), NEW = mkPack("new");
/** @type {JsonObject[]} */
const WIDE = [{ bound: "fetches", allowed: 50 }, { bound: "subsessions", allowed: 50 },
              { bound: "wallclock", allowed: 5000000 }, { bound: "runtime", allowed: 5000 }];

/* The plane: it keeps what the real one keeps of a run, its published `state` and its log. */
/** @param {PlaneRec} rec @returns {{fetch: (url: string, init: PlaneInit) => Promise<Response>}} */
function planeStub(rec) {
  const ok = (/** @type {Json} */ result) => Response.json({ ok: true, result, store: "scratch", tokenClass: "ai", version: "r107" });
  return { fetch: async (url, init) => {
    const u = new URL(url);
    const op = u.searchParams.get("op") || "";
    /** @type {PlaneCallBody | null} */
    const body = init && typeof init.body === "string" ? /** @type {PlaneCallBody} */ (JSON.parse(init.body)) : null;
    /** @type {{[name: string]: string}} each parameter an own member, built as `Object.fromEntries` builds one */
    const query = {};
    for (const [k, v] of u.searchParams) Object.defineProperty(query, k, { value: v, writable: true, enumerable: true, configurable: true });
    rec.calls.push({ op, body, query });
    switch (op) {
      case "whoami": return ok({ tokenClass: "ai", session: false, member: null });
      case "airun": return ok({ run: u.searchParams.get("run"), found: true, session: {
        id: u.searchParams.get("run"), mode: "check", status: rec.closed ? "stopped" : "running",
        context: { type: "inquiry", id: "INQ-107" }, max_passes: 1,
        principal: { plane: "member:ruth", claude: ACCOUNT.member, ref: rec.payer ?? ACCOUNT.member, skill: OLD.version },
        state: rec.state, budget: WIDE.map(/** @returns {Json} */ (b) => {
          /** @type {JsonObject} */
          const entry = { ...b };
          entry.consumed = 0;
          entry.unit = null;
          return entry;
        }) } });
      case "airunlog": return ok({ run: u.searchParams.get("run"), found: true, entries: rec.log, limit: 200, truncated: false });
      case "agentpack": return Response.json({ ok: true, fences: [], pack: rec.pack, store: "scratch", tokenClass: "ai" });
      case "airunspawn": return ok({ found: true, half: "search", payload: { run: u.searchParams.get("run"),
        context: { type: "inquiry", id: "INQ-107" }, mode: "check", skill: OLD.version, standard_pair: null,
        subjects: { items: [] } } });
      case "meaningrows": return ok({ ok: true, arm: "leg", rows: [], scope: { documents: 3, documents_with_rows: 0, documents_without_rows: 3 }, count: 0 });
      case "basisversions": return ok({ id: u.searchParams.get("id"), limit: 50, truncated: false,
                                        versions: (rec.held || []).map(/** @returns {Json} */ (name) => ({ name })) });
      case "suggest": {
        if ((rec.suggestRefuses || []).includes(must(body).name))
          return ok({ ok: false, wrote: false, code: "SUGGEST_REFUSED_FOR_TEST", check: "C-27.1" });
        rec.wrote.push(must(body).name);
        return ok({ wrote: true });
      }
      case "airuntick": {
        if (must(body).state) rec.state = must(body).state;
        for (const e of must(body).log || []) rec.log.push(e);
        return ok({ run: must(body).run, found: true, ticked: true, status: "running", appended: (must(body).log || []).length, refused: [] });
      }
      case "airunclose": rec.closed = body?.bound ?? "?"; return ok({ terminated: true, bound: body?.bound ?? null });
      default: return Response.json({ ok: false, error: "unknown op: " + op }, { status: 400 });
    }
  } };
}

/* The model: every sub-session reports its level empty; `compose` may add candidates of its own. */
/** @param {JsonList | undefined} extra */
function modelAnswer(extra) {
  /** @param {ModelRequest} body @returns {JsonObject[]} */
  return (body) => {
    const names = (body.tools || []).map((x) => x.name);
    const last = body.messages[body.messages.length - 1];
    const answered = Array.isArray(last?.content)
      && last.content.some((b) => b.type === "tool_result" && !String(b.tool_use_id).startsWith("facts_"));
    if (names.includes("report") && !answered)
      return [{ type: "tool_use", id: "q", name: "meaningrows", input: { rows: "leg", q: "", limit: 7 } }];
    if (names.includes("report"))
      return [{ type: "tool_use", id: "r", name: "report", input: { state: "LOOKED_ABSENT", summary: "nothing here" } }];
    const prompt = [...body.messages].reverse().map((m) => (m.role !== "user" ? "" : typeof m.content === "string"
      ? m.content : (Array.isArray(m.content) ? m.content.filter((c) => c.type === "text").map((c) => c.text).join("") : "")))
      .find((c) => /judge_/.test(c)) || "";
    const step = (/Answer by calling judge_([a-z]+)/.exec(prompt) || [])[1] || "";
    /** @type {JsonObject} */
    const input = {};
    if (step === "compose" && extra) input.candidates = extra;
    return [{ type: "tool_use", id: "j", name: `judge_${step}`, input }];
  };
}

/** @param {{pack?: JsonObject, held?: Json[]}} [over] @returns {PlaneRec} */
const newRec = (over = {}) => {
  /** @type {PlaneRec} */
  const made = { calls: [], log: [], state: null, wrote: [], closed: null, pack: OLD, held: [] };
  if (over.pack !== undefined) made.pack = over.pack;
  if (over.held !== undefined) made.held = over.held;
  return made;
};

/** @param {PlaneRec} rec @param {{maxSteps?: number, extra?: JsonList | undefined, runId?: string}} [opts] */
async function segment(rec, { maxSteps, extra, runId = "RUN-r107" } = {}) {
  const answer = modelAnswer(extra);
  const saved = globalThis.fetch;
  globalThis.fetch = async (/** @type {unknown} */ url, /** @type {{body: string}} */ init) => Response.json({ id: "msg", type: "message", role: "assistant",
    content: answer(/** @type {ModelRequest} */ (JSON.parse(init.body))), stop_reason: "tool_use", usage: { input_tokens: 1, output_tokens: 1 } });
  try {
    const res = await worker.fetch(new Request("http://agent-worker/run", { method: "POST", body: JSON.stringify({
      run_id: runId, store: "scratch", credential: AIK, account: ACCOUNT, ...(maxSteps ? { max_steps: maxSteps } : {}) }) }),
      { VERSION: "r107", PLANE: planeStub(rec) });
    /** @type {RunOut} */
    const out = /** @type {RunOut} */ (await res.json());
    return { status: res.status, out };
  } finally { globalThis.fetch = saved; }
}
/** @param {PlaneRec} rec @param {string} op */
const ops = (rec, op) => rec.calls.filter((c) => c.op === op);

/* The first segment, stopped on its own bound after `dedup`: its last tick published `submit` with the queue. */
/** @param {JsonList} [extra] */
async function firstSegment(extra) {
  for (let n = 3; n <= 12; n += 1) {
    const rec = newRec();
    await segment(rec, { maxSteps: n, extra });
    if (field(rec.state, "step") === "submit" && lengthOf(member(rec.state, "queue"))) return { rec, steps: n };
  }
  return { rec: null, steps: 0 };
}

console.log("\n--- R34 · a segment refused at dispatch does not lapse silently ---");
const first = await firstSegment();
t("ARMED: segment 1 ends on its own bound with the composed candidates queued and unwritten",
  [field(first.rec?.state, "step"), lengthOf(field(first.rec?.state, "queue")), first.rec?.wrote.length, first.rec?.closed],
  ["submit", 4, 0, null]);
const queued = listOf(field(first.rec?.state, "queue") ?? []).map((c) => member(c, "name"));
const rec = must(first.rec);
const callsBefore = rec.calls.length;
rec.pack = NEW; /* the plane publishes another pack between the two segments */
const two = await segment(rec);
const after = rec.calls.slice(callsBefore);
t("the refusal is answered as it was: 409 SKILL_VERSION_MISMATCH carrying both versions, no model turn",
  [two.status, two.out.code, two.out.recorded, two.out.rendered], [409, "SKILL_VERSION_MISMATCH", OLD.version, NEW.version]);
t("R34: every composed candidate not yet written is written through op=suggest, in the queue's order",
  [after.filter((c) => c.op === "suggest").map((c) => must(c.body).name), rec.wrote], [queued, queued]);
t("R34: each carries the run and the run's target",
  after.filter((c) => c.op === "suggest").map((c) => [must(c.body).run, must(c.body).target]),
  queued.map(() => ["RUN-r107", "INQ-107"]));
const refusedEntry = rec.log.find((e) => member(e, "subject") === "dispatch -> refused");
t("R34: one log entry names the refusal, and says what was written",
  [!!refusedEntry, /SKILL_VERSION_MISMATCH/.test(String(field(refusedEntry, "detail") ?? "")), /4 composed candidate\(s\) were written/.test(String(field(refusedEntry, "detail") ?? ""))],
  [true, true, true]);
t("R34: the entry is in the record's own words (a look not made is LOOKED_INDETERMINATE, no condition)",
  [field(refusedEntry, "state"), field(refusedEntry, "condition")], ["LOOKED_INDETERMINATE", null]);
t("R34: the run is closed, and not as `completed` (the bound `lease` stops it: status `stopped`)",
  [rec.closed, rec.closed === "completed"], ["lease", false]);
t("R34: the answer says so", [two.out.lapse?.written, two.out.lapse?.closed], [queued, true]);
t("R34: the order is write, log, close",
  after.map((c) => c.op).filter((o) => ["suggest", "airuntick", "airunclose"].includes(o)),
  [...queued.map(() => "suggest"), "airuntick", "airunclose"]);
t("R34: no model turn was taken", (two.out.turns_run ?? 0), 0);

console.log("\n--- R34 · what the plane does not accept is named, not retried ---");
{
  const f = await firstSegment();
  must(f.rec).suggestRefuses = [queued[0]];
  must(f.rec).pack = NEW;
  const r = await segment(must(f.rec));
  t("a candidate the plane refuses is not written and not resent; the others are", [must(f.rec).wrote, ops(must(f.rec), "suggest").filter((c) => must(c.body).name === queued[0]).length],
    [queued.slice(1), 1]);
  t("the entry and the answer name the refusal's code",
    [/SUGGEST_REFUSED_FOR_TEST/.test(String(field(must(f.rec).log.find((e) => member(e, "subject") === "dispatch -> refused"), "detail") ?? "")),
     r.out.lapse?.not_accepted], [true, [{ name: queued[0], code: "SUGGEST_REFUSED_FOR_TEST" }]]);
  t("the run is still closed", must(f.rec).closed, "lease");
}

console.log("\n--- R34 (controls) ---");
{
  const same = await firstSegment();
  const mark = must(same.rec).calls.length;
  const r = await segment(must(same.rec)); /* the pack is unchanged: the second segment is not refused */
  t("control: the pack unchanged, segment 2 is not refused and no dispatch entry is logged",
    [r.status, must(same.rec).log.some((e) => member(e, "subject") === "dispatch -> refused"), must(same.rec).calls.slice(mark).some((c) => c.op === "airunclose" && must(c.body).bound === "lease")],
    [200, false, false]);

  const fresh = newRec({ pack: NEW });
  const fr = await segment(fresh);
  t("control: a run that has done nothing is refused as before: nothing written, nothing logged, nothing closed (it lapses nothing)",
    [fr.status, fr.out.code, fresh.wrote.length, fresh.log.length, fresh.closed, fr.out.lapse ?? null], [409, "SKILL_VERSION_MISMATCH", 0, 0, null, null]);

  const other = await firstSegment();
  must(other.rec).pack = NEW; must(other.rec).payer = "member:somebody-else";
  const o = await segment(must(other.rec));
  t("control: a run recorded for another payer is refused RUN_NAMES_A_DIFFERENT_PAYER first: nothing written, logged or closed",
    [o.status, o.out.code, must(other.rec).wrote.length, must(other.rec).log.some((e) => member(e, "subject") === "dispatch -> refused"), must(other.rec).closed],
    [409, "RUN_NAMES_A_DIFFERENT_PAYER", 0, false, null]);
}

console.log("\n--- R35 · dedup logs every candidate it drops, whatever its level ---");
{
  /** @type {JsonList} */
  const NOLEVEL = [{ name: "no-level-candidate", description: "a candidate that states no level", kind: "basis-version" }];
  const droppedEntries = (/** @type {PlaneRec} */ r) => r.log.filter((e) => member(e, "subject") === "dedup -> candidate dropped");
  const r = newRec({ held: ["no-level-candidate", "level-empty-documents"] });
  const run = await segment(r, { extra: NOLEVEL });
  t("ARMED: the run reached its end over the model", [run.status, run.out.ok], [200, true]);
  const entries = droppedEntries(r);
  const named = entries.filter((e) => includes(member(e, "detail"), "'no-level-candidate'"));
  t("R35: the candidate with no level, dropped by name, is logged", named.length, 1);
  t("R35: its entry says it states no level and names the held version it matched",
    [/stating no level/.test(String(field(named[0], "detail") ?? "")), /matching the held version of that name/.test(String(field(named[0], "detail") ?? "")),
     field(named[0], "state"), field(named[0], "governed")], [true, true, "LOOKED_INDETERMINATE", false]);
  t("R35: the candidate with a level is still logged at its own level, as R101 words it",
    entries.filter((e) => includes(member(e, "detail"), "'level-empty-documents'")).map((e) => [member(e, "level"), /already held on the question/.test(String(member(e, "detail")))]),
    [["document", true]]);
  t("R35: neither is written", r.wrote.includes("no-level-candidate") || r.wrote.includes("level-empty-documents"), false);

  const none = newRec({ held: [] });
  await segment(none, { extra: NOLEVEL });
  t("R35 (control): a name the record does not hold is not dropped, not logged, and is written",
    [droppedEntries(none).length, none.wrote.includes("no-level-candidate")], [0, true]);
}

console.log(`\nr107: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
