/* content R56 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, contentOps } from "../../../src/content/ops.mjs";
import { world, V } from "./fixture.mjs";
/** @import { Content } from "../../../src/content/index.mjs" */
const DOC = "INFO-2026-0001-a";
/** @typedef {{[member: string]: unknown}} Answer an op's answer, read member by member */
/** @typedef {{[field: string]: unknown}} Fields the fields one call sends */
/** @typedef {{content: Content, typedId?: unknown}} Env what a call runs over: a world's content, and the typing a scene made */
/** @typedef {"transcribe" | "transcriptionattest" | "transcriptions"} OpName the ops this file holds true */
/** @import { OpDeclaration } from "../../declared-ops.mjs" */
/** `op`'s declaration as the harness reads it: the fields it accepts and requires, the lists copied for it.
 *  @param {OpName} op @returns {OpDeclaration} */
const declared = (op) => {
  const f = DECLARED_OPS[op].fields;
  return { fields: { accepts: [...f.accepts], requires: [...f.requires] } };
};
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => !!v && typeof v === "object";
/** @param {unknown} x @param {unknown} y @returns {boolean} */
const sameCode = (x, y) => isAnswer(x) && isAnswer(y) && x.ok === y.ok && (x.code ?? x.reason) === (y.code ?? y.reason);
/* a document with one captured copy of three pages, read; ty has typed page 1 where the call asks for it */
const mkDoc = async () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]);
  w.read(a.sha, { pageCount: 3 });
  return w;
};
/** @returns {Promise<Env>} */
const mkTyped = async () => {
  const w = await mkDoc();
  const r = w.content.transcribe({ bundleId: DOC, extent: { kind: "pdf-page", page: 1 }, text: "In the year 1921", transcriber: V("ty"), viewer: V("ty") });
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!("content_id" in r)) assert.fail(`expected a typing, got ${JSON.stringify(r)}`);
  return { content: w.content, typedId: r.content_id };
};

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!isAnswer(answer)) return false;
  if ((codes[field] || []).some((c) => answer.code === c || answer.reason === c || answer.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {OpName} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: Env, op: OpName) => Promise<unknown>) | null} [invoke]
 * @param {((given: Fields, env: Env) => Fields) | null} [adapt]
 * @returns {(given: Fields) => Promise<unknown>}
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : { content: (await mkDoc()).content };
  const fields = adapt ? adapt(given, env) : given;
  /** @type {[string, string][]} */
  const fieldEntries = Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)]);
  const q = new URLSearchParams([["op", op], ...Object.entries(stamps), ...fieldEntries]);
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (contentOps(env.content, url, fields)[op]());
};

test("R56 content declares transcribe: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "transcribe", declaration: declared("transcribe"), call: mk("transcribe", {"transcriber":"member:ty","viewer":"member:ty"}),
    refusedNaming: named({"bundleId":["TRANSCRIBE_NO_DOCUMENT"],"extent":["TRANSCRIBE_NO_PORTION"],"text":["TRANSCRIBE_NO_TEXT"]}, true), values: {"bundleId":"INFO-2026-0001-a","extent":{"kind":"pdf-page","page":1},"text":"In the year 1921"}, same: sameCode });
});

test("R56 content declares transcriptionattest: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "transcriptionattest", declaration: declared("transcriptionattest"), call: mk("transcriptionattest", {"attestor":"member:zed","viewer":"member:zed"}, async () => (mkTyped()), null, (fields, env) => (("contentId" in fields ? { ...fields, contentId: env.typedId } : fields))),
    refusedNaming: named({"contentId":["TRANSCRIPTION_NOT_FOUND"],"note":["ATTEST_NO_NOTE"]}, true), values: {"note":"Compared the typed line with page one of the scan."}, same: sameCode });
});

test("R56 content declares transcriptions: its requires alone raise no refusal naming a field, the missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "transcriptions", declaration: declared("transcriptions"), call: mk("transcriptions", {"viewer":"member:ty"}, async () => (mkTyped())),
    refusedNaming: named({"bundleId":["NO_TARGET"]}, true), values: {"bundleId":"INFO-2026-0001-a"}, same: sameCode });
});
