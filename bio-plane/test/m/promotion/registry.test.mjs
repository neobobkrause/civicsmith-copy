/* promotion's registry and invariants — requirement-named tests (build/requirements/promotion.md R35–R40). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePromotion, doc, infoDoc, create, revise, T0 } from "./fixtures.mjs";
import { runCaseGate, runGate, GATE_VERSION, PROMOTED_TYPE_CHECKS, PROMOTION_ROW_CHECKS, PROJECT_MINT_CHECKS,
         PROMOTION_REGISTRATION_CHECKS, projectNameKey } from "../../../src/promotion/index.mjs";
import { STATES, vocabFor, parseFrontmatter, idDisagrees } from "../../../src/record-grammar/index.mjs";
/** @import { CommittedNotice, PromoteAnswer, Refusal, Registered, FactRegistered } from "../../../src/promotion/index.mjs" */
/** @import { CaseCatalogue, CaseGateArgs, CaseGateContext } from "../../../src/gate.mjs" */

const ID = "INFO-2026-0001";
function held() {
  const env = makePromotion();
  const head = env.p.promote(create(ID, infoDoc(ID)));
  assert.equal(head.ok, true, JSON.stringify(head));
  return { ...env, head };
}

test("R39: a later module registers once a check before the write and a projection after it, both in the one transaction, run in the modules' order", () => {
  const { p, record } = makePromotion();
  /** @type {string[]} */
  const seen = [];
  assert.deepEqual(p.registerStep("legacy-store", { check: () => { seen.push("check:legacy-store"); return null; },
                                                     project: (c) => { seen.push("project:legacy-store"); return { extra: c.bundleSha, ok: "ignored" }; } }).ok, true);
  assert.deepEqual(p.registerStep("publication", { check: (c) => { seen.push("check:publication"); assert.equal(record.head(c.bundleId), null); return null; },
                                                    project: (c) => { seen.push("project:publication"); const h = record.head(c.bundleId); if (!h) assert.fail("the bundle is held"); assert.equal(h.bundleSha, c.bundleSha); return null; } }).ok, true);
  const declared = p.registerStep("publication", { check: () => null });
  if (declared.ok) assert.fail(JSON.stringify(declared));
  assert.equal(declared.reason, "STEP_DECLARED");
  const r = p.promote(create(ID, infoDoc(ID)));
  assert.equal(r.ok, true);
  assert.equal(r.extra, r.bundleSha);
  assert.equal(seen.length, 4);
  assert.deepEqual(seen.filter((s) => s.startsWith("check")).length, 2);
  /* A registered check's refusal refuses the whole promotion with its own reason, writing nothing. */
  const q = makePromotion();
  q.p.registerStep("x", { check: () => ({ ok: false, reason: "X_REFUSES" }) });
  assert.equal(q.p.promote(create(ID, infoDoc(ID))).reason, "X_REFUSES");
  assert.equal(q.record.dump().includes(ID), false);
});

test("R39: steps run in the modules' total order given at creation", async () => {
  const { makeRecord, makeMembership } = await import("./fixtures.mjs");
  const { promotionOf } = await import("../../../src/promotion/index.mjs");
  const p = promotionOf({}, { record: makeRecord(), membership: makeMembership(), order: ["a", "b", "legacy-store"] });
  p.registerFact("producingGroup", "legacy-store", () => "g");
  /** @type {string[]} */
  const seen = [];
  for (const m of ["legacy-store", "b", "a"]) p.registerStep(m, { check: () => { seen.push(m); return null; } });
  assert.equal(p.promote(create(ID, infoDoc(ID, { group: "g" }))).ok, true);
  assert.deepEqual(seen, ["a", "b", "legacy-store"]);
});

/* The modules' total order, as `build/modules.json` states it: its ids by layer, then by their place in the file. */
/** @returns {Promise<string[]>} */
const modulesOrder = async () => {
  const { readFile } = await import("node:fs/promises");
  const { modules } = /** @type {{modules: {layer: number, id: string}[]}} the module list, as this test reads it */ (
    JSON.parse(await readFile(new URL("../../../../build/modules.json", import.meta.url), "utf8")));
  return modules.map(/** @param {{layer: number, id: string}} m @param {number} i @returns {[number, number, string]} */
                     (m, i) => [m.layer, i, m.id]).sort((a, b) => (a[0] - b[0]) || (a[1] - b[1])).map((x) => x[2]);
};

test("R39: two steps registered in reverse order still run in the modules' order when none is given (connections writes refs before inquiry reads them)", () => {
  const { p } = makePromotion();
  /** @type {string[]} */
  const seen = [];
  for (const m of ["inquiry", "connections"])
    p.registerStep(m, { check: () => { seen.push(`check:${m}`); return null; }, project: () => { seen.push(`project:${m}`); return null; } });
  assert.equal(p.promote(create(ID, infoDoc(ID))).ok, true);
  assert.deepEqual(seen, ["check:connections", "check:inquiry", "project:connections", "project:inquiry"]);
});

