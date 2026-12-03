/* file-safety R42 (T46; N897 (4); DEC-149) and R42a (T47; DEC-200 (5)): SCANNER_ABSENT and RENDERER_ABSENT said in members' words wherever this
   module answers them. At the module's interface, with no scanner bound: each site answers its code and row as before,
   and a `detail` that names "your group's Civicsmith", holds none of "copy", "instance", "plane" or "server", and says
   what was not done. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { filedWorld as world, pdf, T0 } from "./fixture.mjs";
import { FILE_SAFETY_CHECKS, THREAT_REASONS, PROVIDER_REASON_WORDS, FINDING_KINDS, fileSafetyOps } from "../../../src/file-safety/index.mjs";
import { PROVIDERS } from "../../../../file-scanner/src/providers/catalogue.mjs";
import { canonicalJson, sha256HexSync } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { CheckCode } from "../../../src/file-safety/index.mjs" */

/** The two codes of an absence (R42). @typedef {"SCANNER_ABSENT" | "RENDERER_ABSENT"} AbsentCode */
/** A route of this module R42 reaches. @typedef {"scanbatch" | "renderbatch" | "safeview" | "safecopyrequest" | "securitytooltest"} RouteName */

/** An answer of this module's acts (its refusal, a served file, or what it did), or null where an act answers none. @typedef {{readonly ok?: unknown} | null} Answer */
/** An answer's members as reading them gives them: each, or undefined when it holds none (or is null).
 *  @param {Answer} r @returns {{ok: unknown, code: unknown, check: unknown, translation: unknown, detail: unknown}} */
const said = (r) => (r !== null
  ? { ok: "ok" in r ? r.ok : undefined, code: "code" in r ? r.code : undefined, check: "check" in r ? r.check : undefined,
      translation: "translation" in r ? r.translation : undefined, detail: "detail" in r ? r.detail : undefined }
  : { ok: undefined, code: undefined, check: undefined, translation: undefined, detail: undefined });
/** The tool id an added tool answers, or undefined when the answer holds none. @param {Answer} added */
const toolIdOf = (added) => (added && "tool_id" in added ? added.tool_id : undefined);
/** The scanii descriptor's handling, as the catalogue holds it. */
const scaniiHandling = () => {
  const scanii = PROVIDERS.find((d) => d.provider_id === "scanii");
  assert.ok(scanii, "the catalogue holds scanii");
  return scanii.handling;
};

const NOT_MEMBER_WORDS = /copy|instance|plane|server/i;
const INSTALLATION = /^Your team's Civicsmith /;
/* C-140.2 and C-140.13 as they stand: their numbers and `where`s unmoved (R42's control), their translations in R42a's
   terms (T47; DEC-200 (5)). */
const ROWS = {
  SCANNER_ABSENT: { check: "C-140.2", where: "src/file-safety/index.mjs scanBatch > is-scanner-bound",
    translation: word("refusal.SCANNER_ABSENT") },
  RENDERER_ABSENT: { check: "C-140.13", where: "src/file-safety/index.mjs renderBatch > is-renderer-bound",
    translation: word("refusal.RENDERER_ABSENT") },
};

