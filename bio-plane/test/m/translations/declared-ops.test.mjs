/* translations R18 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
import { DECLARED_OPS, translationsOps } from "../../../src/translations/index.mjs";
import { boot } from "./fixture.mjs";
import { world as aiAccountsWorld } from "../ai-accounts/fixture.mjs";
import { combine as jCombine } from "../../../../jurisdictions/index.mjs";
import { interfaceWords } from "../../../src/translations/index.mjs";
/** @import { Translations, TranslationsOpsMap, InterfaceWord } from "../../../src/translations/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { World } from "../ai-accounts/fixture.mjs" */
/** @import { TestStorage } from "./fixture.mjs" */

/** A word of the list that `pick` picks (none fails here). @param {(w: InterfaceWord) => boolean} pick @returns {InterfaceWord} */
const wordWhere = (pick) => {
  const w = interfaceWords().find(pick);
  assert.ok(w, "the word list holds such a word");
  return w;
};
const ORDINARY = wordWhere((w) => !w.protected && !/\{/.test(w.en));
const PROTECTED = wordWhere((w) => w.protected && !/\{/.test(w.en));
/** An answer's `ok` and its code (its `code`, else its `reason`), as `sameCode` compares them.
 *  @param {unknown} v @returns {{ok: unknown, code: unknown}} */
const okAndCode = (v) => (v && typeof v === "object"
  ? { ok: "ok" in v ? v.ok : undefined, code: ("code" in v ? v.code : undefined) ?? ("reason" in v ? v.reason : undefined) }
  : { ok: undefined, code: undefined });
/** @param {unknown} x @param {unknown} y @returns {boolean} */
const sameCode = (x, y) => {
  if (!x || !y) return false;
  const a = okAndCode(x);
  const b = okAndCode(y);
  return a.ok === b.ok && a.code === b.code;
};
/**
 * A test's world: this module booted over the ai-accounts world `c`.
 * @typedef {{m: Translations, st: TestStorage, ctx: {storage: TestStorage}, record: RecordCore, c: World}} TestWorld
 */
/* the founder `admin` and members ruth, sam and tom; ruth and sam asked to translate es; when asked, ruth has kept an ordinary word, or a protected one that now awaits a second check */
/** @param {{adopted?: boolean, awaiting?: boolean}} [opts] @returns {Promise<TestWorld>} */
const mkWorld = async ({ adopted = false, awaiting = false } = {}) => {
  const c = aiAccountsWorld();
  await c.group("ruth", "sam", "tom");
  let t = Date.parse("2026-10-08T10:00:00Z");
  const w = boot({ now: () => (t += 1000), more: { membership: c.m, aiAccounts: c.a, jurisdictions: { combine: jCombine } } });
  assert.deepEqual(w.m.registerMemberLanguageRead(() => ({ ok: true, language: null, set_at: null })), { ok: true });
  w.record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "admin");
  for (const who of ["ruth", "sam"]) assert.equal(w.m.translationGrant({ member: who, language: "es", by: "admin" }).ok, true);
  if (adopted) assert.equal(w.m.translationAdopt({ language: "es", key: ORDINARY.key, text: "Algo", by: "ruth" }).ok, true);
  if (awaiting) {
    const kept = w.m.translationAdopt({ language: "es", key: PROTECTED.key, text: `ES ${PROTECTED.en}`, by: "ruth" });
    assert.equal("state" in kept ? kept.state : undefined, "awaiting");
  }
  return { m: w.m, st: w.st, ctx: w.ctx, record: w.record, c };
};

/** An op's declaration as test-support reads it: its fields, each list copied as written.
 *  @param {{readonly fields: {readonly accepts: readonly string[], readonly requires: readonly string[]}}} d @returns {OpDeclaration} */
const held = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } });

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const code = "code" in answer ? answer.code : undefined;
  const reason = "reason" in answer ? answer.reason : undefined;
  const error = "error" in answer ? answer.error : undefined;
  const detail = "detail" in answer ? answer.detail : undefined;
  if ((codes[field] || []).some((c) => code === c || reason === c || error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {keyof TranslationsOpsMap} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<TestWorld>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: TestWorld, op: keyof TranslationsOpsMap) => unknown) | null} [invoke]
 *  @param {((given: OpFields, env: TestWorld) => OpFields) | null} [adapt]
 *  @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op });
  for (const [k, v] of Object.entries(stamps)) q.set(k, v);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (translationsOps(env.m, url, fields)[op]());
};

test("R18 translations declares translationgrant: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "translationgrant", declaration: held(DECLARED_OPS["translationgrant"]), call: mk("translationgrant", {"by":"admin"}),
    refusedNaming: named({"member":["NO_SUCH_MEMBER"],"language":["LANGUAGE_MALFORMED"]}, true), values: {"member":"tom","language":"es"}, same: sameCode });
});

test("R18 translations declares translationadopt: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "translationadopt", declaration: held(DECLARED_OPS["translationadopt"]), call: mk("translationadopt", {"by":"ruth"}),
    refusedNaming: named({"language":["LANGUAGE_MALFORMED"],"key":["NO_SUCH_WORD"],"text":["TRANSLATION_TEXT_REFUSED"]}, true), values: { language: "es", key: ORDINARY.key, text: "Algo" }, same: sameCode });
});

test("R18 translations declares translationconfirm: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "translationconfirm", declaration: held(DECLARED_OPS["translationconfirm"]), call: mk("translationconfirm", {"by":"sam"}, async () => (mkWorld({ awaiting: true })), null),
    refusedNaming: named({"language":["LANGUAGE_MALFORMED"],"key":["NO_SUCH_WORD"]}, true), values: { language: "es", key: PROTECTED.key }, same: sameCode });
});

test("R18 translations declares translationrevert: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "translationrevert", declaration: held(DECLARED_OPS["translationrevert"]), call: mk("translationrevert", {"by":"admin"}, async () => (mkWorld({ adopted: true })), null),
    refusedNaming: named({"language":["LANGUAGE_MALFORMED"],"key":["NO_SUCH_WORD"]}, true), values: { language: "es", key: ORDINARY.key }, same: sameCode });
});

test("R21 translations declares interfacewords: no field is required, so the call with none raises no refusal naming a declared field, and a field outside accepts (language and v are the two it takes) is dropped or refused", async () => {
  const d = DECLARED_OPS["interfacewords"];
  assert.deepEqual([d.fields.requires, d.fields.accepts, d.stamps, d.mutating, d.weight, d.classes, d.machineClasses], [[], ["language", "v"], ["viewer"], false, "read", ["admin", "member"], []]);
  await declaredOpHolds({ op: "interfacewords", declaration: held(d), call: mk("interfacewords", { viewer: "ruth" }),
    refusedNaming: named({ language: ["LANGUAGE_MALFORMED"] }, true), values: {}, same: sameCode });
});

test("R18 translations declares translationdraft: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "translationdraft", declaration: held(DECLARED_OPS["translationdraft"]), call: mk("translationdraft", {"by":"ruth"}),
    refusedNaming: named({"language":["LANGUAGE_MALFORMED"],"direction":["TRANSLATION_DIRECTION_UNKNOWN"],"key":["NO_SUCH_WORD"],"keys":["TRANSLATION_KEYS_MALFORMED"]}, true),
    values: { language: "es", direction: "to_language" }, same: sameCode });
});