test("R39, R45, R46: with no order given, every module's steps and listeners run in the modules' total order, the layer order of build/modules.json; an unknown module runs last", async () => {
  const order = await modulesOrder();
  const { p, record } = makePromotion();
  /** @type {string[]} */
  const checks = [];
  /** @type {string[]} */
  const projections = [];
  /** @type {string[]} */
  const committed = [];
  /** @type {string[]} */
  const reopened = [];
  /* Registered in the reverse of the order, an unknown module first. */
  for (const m of ["not-a-module", ...[...order].reverse()]) {
    assert.equal(p.registerStep(m, { check: () => { checks.push(m); return null; },
                                     project: () => { projections.push(m); return null; } }).ok, true);
    assert.equal(p.onCommitted(m, () => { committed.push(m); }).ok, true);
    assert.equal(p.onReopened(m, () => { reopened.push(m); return null; }).ok, true);
  }
  const want = [...order, "not-a-module"];
  const inq = "INQ-2026-0001";
  const r = p.promote({ ...create(inq, doc({ id: inq, object_type: "inquiry", title: "Q", current_state: "deferred",
    created: T0, last_updated: T0, group: "test-group", state_history: "[]" })), replay: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  /** @type {Promise<void>} */
  const settled = new Promise((res) => setTimeout(res, 0));
  await settled;
  assert.deepEqual(checks, want);
  assert.deepEqual(projections, want);
  assert.deepEqual(committed, want);
  assert.equal(p.reopen({ target: inq, reason: "why", viewer: "member:a", author: "member:a" }).ok, true);
  assert.deepEqual(reopened, want);
  const reopenedHead = record.head(inq);
  if (!reopenedHead) assert.fail("the inquiry is held");
  assert.equal(reopenedHead.currentState, "open");
});

test("R40: a fact with no registered provider refuses the act that needs it with FACT_UNAVAILABLE; a fact registered twice is STEP_DECLARED", () => {
  const bare = makePromotion({ facts: false });
  const r = bare.p.promote(create(ID, infoDoc(ID)));
  assert.deepEqual([r.reason, r.fact], ["FACT_UNAVAILABLE", "producingGroup"]);
  bare.p.registerFact("producingGroup", "legacy-store", () => "test-group");
  const a = bare.p.promote(create(ID, infoDoc(ID, { current_state: "verified" })));
  assert.equal(a.ok, true);
  const c = bare.p.promote(revise(ID, a.bundleSha, infoDoc(ID, { current_state: "retired" })));
  assert.deepEqual([c.reason, c.fact], ["FACT_UNAVAILABLE", "citedBy"]);
  const again = bare.p.registerFact("producingGroup", "legacy-store", () => "x");
  if (again.ok) assert.fail(JSON.stringify(again));
  assert.equal(again.reason, "STEP_DECLARED");
  const other = bare.p.registerFact("producingGroup", "other", () => "x");
  if (other.ok) assert.fail(JSON.stringify(other));
  assert.equal(other.reason, "STEP_DECLARED");
  const reopen = makePromotion({ facts: false });
  reopen.p.registerFact("producingGroup", "legacy-store", () => "test-group");
  const inq = doc({ id: "INQ-2026-0001", object_type: "inquiry", title: "Q", current_state: "concluded", created: T0, last_updated: T0 });
  assert.equal(reopen.p.promote({ ...create("INQ-2026-0001", inq), replay: true }).ok, true);
  const x = reopen.p.reopen({ target: "INQ-2026-0001", reason: "why", viewer: "member:a", author: "member:a" });
  assert.deepEqual([x.reason, x.fact], ["FACT_UNAVAILABLE", "caseMember"]);
});

/* PROMOTION #35 (T37): a provider that throws refuses the act that reads it FACT_FAILED (C-102.5) with its row, as
   `fact` answers it (R40), never a raw failure of the act (R37); nothing is written (R2). */
test("R40 R37 R2: a fact whose provider throws refuses the act FACT_FAILED with its row, naming the fact; nothing is written", () => {
  const bare = makePromotion({ facts: false });
  bare.p.registerFact("producingGroup", "legacy-store", () => { throw new Error("the group is unreadable"); });
  const r = bare.p.promote(create(ID, infoDoc(ID)));
  assert.deepEqual([r.ok, r.reason, r.code, r.check, r.fact], [false, "FACT_FAILED", "FACT_FAILED", "C-102.5", "producingGroup"]);
  assert.equal(typeof r.translation, "string");
  if (typeof r.detail !== "string") assert.fail("the refusal says why");
  assert.match(r.detail, /the group is unreadable/);
  assert.equal(bare.record.head(ID), null, "a refused promotion writes nothing");
  const reopen = makePromotion({ facts: false });
  reopen.p.registerFact("producingGroup", "legacy-store", () => "test-group");
  reopen.p.registerFact("caseMember", "publication", () => { throw new Error("no case index"); });
  const inq = doc({ id: "INQ-2026-0001", object_type: "inquiry", title: "Q", current_state: "concluded", created: T0, last_updated: T0 });
  assert.equal(reopen.p.promote({ ...create("INQ-2026-0001", inq), replay: true }).ok, true);
  const x = reopen.p.reopen({ target: "INQ-2026-0001", reason: "why", viewer: "member:a", author: "member:a" });
  assert.deepEqual([x.ok, x.reason, x.check, x.fact], [false, "FACT_FAILED", "C-102.5", "caseMember"]);
  const inqHead = reopen.record.head("INQ-2026-0001");
  if (!inqHead) assert.fail("the inquiry is held");
  assert.equal(inqHead.currentState, "concluded", "the inquiry is not reopened");
});

test("R35: promote, reopen and runCaseGate make no network call; runGate's one outside question is hasCapture; times are the clock's or the document's", async () => {
  const fetch0 = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => { calls++; throw new Error("no network"); };
  try {
    const env = makePromotion({ now: () => "2026-09-26T12:34:56.789Z" });
    const a = env.p.promote(create(ID, infoDoc(ID)));
    const entry = env.record.manifestEntry(ID, "k1");
    if (!entry) assert.fail("the creation's manifest entry is held");
    assert.equal(entry.created, T0);
    const inq = doc({ id: "INQ-2026-0001", object_type: "inquiry", title: "Q", current_state: "deferred", created: T0, last_updated: T0, state_history: "[]" });
    env.p.promote({ ...create("INQ-2026-0001", inq), replay: true });
    const r = env.p.reopen({ target: "INQ-2026-0001", reason: "why", viewer: "member:a", author: "member:a" });
    if (!r.ok) assert.fail(JSON.stringify(r));
    assert.equal(r.at, "2026-09-26T12:34:56Z");
    runCaseGate({ caseId: "CASE-2026-0001", edition: 1, fm: {}, priorCase: null });
    let probes = 0;
    await runGate({ bundleId: ID, image: { "bundle.md": infoDoc(ID) }, knownIds: new Set(), registers: [{ path: "p", capture_sha: "e".repeat(64) }],
                    hasCapture: async () => { probes++; return { present: true }; } });
    assert.equal(probes, 1);
    assert.equal(a.ok, true);
  } finally { globalThis.fetch = fetch0; }
  assert.equal(calls, 0);
});

test("R36: no place is named: a group elsewhere promotes, reopens and is refused in words that name no jurisdiction", () => {
  const env = makePromotion({ group: "lakeshore-tenants" });
  /** @type {PromoteAnswer[]} */
  const answers = [];
  const a = env.p.promote(create(ID, infoDoc(ID, { group: "lakeshore-tenants" })));
  answers.push(a, env.p.promote(revise(ID, "0".repeat(64), infoDoc(ID))), env.p.promote({}),
               env.p.promote(create("INFO-2026-0002", infoDoc("INFO-2026-0002"), { meta: { object_type: "bias" } })));
  assert.equal(a.ok, true);
  const lakeHead = env.record.head(ID);
  if (!lakeHead) assert.fail("the bundle is held");
  assert.equal(lakeHead.groupId, "lakeshore-tenants");
  for (const x of answers) assert.doesNotMatch(JSON.stringify(x), /oakland|alameda|california/i);
});

test("R37: every no names which kind of no, and an undetermined fact is never rounded to a refusal or a pass", () => {
  const env = makePromotion({ facts: false });
  const got = [env.p.promote(null), env.p.promote({}), env.p.promote(create(ID, infoDoc(ID))),
               env.p.reopen({}), env.p.reopen({ author: "member:a" }), env.p.reopen({ author: "member:a", reason: "r" })];
  for (const r of got) {
    assert.equal(r.ok, false);
    if (typeof r.reason !== "string") assert.fail(JSON.stringify(r));
    assert.match(r.reason, /^[A-Z_]+$/);
  }
  const third = got[2];
  if (!third) assert.fail("six answers");
  assert.equal(third.reason, "FACT_UNAVAILABLE");
});

test("R38: a rule held at the door and in the catalogue is the catalogue's one function or row, never a second copy", () => {
  const env = makePromotion();
  /* Name uniqueness is the one projectNameKey (this module's since T18, the catalogue's before). */
  const names = ["Sewer Fund", "sewer  fund", " SEWER FUND ", "Sewer-Fund", "Sewer Funds"];
  /** @param {string | undefined} t */
  const pd = (t) => doc({ object_type: "project", title: t, current_state: "forming", created: T0, last_updated: T0 });
  const first = env.p.promote({ base: null, snapKey: "a", author: "member:a", files: [{ path: "bundle.md", text: pd(names[0]) }], meta: {} });
  assert.equal(first.ok, true);
  for (const n of names.slice(1)) {
    const r = env.p.promote({ base: null, snapKey: n, author: "member:a", files: [{ path: "bundle.md", text: pd(n) }], meta: {} });
    assert.equal(r.reason === "NAME_TAKEN", projectNameKey(n) === projectNameKey(names[0]), n);
  }
  /* Each door refusal with a catalogue row carries that row's check id. */
  const { p, record } = makePromotion();
  const h = p.promote(create(ID, infoDoc(ID)));
  assert.equal(p.promote(revise(ID, "1".repeat(64), infoDoc(ID))).check, PROMOTION_ROW_CHECKS.CAS_STALE.check);
  assert.equal(p.promote(create("INFO-2026-0002", infoDoc("INFO-2026-0002"), { meta: { object_type: "action" } })).check,
               PROMOTED_TYPE_CHECKS.ENVELOPE_TYPE_DISAGREES.check);
  assert.equal(p.promote({ bundleId: "PROJ-2026-0001-x", base: null, snapKey: "s", files: [{ path: "bundle.md", text: pd("x") }], meta: {} }).check,
               PROJECT_MINT_CHECKS.PROJECT_ID_SUPPLIED.check);
  /* The state machine is the catalogue's table: bias refusals carry its row. */
  const b = "BIAS-2026-0001";
  /** @param {string} s */
  const bd = (s) => doc({ id: b, object_type: "bias", title: "Lens", current_state: s, created: T0, last_updated: T0 });
  const bb = p.promote({ ...create(b, bd("adopted")), replay: true });
  if (!bb.ok) assert.fail(JSON.stringify(bb));
  const back = p.promote(revise(b, bb.bundleSha, bd("proposed")));
  assert.equal(back.check, PROMOTION_ROW_CHECKS.BIAS_ILLEGAL_TRANSITION.check);
  assert.deepEqual(back.legal_from, vocabFor(STATES, "bias")?.edges.adopted);
  void h; void record;
});

/* N854 (T43): R38's two arms, C-1.1 and C-2.1, each judged at the door by record-grammar's own function, held equal to it
   over every case, with the negative controls K874 asks for (an exact id passes; a clean front matter passes). */
test("R38 (N854): C-1.1 at the door is record-grammar's idDisagrees: a padded id is BUNDLE_ID_DISAGREES at creation and revision, an exact id passes, a non-string id is not this refusal, a replay is exempt", () => {
  const { p, record } = makePromotion();
  const head = p.promote(create(ID, infoDoc(ID)));
  assert.equal(head.ok, true, JSON.stringify(head));
  /* The id lines, as the document states them: exact (the control), padded inside quotes (the parser keeps the spaces),
     trailing spaces outside quotes (the parser trims them, so exact), another id, a number and a list. */
  const lines = [`"${ID}"`, `" ${ID}"`, `"${ID} "`, `${ID}   `, '"INFO-2026-0009"', "5", "[a]"];
  let n = 0;
  for (const line of lines) {
    const text = infoDoc(ID).replace(`id: ${ID}`, `id: ${line}`);
    const fm = parseFrontmatter(text).data;
    const want = idDisagrees(fm, ID);
    const other = `INFO-2026-01${String(++n).padStart(2, "0")}`;
    const created = p.promote(create(other, text));   // filed under another id: refused exactly when it disagrees there
    assert.equal(created.reason === "BUNDLE_ID_DISAGREES", idDisagrees(fm, other), `creation, id: ${line}`);
    const before = record.dump();
    const idHead = record.head(ID);
    if (!idHead) assert.fail("the bundle is held");
    const r = p.promote(revise(ID, idHead.bundleSha, text, { snapKey: `r-${n}` }));
    assert.equal(r.reason === "BUNDLE_ID_DISAGREES", want, `revision, id: ${line} -> ${JSON.stringify(r).slice(0, 200)}`);
    if (want) {
      assert.deepEqual([r.ok, r.code, r.check], [false, "BUNDLE_ID_DISAGREES", "C-1.1"]);
      assert.equal(record.dump(), before, "nothing written");
    } else assert.notEqual(r.reason, "BUNDLE_ID_DISAGREES");
  }
  /* The arms named: padded refused, exact passed (negative control), a number not this refusal. */
  const padded = p.promote(create("INFO-2026-0201", infoDoc("INFO-2026-0201").replace("id: INFO-2026-0201", 'id: " INFO-2026-0201"')));
  assert.deepEqual([padded.reason, padded.document_id, padded.bundle_id], ["BUNDLE_ID_DISAGREES", " INFO-2026-0201", "INFO-2026-0201"]);
  assert.equal(p.promote(create("INFO-2026-0202", infoDoc("INFO-2026-0202").replace("id: INFO-2026-0202", 'id: "INFO-2026-0202"'))).ok, true);
  assert.notEqual(p.promote(create("INFO-2026-0203", infoDoc("INFO-2026-0203").replace("id: INFO-2026-0203", "id: 5"))).reason, "BUNDLE_ID_DISAGREES");
  /* A replay is exempt (R14). */
  assert.equal(p.promote({ ...create("INFO-2026-0204", infoDoc("INFO-2026-0204").replace("id: INFO-2026-0204", 'id: " INFO-2026-0204"')),
                           replay: true }).ok, true);
});

test("R38 (N854, K2706): C-2.1 at the door is record-grammar's parser: a creation or a revision is BUNDLE_MD_UNREADABLE whenever parseFrontmatter answers any C-2.1 finding, a clean front matter passes, a C-2.4 buried key is not this refusal", () => {
  const clean = infoDoc(ID);
  /** @param {string} needle @param {string} insert */
  const at = (needle, insert) => clean.replace(needle, `${needle}${insert}`);
  /** @type {[string, string][]} */
  const cases = [
    ["clean (the control)", clean],
    ["a key given twice", at("title: A report\n", "title: A report\n")],
    ["an array item outside any block", at("group: test-group\n", "  - stray\n")],
    ["an array item indented 4", at("group: test-group\n", "refs:\n    - a\n")],
    ["an array item inside a map block", at("group: test-group\n", "meta:\n  k: v\n  - a\n")],
    ["an unfit indented key", at("group: test-group\n", "      odd: 1\n")],
    ["a line outside the grammar", at("group: test-group\n", "this is not yaml\n")],
    ["no front matter", "no front matter here"],
    ["a fence never closed", "---\nid: x\n"],
    ["a buried core key (C-2.4)", at("group: test-group\n", "      object_type: information\n")],
  ];
  for (const [what, text] of cases) {
    const { p, record } = makePromotion();
    const head = p.promote(create(ID, clean));
    assert.equal(head.ok, true, JSON.stringify(head));
    const parsed = parseFrontmatter(text);
    const c21 = parsed.findings.filter((x) => x.check === "C-2.1");
    const before = record.dump();
    const r = p.promote(revise(ID, head.bundleSha, text));
    assert.equal(r.reason === "BUNDLE_MD_UNREADABLE", c21.length > 0, `${what}: ${JSON.stringify(r).slice(0, 300)}`);
    if (c21.length) {
      assert.deepEqual([r.ok, r.code, r.check, r.why], [false, "BUNDLE_MD_UNREADABLE", "C-2.1", "front_matter"], what);
      assert.deepEqual(r.grammar, c21.map((x) => x.message), what);
      assert.equal(record.dump(), before, `${what}: nothing written`);
    }
    if (what.startsWith("clean")) assert.equal(r.ok, true, JSON.stringify(r));
    /* K2706: a creation is asked the same, so nothing is admitted that its next revision would be refused. */
    const NEW = "INFO-2026-0301";
    const madeBefore = record.dump();
    const c = p.promote(create(NEW, text.replaceAll(ID, NEW)));
    assert.equal(c.reason === "BUNDLE_MD_UNREADABLE", c21.length > 0, `creation, ${what}: ${JSON.stringify(c).slice(0, 300)}`);
    if (c21.length) {
      assert.deepEqual([c.ok, c.check, c.why, c.grammar], [false, "C-2.1", "front_matter", c21.map((x) => x.message.replaceAll(ID, NEW))], what);
      assert.equal(record.dump(), madeBefore, `creation, ${what}: nothing written`);
    }
    if (what.startsWith("clean")) assert.equal(c.ok, true, JSON.stringify(c));
  }
  /* Readability comes before the compare-and-swap (R17): a duplicate key over a stale base is still unreadable. */
  const { p, head } = held();
  const twiceKeyed = cases[1];
  if (!twiceKeyed) assert.fail("a duplicate-key case");
  assert.equal(p.promote(revise(ID, "0".repeat(64), twiceKeyed[1])).reason, "BUNDLE_MD_UNREADABLE");
  void head;
});

test("R40: fact(name, ...args) reads a registered fact for a later module; unprovided it is FACT_UNAVAILABLE, never a value; a throwing provider is FACT_FAILED", () => {
  const { p } = makePromotion({ caseMember: new Set(["INQ-2026-0001"]) });
  assert.deepEqual(p.fact("caseMember", "INQ-2026-0001"), { ok: true, fact: "caseMember", value: true });
  /* A false value is a value, and is told apart from an unprovided fact. */
  assert.deepEqual(p.fact("caseMember", "INQ-2026-0002"), { ok: true, fact: "caseMember", value: false });
  assert.deepEqual(p.fact("citedBy", ID), { ok: true, fact: "citedBy", value: [] });
  for (const name of ["nobodyProvides", "", null, undefined, 7]) {
    const r = p.fact(name);
    assert.equal(r.ok, false);
    assert.equal(r.reason, "FACT_UNAVAILABLE");
    assert.equal("value" in r, false);
    assert.equal(r.fact, typeof name === "string" ? name : null);
  }
  p.registerFact("fragile", "legacy-store", () => { throw new Error("down"); });
  const f = p.fact("fragile");
  if (f.ok) assert.fail(JSON.stringify(f));
  assert.deepEqual([f.ok, f.reason, f.fact, "value" in f], [false, "FACT_FAILED", "fragile", false]);
  if (typeof f.detail !== "string") assert.fail("the refusal says why");
  assert.match(f.detail, /down/);
  /* The arguments reach the provider as given. */
  p.registerFact("echo", "later", (...a) => a);
  const echoed = p.fact("echo", 1, "two", null);
  if (!echoed.ok) assert.fail(JSON.stringify(echoed));
  assert.deepEqual(echoed.value, [1, "two", null]);
});

/** @returns {Promise<void>} */
const tick = () => new Promise((r) => setTimeout(r, 0));

test("R45: onCommitted — after an accepted promotion commits, every listener is called once, in the modules' total order, with {bundleId, bundleSha, type, replay}; a second registration is LISTENER_DECLARED", async () => {
  const { makeRecord, makeMembership } = await import("./fixtures.mjs");
  const { promotionOf } = await import("../../../src/promotion/index.mjs");
  const record = makeRecord();
  const p = promotionOf({}, { record, membership: makeMembership(), order: ["scheduler", "legacy-store"] });
  p.registerFact("producingGroup", "legacy-store", () => "g");
  /** @type {[string, CommittedNotice, unknown][]} */
  const seen = [];
  for (const m of ["legacy-store", "scheduler"])
    assert.equal(p.onCommitted(m, (n) => { seen.push([m, n, record.head(n.bundleId)?.bundleSha]); }).ok, true);
  const declared = p.onCommitted("scheduler", () => {});
  if (declared.ok) assert.fail(JSON.stringify(declared));
  assert.equal(declared.reason, "LISTENER_DECLARED");
  assert.equal(p.onCommitted("", () => {}).ok, false);
  const a = p.promote(create(ID, infoDoc(ID, { group: "g" })));
  assert.equal(a.ok, true);
  /** @type {[string, CommittedNotice, unknown][]} */
  const noneSeen = [];
  assert.deepEqual(seen, noneSeen, "never inside the promotion's own call");
  await tick();
  const n = { bundleId: ID, bundleSha: a.bundleSha, type: "information", replay: false };
  assert.deepEqual(seen, [["scheduler", n, a.bundleSha], ["legacy-store", n, a.bundleSha]]);
  const b = p.promote({ ...revise(ID, a.bundleSha, infoDoc(ID, { group: "g", title: "Again" })), replay: true });
  if (!b.ok) assert.fail(JSON.stringify(b));
  await tick();
  assert.deepEqual(seen.slice(2).map(([m, x]) => [m, x]), [["scheduler", { bundleId: ID, bundleSha: b.bundleSha, type: "information", replay: true }],
                                                          ["legacy-store", { bundleId: ID, bundleSha: b.bundleSha, type: "information", replay: true }]]);
  /* Never for a refused promotion, nor for one answered wrote: false. */
  const before = seen.length;
  assert.equal(p.promote(revise(ID, "0".repeat(64), infoDoc(ID, { group: "g" }), { snapKey: "k3" })).reason, "CAS_STALE");
  const again = p.promote({ ...revise(ID, a.bundleSha, infoDoc(ID, { group: "g", title: "Again" })), replay: true });
  if (!again.ok) assert.fail(JSON.stringify(again));
  assert.deepEqual([again.ok, again.wrote], [true, false]);
  const stepRefused = makePromotion();
  let called = 0;
  stepRefused.p.onCommitted("x", () => { called++; });
  stepRefused.p.registerStep("later", { project: () => ({ ok: false, reason: "LATER_SAYS_NO" }) });
  assert.equal(stepRefused.p.promote(create(ID, infoDoc(ID))).reason, "LATER_SAYS_NO");
  await tick();
  assert.equal(seen.length, before);
  assert.equal(called, 0);
});

test("R45: inside a caller's transaction the notice waits for that transaction's commit, and a promotion rolled back with it is never announced", async () => {
  const { p, record } = makePromotion();
  /** @type {[string, unknown][]} */
  const got = [];
  p.onCommitted("later", (n) => { got.push([n.bundleId, record.head(n.bundleId)?.bundleSha ?? null]); });
  /* The caller's transaction commits: the notice comes after, and the record then holds what it names. */
  /** @type {PromoteAnswer | undefined} */
  let inner;
  const outer = record.transact(() => {
    inner = p.promote(create(ID, infoDoc(ID)));
    record.db.prepare("INSERT INTO side VALUES ('caller','v')").run();
    return { ok: true };
  });
  if (!inner || !inner.ok) assert.fail(JSON.stringify(inner));
  assert.deepEqual([outer.ok, inner.ok], [true, true]);
  /** @type {[string, unknown][]} */
  const noneGot = [];
  assert.deepEqual(got, noneGot);
  await tick();
  assert.deepEqual(got, [[ID, inner.bundleSha]]);
  /* The caller's transaction rolls back after promote answered ok: nothing is announced. */
  const other = "INFO-2026-0002";
  const rolled = record.transact(() => {
    const r = p.promote(create(other, infoDoc(other)));
    assert.equal(r.ok, true);
    return { ok: false, reason: "CALLER_CHANGED_ITS_MIND" };
  });
  assert.equal(rolled.reason, "CALLER_CHANGED_ITS_MIND");
  assert.equal(record.head(other), null);
  await tick();
  assert.deepEqual(got, [[ID, inner.bundleSha]]);
  /* Several promotions in one caller's transaction: one notice each, in commit order. */
  const ids = ["INFO-2026-0003", "INFO-2026-0004"];
  record.transact(() => { for (const id of ids) p.promote(create(id, infoDoc(id))); return { ok: true }; });
  await tick();
  assert.deepEqual(got.slice(1).map(([id]) => id), ids);
});

test("R45: a listener runs outside the transaction and writes no row of the promotion; one that throws or rejects changes neither the answer, what was written, nor another listener's notice", async () => {
  const { p, record } = makePromotion();
  /** @type {string[]} */
  const order = [];
  p.onCommitted("a-throws", () => { order.push("a"); throw new Error("boom"); });
  p.onCommitted("b-rejects", async () => { order.push("b"); throw new Error("later boom"); });
  p.onCommitted("c-writes", (n) => {
    order.push("c");
    /* Outside the promotion's transaction: a write here is its own, and a refusal of it touches nothing promoted. */
    const r = record.transact(() => { record.db.prepare("INSERT INTO side VALUES ('listener', ?)").run(n.bundleId); return { ok: false, reason: "NO" }; });
    assert.equal(r.reason, "NO");
  });
  const a = p.promote(create(ID, infoDoc(ID)));
  const answer = JSON.stringify(a), after = record.dump();
  await tick(); await tick();
  assert.deepEqual(order, ["a", "b", "c"]);
  assert.equal(JSON.stringify(a), answer);
  assert.equal(record.dump(), after);
  const aHead = record.head(ID);
  if (!aHead) assert.fail("the bundle is held");
  if (!a.ok) assert.fail(JSON.stringify(a));
  assert.equal(aHead.bundleSha, a.bundleSha);
  /* The acts that promote through promote are announced too: reopen and fork. */
  const inq = "INQ-2026-0001";
  /** @type {string[]} */
  const seen = [];
  p.onCommitted("d-counts", (n) => seen.push(n.bundleId));
  const d = p.promote({ ...create(inq, doc({ id: inq, object_type: "inquiry", title: "Q", current_state: "deferred", created: T0,
    last_updated: T0, state_history: "[]" })), replay: true });
  assert.equal(d.ok, true);
  assert.equal(p.reopen({ target: inq, reason: "why", viewer: "member:a", author: "member:a" }).ok, true);
  await tick();
  assert.deepEqual(seen, [inq, inq]);
});

/* R45's last sentence (T23, monitoring R29, K1094): scheduler arms for a promotion that leaves a bundle monitored OR
   holds a ratified sweep. The notice is the same for both: promotion tells every listener of every accepted promotion,
   after its commit, and the listener reads the committed bundle to decide. So a promotion holding a ratified sweep is
   told exactly as one leaving a bundle monitored is, at the moment the record holds the sweep; refused and `wrote:
   false` ones are not told, whatever they hold. */
test("R45: a listener is told of an accepted promotion holding a ratified sweep, as of one leaving a bundle monitored — once, after its commit, with the record then holding the sweep; never of a refused or unwritten one", async () => {
  const { makeRecord, makeMembership } = await import("./fixtures.mjs");
  const { promotionOf } = await import("../../../src/promotion/index.mjs");
  const record = makeRecord();
  const p = promotionOf({}, { record, membership: makeMembership(), order: ["scheduler"] });
  p.registerFact("producingGroup", "legacy-store", () => "g");
  /* The listener as scheduler's arm would read it: the committed gathering file, monitored requests and ratified sweeps. */
  /** @type {{n: CommittedNotice, headSha: unknown, monitored: boolean, ratifiedSweeps: unknown[]}[]} */
  const told = [];
  assert.equal(p.onCommitted("scheduler", (n) => {
    const gFile = record.readFile(n.bundleId, "data/gathering.json");
    const g = /** @type {{requests?: ({cadence?: unknown} | null)[], sweeps?: ({ratified?: unknown, id?: unknown} | null)[]}} the
                 gathering file as the listener reads it */ (JSON.parse((gFile && "text" in gFile ? gFile.text : undefined) ?? "{}"));
    told.push({ n, headSha: record.head(n.bundleId)?.bundleSha ?? null,
                monitored: (g.requests || []).some((r) => r && r.cadence && r.cadence !== "none"),
                ratifiedSweeps: (g.sweeps || []).filter((s) => s && s.ratified === true).map((s) => s?.id) });
  }).ok, true);
  /** @param {object} g */
  const gathering = (g) => ({ path: "data/gathering.json", text: JSON.stringify(g) });
  const SWEEP = { id: "agendas", title: "Council agendas", ratified: true, sources: ["https://records.example.org"],
                  seeds: ["https://records.example.org/agendas"], match: { terms: ["budget"], formats: ["pdf"] },
                  cadence: "weekly", budget: { per_run: 10, backlog: 50 } };
  const MON = "INFO-2026-0101", SWP = "INFO-2026-0102";
  /** @param {unknown} v @returns {v is readonly unknown[]} */
  const isList = (v) => Array.isArray(v);
  /** @param {Readonly<Record<string, unknown>>} pkg @param {...unknown} extra */
  const withFiles = (pkg, ...extra) => {
    const files = pkg.files;
    if (!isList(files)) assert.fail("a package lists its files");
    return { ...pkg, files: [...files, ...extra] };
  };

  /* One leaving a bundle monitored, and one holding a ratified sweep (no monitored request): each told once. */
  const m = p.promote(withFiles(create(MON, infoDoc(MON, { group: "g" })),
    gathering({ requests: [{ id: "GATH-1", cadence: "daily", locators: ["https://records.example.org/x"] }] })));
  const s = p.promote(withFiles(create(SWP, infoDoc(SWP, { group: "g" })), gathering({ sweeps: [SWEEP] })));
  assert.deepEqual([m.ok, s.ok], [true, true], JSON.stringify([m, s]));
  if (!m.ok || !s.ok) assert.fail(JSON.stringify([m, s]));
  /** @type {{n: CommittedNotice, headSha: unknown, monitored: boolean, ratifiedSweeps: unknown[]}[]} */
  const noneTold = [];
  assert.deepEqual(told, noneTold, "never inside the promotion's own call");
  await tick();
  assert.deepEqual(told, [
    { n: { bundleId: MON, bundleSha: m.bundleSha, type: "information", replay: false }, headSha: m.bundleSha, monitored: true, ratifiedSweeps: [] },
    { n: { bundleId: SWP, bundleSha: s.bundleSha, type: "information", replay: false }, headSha: s.bundleSha, monitored: false, ratifiedSweeps: ["agendas"] },
  ]);

  /* A revision that ratifies a sweep (an unratified one before) is told, the record then holding it ratified. */
  const U = "INFO-2026-0103";
  const u = p.promote(withFiles(create(U, infoDoc(U, { group: "g" })), gathering({ sweeps: [{ ...SWEEP, ratified: false }] })));
  if (!u.ok) assert.fail(JSON.stringify(u));
  await tick();
  const toldU = told.at(-1);
  if (!toldU) assert.fail("told");
  assert.deepEqual(toldU.ratifiedSweeps, [], "an unratified sweep: told, and the listener finds none ratified");
  const r = p.promote(withFiles(revise(U, u.bundleSha, infoDoc(U, { group: "g" })), gathering({ sweeps: [SWEEP] })));
  assert.equal(r.ok, true, JSON.stringify(r));
  await tick();
  assert.deepEqual(told.at(-1), { n: { bundleId: U, bundleSha: r.bundleSha, type: "information", replay: false },
                                  headSha: r.bundleSha, monitored: false, ratifiedSweeps: ["agendas"] });
  /* A replay holding a ratified sweep is told too, `replay: true`. */
  const R = "INFO-2026-0104";
  const rp = p.promote({ ...withFiles(create(R, infoDoc(R, { group: "g" })), gathering({ sweeps: [SWEEP] })), replay: true });
  assert.equal(rp.ok, true, JSON.stringify(rp));
  await tick();
  const toldR = told.at(-1);
  if (!toldR) assert.fail("told");
  assert.deepEqual([toldR.n, toldR.ratifiedSweeps], [{ bundleId: R, bundleSha: rp.bundleSha, type: "information", replay: true }, ["agendas"]]);

  /* Never for a refused promotion holding a ratified sweep, nor for one answered wrote: false. */
  const before = told.length;
  const stale = p.promote(withFiles(revise(SWP, "0".repeat(64), infoDoc(SWP, { group: "g", title: "Again" }), { snapKey: "k3" }),
                                    gathering({ sweeps: [SWEEP] })));
  assert.equal(stale.reason, "CAS_STALE");
  const again = p.promote(withFiles(revise(U, u.bundleSha, infoDoc(U, { group: "g" })), gathering({ sweeps: [SWEEP] })));
  if (!again.ok) assert.fail(JSON.stringify(again));
  assert.deepEqual([again.ok, again.wrote], [true, false]);
  const fresh = "INFO-2026-0105";
  const rolled = record.transact(() => {
    assert.equal(p.promote(withFiles(create(fresh, infoDoc(fresh, { group: "g" })), gathering({ sweeps: [SWEEP] }))).ok, true);
    return { ok: false, reason: "CALLER_CHANGED_ITS_MIND" };
  });
  assert.equal(rolled.reason, "CALLER_CHANGED_ITS_MIND");
  await tick();
  assert.equal(told.length, before, JSON.stringify(told.slice(before)));
});

test("R47: registerCaseCatalogue — a later module registers the case-document catalogue once; any second registration is STEP_DECLARED; a fn that is not a function (or no module) is LISTENER_MALFORMED; R33 then runs it, with no change of shape or GATE_VERSION", async () => {
  const { GATE_VERSION } = await import("../../../src/promotion/index.mjs");
  const { p } = makePromotion();
  const ctx = { caseId: "CASE-2026-0001", edition: 2, fm: { schema: "bio-case-document/4", case_id: "CASE-2026-0001" },
                priorCase: { assertions: [] }, body: "the body", memberBasis: { "INQ-2026-0001": [] } };
  /* Before any registration, nothing judges the document: C-102.9, as the free gate answers with no catalogue (R33, K529). */
  const unjudged = runCaseGate(ctx);
  assert.deepEqual([unjudged.ok, unjudged.findings.map((f) => f.check)], [false, ["CASE_CATALOGUE_FAILED"]]);
  assert.deepEqual(p.runCaseGate(ctx), unjudged);
  for (const [m, fn] of [["ratification", "not a function"], ["ratification", null], ["", () => []], [null, () => []]]) {
    const r = p.registerCaseCatalogue(m, fn);
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason], [false, "LISTENER_MALFORMED"]);
  }
  assert.deepEqual(p.runCaseGate(ctx), unjudged, "a malformed registration registers nothing");
  /** @type {[object | undefined, CaseGateContext][]} */
  const calls = [];
  /** @type {CaseCatalogue} */
  const fn = (fm, c) => { calls.push([fm, c]); return [{ check: "C-41.1", severity: "error", message: "no", repairs: ["fix"] },
                                                       { check: "C-41.2", severity: "warn", message: "hm" }]; };
  assert.deepEqual(p.registerCaseCatalogue("ratification", fn), { ok: true, module: "ratification" });
  for (const m of ["ratification", "publication"]) {
    const r = p.registerCaseCatalogue(m, () => []);
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.module], [false, "STEP_DECLARED", "ratification"]);
  }
  const got = p.runCaseGate(ctx);
  assert.deepEqual(got, { gateVersion: GATE_VERSION, ok: false, findings: [{ check: "C-41.1", detail: "no", repairs: ["fix"] }], warnings: 1 });
  /* The registered catalogue is asked with the facts the document cannot carry about itself, as R33 lists them. */
  assert.deepEqual(calls, [[ctx.fm, { caseId: ctx.caseId, edition: ctx.edition, priorCase: ctx.priorCase, body: ctx.body,
                                     memberBasis: ctx.memberBasis }]]);
  /* The free gate and another host's promotion still have none: a registration is its host's. */
  assert.deepEqual(runCaseGate(ctx), unjudged);
  const other = makePromotion();
  assert.deepEqual(other.p.runCaseGate(ctx), unjudged);
  assert.equal(other.p.registerCaseCatalogue("ratification", () => []).ok, true);
  assert.deepEqual(other.p.runCaseGate(ctx), { gateVersion: GATE_VERSION, ok: true, findings: [], warnings: 0 });
});