test("R42: with no scanner bound, each of the six sites (scanBatch, safeView, renderBatch, securityToolTest, requestSafeCopy, refreshReputationLists) answers SCANNER_ABSENT or RENDERER_ABSENT with its row as before and a detail naming \"your group's Civicsmith\", holding none of copy, instance, plane or server, and saying what was not done; R8's not_scanned and R14's check detail stay the code; control: the rows' codes, numbers and wheres unchanged, their translations R42a's", async () => {
  const n = world({ bound: false });
  const s = await n.capture(pdf(false, "absent"));
  /* a tool added (no scanner is needed to add one), and a CDR tool on, as R33 asks the first on */
  const digest = sha256HexSync(canonicalJson(scaniiHandling()));
  const added = await n.fs.securityToolAdd({ providerId: "scanii", config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" },
                                             handlingDigest: digest, by: "boss" });
  assert.equal(added?.ok, true, JSON.stringify(added));
  const toolId = toolIdOf(added);
  n.exec(`INSERT INTO fs_tools (tool_id, provider_id, kinds, use, state, handling, handling_digest, monthly_limit, added_by, added_at, config, seq)
          VALUES ('cdr-1', 'glasswall-halo', '["cdr"]', 'on_request', 'on', '{}', 'x', 5, 'boss', 'T', '{}', 99)`);
  /** @type {[string, AbsentCode, Answer, string][]} */
  const sites = [
    ["scanBatch (R4)", "SCANNER_ABSENT", await n.fs.scanBatch({}), "No note was written."],
    ["safeView (R11)", "RENDERER_ABSENT", await n.fs.safeView({ captureSha: s, viewer: "member:m1" }), "Nothing was rendered."],
    ["renderBatch (R12)", "RENDERER_ABSENT", await n.fs.renderBatch({}), "Nothing was rendered."],
    ["securityToolTest (R29)", "SCANNER_ABSENT", await n.fs.securityToolTest({ toolId, by: "boss" }), "so no tool can be tested"],
    ["requestSafeCopy (R33)", "SCANNER_ABSENT", await n.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" }), "so no tool can be asked"],
    ["refreshReputationLists (R41)", "SCANNER_ABSENT", await n.fs.refreshReputationLists({ at: new Date(T0).toISOString() }), "so no list was refreshed"],
  ];
  for (const [site, code, r, notDone] of sites) {
    assert.ok(!(r instanceof Response), site);
    const a = said(r);
    assert.deepEqual({ ok: a.ok, code: a.code, check: a.check, translation: a.translation },
                     { ok: false, code, check: ROWS[code].check, translation: ROWS[code].translation }, site);
    assert.equal(typeof a.detail, "string", site);
    /* what the assertion above holds */
    const detail = a.detail;
    if (typeof detail !== "string") assert.fail(site);
    assert.match(detail, INSTALLATION, `${site}: names your team's Civicsmith`);
    assert.doesNotMatch(detail, NOT_MEMBER_WORDS, `${site}: ${detail}`);
    assert.ok(detail.includes(notDone), `${site}: says what was not done (${detail})`);
  }
  /* the same answers through the routes that reach them */
  /** @param {RouteName} name @param {unknown} body @param {string} [query] */
  const op = (name, body, query = "") => {
    const route = fileSafetyOps(n.fs, new URL(`http://x/${name}?viewer=member%3Am1&by=boss${query}`), body, n.env)[name];
    assert.ok(route, name);
    return route();
  };
  /** @type {([RouteName, unknown] | [RouteName, unknown, string])[]} */
  const routes = [["scanbatch", {}], ["renderbatch", {}], ["safeview", {}, `&capture=${s}`], ["safecopyrequest", {}, `&capture=${s}`],
                  ["securitytooltest", { toolId }]];
  for (const [name, body, query] of routes) {
    const answer = await op(name, body, query);
    /* a route answers unknown (fileSafetyOps); reading a member of a primitive gives undefined, which assert.match refuses */
    if (typeof answer !== "object") assert.fail(name);
    const { detail } = said(answer);
    /* assert.match refuses a detail that is not a string */
    if (typeof detail !== "string") assert.fail(name);
    assert.match(detail, INSTALLATION, name);
    assert.doesNotMatch(detail, NOT_MEMBER_WORDS, name);
  }
  /* nothing else changes: R8's stated not_scanned and R14's check detail stay the code */
  const opened = await n.fs.openOriginal({ captureSha: s, viewer: "member:m1" });
  assert.ok(opened instanceof Response, "served");
  assert.equal(opened.headers.get("x-file-safety-not-scanned"), "SCANNER_ABSENT");
  const state = await n.fs.originalState({ captureSha: s, viewer: "member:m1" });
  if (!state.ok) assert.fail(JSON.stringify(state));
  assert.equal(state.stated?.not_scanned, "SCANNER_ABSENT");
  /* control: the rows themselves, unmoved */
  /** @type {AbsentCode[]} ROWS' codes, in its order (`Object.keys(ROWS)`) */
  const rowCodes = ["SCANNER_ABSENT", "RENDERER_ABSENT"];
  for (const code of rowCodes) assert.deepEqual({ ...FILE_SAFETY_CHECKS[code] }, ROWS[code], code);
  /* negative control: the words this test refuses are seen in the old details */
  for (const old of ["No scanner is bound beside this copy. No note was written.", "No safe-view maker is bound beside this copy."])
    assert.match(old, NOT_MEMBER_WORDS);
});

test("R42: a scanner bound, none of the six sites answers SCANNER_ABSENT or RENDERER_ABSENT (the refusal is the absence's alone)", async () => {
  const w = world();
  const s = await w.capture(pdf(false, "present"));
  const answers = [await w.fs.scanBatch({}), await w.fs.renderBatch({}), await w.fs.safeView({ captureSha: s, viewer: "member:m1" }),
                   await w.fs.refreshReputationLists({})];
  /** @type {ReadonlyArray<unknown>} */
  const absences = ["SCANNER_ABSENT", "RENDERER_ABSENT"];
  for (const r of answers) assert.ok(!absences.includes(said(r).code), JSON.stringify(r).slice(0, 200));
  const id = await w.tool("scanii");
  assert.equal((await w.fs.securityToolTest({ toolId: id, by: "boss" })).ok, true);
  await w.tool("glasswall-halo", { config: { host: "halo.example.org" } });
  assert.equal((await w.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" })).ok, true);
});

/* R42a (T47; DEC-200 (5); K3062): one term each in every text a member reads from this module. */
const OLD_TERMS = /virus scanner|safe-view maker|safe-copy maker/i;

test("R42a: one term each, \"file scanner\" (never \"virus scanner\") and \"safe view\" (never \"safe-view maker\" or \"safe-copy maker\"): each of R42's six sites answers a detail, and every row a translation, holding neither old term, C-140.2 and C-140.13 re-worded to those terms; every other text a member reads from this module (its reasons, its providers' words, its finding kinds) holds none either; control: the codes and numbers unchanged", async () => {
  const n = world({ bound: false });
  const s = await n.capture(pdf(false, "terms"));
  const digest = sha256HexSync(canonicalJson(scaniiHandling()));
  const added = await n.fs.securityToolAdd({ providerId: "scanii", config: { region: "eu1" }, credentials: { api_key: "k", api_secret: "s" },
                                             handlingDigest: digest, by: "boss" });
  assert.ok(added, "an answer");
  n.exec(`INSERT INTO fs_tools (tool_id, provider_id, kinds, use, state, handling, handling_digest, monthly_limit, added_by, added_at, config, seq)
          VALUES ('cdr-1', 'glasswall-halo', '["cdr"]', 'on_request', 'on', '{}', 'x', 5, 'boss', 'T', '{}', 99)`);
  /** @type {[Answer, string][]} */
  const sites = [[await n.fs.scanBatch({}), "file scanner"], [await n.fs.safeView({ captureSha: s, viewer: "member:m1" }), "safe view"],
                 [await n.fs.renderBatch({}), "safe view"], [await n.fs.securityToolTest({ toolId: toolIdOf(added), by: "boss" }), "file scanner"],
                 [await n.fs.requestSafeCopy({ captureSha: s, viewer: "member:m1" }), "file scanner"],
                 [await n.fs.refreshReputationLists({}), "file scanner"]];
  for (const [answer, term] of sites) {
    const r = said(answer);
    /* assert.doesNotMatch refuses a text that is not a string */
    if (typeof r.detail !== "string" || typeof r.translation !== "string") assert.fail(`${String(r.code)}: ${term}`);
    assert.doesNotMatch(r.detail, OLD_TERMS, r.detail);
    assert.doesNotMatch(r.translation, OLD_TERMS, r.translation);
    assert.ok(r.detail.includes(term) && r.translation.includes(term), `${String(r.code)}: ${term}`);
  }
  /* every row, and every other text a member reads */
  for (const [code, r] of Object.entries(FILE_SAFETY_CHECKS)) assert.doesNotMatch(r.translation, OLD_TERMS, code);
  for (const t of [THREAT_REASONS, PROVIDER_REASON_WORDS, FINDING_KINDS]) assert.doesNotMatch(JSON.stringify(t), OLD_TERMS);
  assert.equal(FILE_SAFETY_CHECKS.SCANNER_ABSENT.translation, word("refusal.SCANNER_ABSENT"));
  assert.equal(FILE_SAFETY_CHECKS.RENDERER_ABSENT.translation, word("refusal.RENDERER_ABSENT"));
  assert.match(FILE_SAFETY_CHECKS.SCANNER_ABSENT.translation, /file scanner installed/);
  assert.match(FILE_SAFETY_CHECKS.RENDERER_ABSENT.translation, /safe view installed/);
  /** @type {CheckCode[]} */
  const scannerCodes = ["SCANNER_UNREACHABLE", "SAFE_COPY_WITHHELD"];
  for (const code of scannerCodes) assert.match(FILE_SAFETY_CHECKS[code].translation, /file scanner/, code);
  /* control: codes and numbers unchanged */
  /** @type {CheckCode[]} */
  const controlCodes = ["SCANNER_ABSENT", "SCANNER_UNREACHABLE", "RENDERER_ABSENT", "SAFE_COPY_WITHHELD"];
  assert.deepEqual(controlCodes.map((c) => [c, FILE_SAFETY_CHECKS[c].check]),
                   [["SCANNER_ABSENT", "C-140.2"], ["SCANNER_UNREACHABLE", "C-140.3"], ["RENDERER_ABSENT", "C-140.13"], ["SAFE_COPY_WITHHELD", "C-140.38"]]);
  /* negative control: the old words are seen by the pattern */
  for (const old of ["no virus scanner installed", "no safe-view maker installed", "a safe-copy maker"]) assert.match(old, OLD_TERMS);
});