test("R33: the case gate never throws: a registered catalogue that throws or answers no list of findings fails closed (ok false), never passes", () => {
  for (const bad of [() => { throw new Error("broken"); }, () => null, () => "fine", () => [null], () => ({ findings: [] })]) {
    const { p } = makePromotion();
    assert.equal(p.registerCaseCatalogue("ratification", bad).ok, true);
    /** @type {(CaseGateArgs | undefined | null)[]} */
    const argsList = [{ caseId: "CASE-2026-0001", edition: 1, fm: {}, priorCase: null }, {}, undefined, null];
    for (const args of argsList) {
      const r = p.runCaseGate(args);
      assert.equal(r.ok, false);
      assert.deepEqual(r.findings.map((f) => f.check), ["CASE_CATALOGUE_FAILED"]);
      const [finding0] = r.findings;
      if (!finding0) assert.fail("one finding");
      assert.equal(typeof finding0.detail, "string");
      /* R29's shape, whole (N275): the one finding, no warnings, the one GATE_VERSION. */
      assert.deepEqual(Object.keys(r), ["gateVersion", "ok", "findings", "warnings"]);
      assert.deepEqual(Object.keys(finding0), ["check", "detail"]);
      assert.deepEqual([r.gateVersion, r.warnings], [GATE_VERSION, 0]);
    }
  }
});

test("R39, R40, R47: STEP_DECLARED is one answer at every registration that already holds what it registers (a step, a fact, the case catalogue), and the malformed registrations carry their rows (C-102.6, C-102.7)", async () => {
  const REGISTRATION_CHECKS = PROMOTION_REGISTRATION_CHECKS;
  const { p } = makePromotion();
  p.registerStep("later", {});
  p.registerCaseCatalogue("ratification", () => []);
  const twice = [p.registerStep("later", {}), p.registerFact("citedBy", "later", () => []),
                 p.registerCaseCatalogue("later", () => [])];
  for (const r of twice) {
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.code], [false, "STEP_DECLARED", "STEP_DECLARED"]);
    /* One code, one site (N254): every STEP_DECLARED carries its row, C-102.8. */
    assert.deepEqual([r.check, r.translation], [REGISTRATION_CHECKS.STEP_DECLARED.check, REGISTRATION_CHECKS.STEP_DECLARED.translation]);
    assert.equal(typeof r.detail, "string");
    assert.equal(typeof r.module, "string", "it names the module that holds the registration");
  }
  const factTwice = twice[1];
  if (!factTwice || factTwice.ok) assert.fail(JSON.stringify(factTwice));
  assert.equal(factTwice.fact, "citedBy");
  assert.equal(factTwice.module, "legacy-store");
  /** @type {[Refusal | Registered | FactRegistered, "FACT_MALFORMED" | "STEP_MODULE_UNNAMED"][]} */
  const malformed = [[p.registerFact("", "m", () => 1), "FACT_MALFORMED"], [p.registerFact("f", "", () => 1), "FACT_MALFORMED"],
                     [p.registerFact("f", "m", 1), "FACT_MALFORMED"], [p.registerStep("", {}), "STEP_MODULE_UNNAMED"],
                     [p.registerStep(undefined), "STEP_MODULE_UNNAMED"]];
  for (const [r, code] of malformed) {
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.deepEqual([r.ok, r.reason, r.check, r.translation], [false, code, REGISTRATION_CHECKS[code].check, REGISTRATION_CHECKS[code].translation]);
  }
  /* Nothing a refused registration named was registered. */
  const unregistered = p.fact("f");
  if (unregistered.ok) assert.fail(JSON.stringify(unregistered));
  assert.equal(unregistered.reason, "FACT_UNAVAILABLE");
});

test("R49: promotion's listener registrations refuse through membership's listenerRefusal (its R81), which this module re-exports as the one function", async () => {
  const promotion = await import("../../../src/promotion/index.mjs");
  const membership = await import("../../../src/membership/index.mjs");
  /* One function, two spellings: the re-export is membership's own. */
  assert.equal(promotion.listenerRefusal, membership.listenerRefusal);
  const { listenerRefusal } = membership;
  const fn = () => null;
  const { p } = makePromotion();
  /* onCommitted and onReopened (R45, R46): accepted once, then every refusal is listenerRefusal's answer, byte for byte. */
  /** @type {("onCommitted" | "onReopened")[]} */
  const registrations = ["onCommitted", "onReopened"];
  for (const reg of registrations) {
    assert.deepEqual(p[reg]("a", fn), { ok: true, module: "a" });
    assert.deepEqual(p[reg]("b", fn), { ok: true, module: "b" });
    for (const m of ["a", "b"]) {
      const r = p[reg](m, fn);
      if (r.ok) assert.fail(JSON.stringify(r));
      assert.deepEqual([r.ok, r.reason, r.module], [false, "LISTENER_DECLARED", m]);
      assert.deepEqual(r, listenerRefusal([{ module: "a" }, { module: "b" }], m, fn));
    }
    for (const [m, f] of [["", fn], [null, fn], [7, fn], ["c", null], ["c", "fn"]]) {
      const r = p[reg](m, f);
      if (r.ok) assert.fail(JSON.stringify(r));
      assert.equal(r.reason, "LISTENER_MALFORMED");
      assert.deepEqual(r, listenerRefusal([], m, f));
    }
  }
  /* R47's malformed case is listenerRefusal's; its second registration stays R47's STEP_DECLARED, never a listener's. */
  for (const [m, f] of [["", fn], [null, fn], ["ratification", null], ["ratification", "fn"]]) {
    const r = p.registerCaseCatalogue(m, f);
    if (r.ok) assert.fail(JSON.stringify(r));
    assert.equal(r.reason, "LISTENER_MALFORMED");
    assert.deepEqual(r, listenerRefusal(null, m, f));
  }
  assert.equal(p.registerCaseCatalogue("ratification", fn).ok, true);
  const publication = p.registerCaseCatalogue("publication", fn);
  if (publication.ok) assert.fail(JSON.stringify(publication));
  assert.equal(publication.reason, "STEP_DECLARED");
  /* A refused registration registers nothing: the listeners that were accepted are the only ones called. */
  /** @type {string[]} */
  const seen = [];
  const q = makePromotion();
  q.p.onCommitted("a", () => seen.push("a"));
  q.p.onCommitted("a", () => seen.push("second"));
  q.p.onCommitted("", () => seen.push("unnamed"));
  assert.equal(q.p.promote(create(ID, infoDoc(ID))).ok, true);
  await tick();
  assert.deepEqual(seen, ["a"]);
});
