/* store-assembly's copy of plane's test of this name (K624: by copy). store-assembly R14 (N522; DEC-96 items 1, 4; K1307) and R15 (N520, N522; DEC-112 (3)(6)): `accepted-work`'s one instance per
   host, made before `inquiry`'s factory and handed to every reader and to `case-import`; `case-checker` started, its two
   public reads registered with `public-read`; `case-import` built with the deps it reads, migrated, declared to purge,
   started so that it fills accepted-work's registration, and its ops map spread into the route map, each op reaching its
   handler through control-plane's door. */
import { test } from "node:test";
import { OPS } from "../../../src/op-declarations/index.mjs";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { store, storage, assembleStore, STEP_ORDER } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { strengthOf } from "../../../src/strength/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { reevaluationOf } from "../../../src/reevaluation/index.mjs";
import { caseCarriageOf } from "../../../src/case-carriage/index.mjs";
import { ratificationOf, ratificationOps } from "../../../src/ratification/index.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { importedFindingRef } from "../../../src/inquiry-grammar/index.mjs";
import { caseCheckerProgram, caseFileSpec, CASE_FILE_SPEC_VERSIONS } from "../../../src/case-checker/index.mjs";
import { caseImportOf, caseImportOps, CASE_IMPORT_TABLES } from "../../../src/case-import/index.mjs";

/** @import { FixtureStore } from "./fixture.mjs" */
/** @import { Strength } from "../../../src/strength/index.mjs" */
/** @import { BasisVersions } from "../../../src/basis-versions/index.mjs" */
/** @import { Reevaluation } from "../../../src/reevaluation/index.mjs" */
/** @import { CaseCarriage } from "../../../src/case-carriage/index.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** An answer, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => v !== null && typeof v === "object";
/** The value at `path` in an answer, member by member; undefined where a step is no object.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const memberAt = (v, ...path) => {
  let cur = v;
  for (const k of path) cur = isAnswer(cur) ? cur[k] : undefined;
  return cur;
};
/** a value that is a list, its items still to be read as `unknown` @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** the test's stand-in for an owner's instance where its map is only listed, never called (no instance of the owner's
 *  kind: kept to this one place) @param {object | null} fake @returns {never} */
const standIn = (fake) => /** @type {never} */ (fake);

const CI = [...CASE_IMPORT_TABLES];
/** @param {FixtureStore} x */
const tableNames = (x) => [...x.ctx.storage.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`)].map((r) => r.name);
const REF = importedFindingRef("a".repeat(64), "INQ-2026-0001-held");
const LEG = { ord: 1, target: REF, target_edition: 1 };
/** @param {unknown} findings @returns {unknown[]} each finding's reason, or its code */
const codes = (findings) => {
  assert.ok(isList(findings), "a list of findings");
  return findings.map((f) => memberAt(f, "reason") ?? memberAt(f, "code"));
};

/* Every module that declared a table to purge, in declaration order (record-core R21), each named once. */
/** @param {FixtureStore} x */
function declarers(x) {
  const rc = recordOf(x.ctx);
  /** @type {unknown[]} */
  const out = [];
  for (const t of Object.keys(rc.purge().removed)) {
    const m = memberAt(rc.declarePurge("zz-probe", [t]), "declaredBy");
    if (!out.includes(m)) out.push(m);
  }
  return out;
}

test("R14: accepted-work's instance is made before inquiry's factory, on the plane's promotion, so its check is registered before the first request", async () => {
  assert.ok(REF, "the ref spells");
  const st = storage();
  /* The plane's own promotion (the order it builds it with), made first on this host so its registrations are seen. */
  const promotion = promotionOf(st.ctx, { order: STEP_ORDER });
  /** @type {unknown[]} */
  const seen = [];
  const was = promotion.registerStep.bind(promotion);
  promotion.registerStep = (m, s) => { seen.push(m); return was(m, s); };
  assembleStore(st.ctx, unstated({ STORE: { idFromName: (/** @type {string} */ n) => n } }));
  for (const p of st.blocked) await p;
  const at = (/** @type {string} */ m) => { const i = seen.indexOf(m); assert.notEqual(i, -1, `${m} registered: ${seen.join()}`); return i; };
  assert.ok(at("accepted-work") < at("inquiry"), "accepted-work's check before inquiry's factory registers its step");
  assert.ok(at("accepted-work") < at("basis-versions") && at("accepted-work") < at("strength"), "before its readers");
  assert.equal(seen.filter((m) => m === "accepted-work").length, 1, "registered once");
  /* its rank: the modules' total order, after inquiry-grammar and before inquiry (membership R83) */
  assert.ok(STEP_ORDER.indexOf("accepted-work") > STEP_ORDER.indexOf("inquiry-grammar"));
  assert.ok(STEP_ORDER.indexOf("accepted-work") < STEP_ORDER.indexOf("inquiry"));
  /* a second registration under its name is promotion's refusal: the plane's is held */
  assert.equal(promotion.registerStep("accepted-work", { check: () => null }).ok, false);
});

test("R14: one instance per host is handed to strength, basis-versions, reevaluation, publication and case-import, and case-import's registration serves every reader", async () => {
  const x = await store();
  const aw = acceptedWorkOf(x.ctx);
  assert.equal(strengthOf(x.ctx).acceptedWork, aw, "strength");
  assert.equal(basisVersionsOf(x.ctx).acceptedWork, aw, "basis-versions");
  assert.equal(reevaluationOf(x.ctx).acceptedWork, aw, "reevaluation");
  /* publication reads accepted work through case-carriage, which its factory creates (R18; case-carriage R4) */
  assert.equal(caseCarriageOf(x.ctx).acceptedWork, aw, "publication (case-carriage)");
  assert.equal(caseImportOf(x.ctx).acceptedWork, aw, "case-import");
  /* filled by case-import before the first request, so no other module can */
  const probe = aw.registerAcceptedWork("zz-probe", { finding: () => null, openFlags: () => null, withdrawals: () => null });
  assert.equal(probe.ok, false, JSON.stringify(probe));
  assert.equal(probe.reason, "LISTENER_DECLARED");
  /* every reader reads case-import's answer: an unknown ref is not held (null), never `absent` */
  /** @type {Array<[string, Strength | BasisVersions | Reevaluation | CaseCarriage]>} each reader, by name */
  const readers = [["strength", strengthOf(x.ctx)], ["basis-versions", basisVersionsOf(x.ctx)],
                   ["reevaluation", reevaluationOf(x.ctx)], ["publication (case-carriage)", caseCarriageOf(x.ctx)]];
  for (const [name, r] of readers) {
    const reads = unstated(must(r.acceptedWork, `${name}'s accepted work`));
    assert.equal(reads.acceptedFinding({ ref: REF, edition: 1, viewer: "member:nobody" }), null, name);
    assert.deepEqual(codes(reads.acceptedLegRefusals({ legs: [LEG], viewer: "member:nobody" })),
                     ["IMPORTED_NOT_ACCEPTED"], name);
    assert.ok(Array.isArray(memberAt(reads.acceptanceWithdrawals({ after: null, limit: 10 }), "withdrawals")), name);
  }
  /* negative control: on a host the plane never built, nothing is registered and every read is absent */
  const bare = acceptedWorkOf(storage().ctx);
  assert.equal(memberAt(bare.acceptedFinding({ ref: REF, edition: 1, viewer: "member:nobody" }), "absent"), true);
  assert.deepEqual(codes(bare.acceptedLegRefusals({ legs: [LEG], viewer: "member:nobody" })), ["ACCEPTED_WORK_UNREADABLE"]);
});

test("R15: case-checker is started before the first request: its two public reads are registered with public-read under its name and answer its program and specification", async () => {
  const x = await store();
  const reads = publicReadOf(x.ctx).publicReads().filter((r) => r.module === "case-checker").map((r) => r.name);
  assert.deepEqual(reads, ["casechecker", "casefilespec"]);
  /* a second registration of either name is refused: the plane's stands */
  assert.equal(publicReadOf(x.ctx).registerPublicReads("zz-probe", { casechecker: () => ({}) }).ok, false);
  /* through control-plane's door, as `op=publicread&name=` */
  const v = CASE_FILE_SPEC_VERSIONS[0];
  const spec = await (await x.fetch(`/publicread?name=casefilespec&version=${encodeURIComponent(String(v))}`)).json();
  assert.deepEqual(memberAt(spec, "result", "result"), caseFileSpec(must(v, "a spec version")));
  const prog = await (await x.fetch(`/publicread?name=casechecker`)).json();
  assert.equal(memberAt(prog, "result", "module"), "case-checker");
  assert.equal(memberAt(prog, "result", "result", "sha256"), caseCheckerProgram().sha256);
  /* negative control: an unknown version is answered with the versions held */
  const none = await (await x.fetch(`/publicread?name=casefilespec&version=zz`)).json();
  assert.equal(memberAt(none, "result", "result", "held"), false);
});

test("R15: case-import is built after publication, docket and strength and before case-authoring, creates its tables and declares them to purge under its own name", async () => {
  const x = await store();
  const names = tableNames(x);
  for (const t of CI) assert.ok(names.includes(t), `table ${t}`);
  const rc = recordOf(x.ctx);
  for (const t of CI) assert.equal(memberAt(rc.declarePurge("zz-probe", [t]), "declaredBy"), "case-import", t);
  const order = declarers(x);
  const at = (/** @type {string} */ m) => { const i = order.indexOf(m); assert.notEqual(i, -1, `${m} declared: ${order.join()}`); return i; };
  assert.ok(at("publication") < at("case-import") && at("docket") < at("case-import"), "after layer 8's earlier modules");
  assert.ok(at("strength") < at("case-import"), "after strength, which it reads");
  /* T47 (N908): case-authoring holds no table since the split; case-inputs, which its factory creates at its creation
     (R36), declares the tables case-authoring did, so its declaration marks case-authoring's construction */
  assert.equal(order.includes("case-authoring"), false, "case-authoring declares no table");
  assert.ok(at("case-import") < at("case-inputs"), "before case-authoring (its case-inputs)");
  assert.ok(at("case-import") < at("filing-templates"), "before layer 9");
  /* negative control: a table no module declared is free to a probe */
  assert.equal(rc.declarePurge("zz-probe", ["zz_none"]).ok, true);
});

test("R15, R3: a store written before case-import opens with its tables, and a second construction changes nothing", async () => {
  const db = new DatabaseSync(":memory:");
  const first = await store({ db });
  for (const t of CI) db.exec(`DROP TABLE IF EXISTS ${t}`);
  assert.equal(CI.some((t) => tableNames(first).includes(t)), false);
  const old = await store({ db });
  for (const t of CI) assert.ok(tableNames(old).includes(t), `table ${t}`);
  const shape = (/** @type {FixtureStore} */ x) => [...x.ctx.storage.sql.exec(`SELECT type, name, sql FROM sqlite_master WHERE name LIKE 'case_import%' ORDER BY name`)].map((r) => ({ ...r }));
  const was = shape(old);
  assert.ok(was.length >= CI.length);
  const again = await store({ db });
  assert.deepEqual(shape(again), was);
});

test("R15: case-import is built with the deps it reads (strength, reevaluation, accepted-work's instance) and the plane's environment, and started", async () => {
  const x = await store({ env: { BIO_NOW_MS: "1790000000000" } });
  const ci = caseImportOf(x.ctx);
  assert.equal(ci.strength, strengthOf(x.ctx));
  assert.equal(ci.reevaluation, reevaluationOf(x.ctx));
  assert.equal(ci.acceptedWork, acceptedWorkOf(x.ctx));
  assert.equal(ci.env, x.env, "case-import holds the object's environment");
  assert.deepEqual(ci.registration, { ok: true, module: "case-import" });
});

/* Instants and minted ids differ between two objects; everything else must not. */
/** @param {string} text @returns {string} */
const mask = (text) => text.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<instant>").replace(/"(ms|feeds_ms)":[\d.]+/g, '"$1":"<n>"');

test("R15, R6: every op of case-import's map is in the route map and answers through control-plane's door what its own map answers called directly", async () => {
  const u = new URL("http://do/");
  const ops = Object.keys(caseImportOps(standIn(null), u, null));
  assert.ok(ops.length > 0 && ops.every((op) => Object.hasOwn(OPS, op)), "case-import's map holds only ops op-declarations declares");
  const x = await store(), twin = await store();
  const map = Object.keys(x.s.routes(u, null));
  for (const op of ops) assert.ok(map.includes(op), `the route map lacks ${op}`);
  /* at its place: directly after ratification's ops, in its own map's order */
  const rat = Object.keys(ratificationOps(ratificationOf(x.ctx), u, null));
  assert.deepEqual(map.slice(map.indexOf(must(rat[rat.length - 1], "ratification's last op")) + 1).slice(0, ops.length), ops);
  for (const op of ops) {
    const path = `${op}?viewer=member:nobody&by=member:nobody&import=${"0".repeat(64)}&edition=1&flag=F-none`;
    const res = await x.fetch(`/${path}`, { method: "POST", body: "{}" });
    /* the op's arm, named by the op the test drives (a computed member of the owner's answer) */
    const arms = caseImportOps(caseImportOf(twin.ctx), new URL(`http://do/${path}`), {});
    /** @type {unknown} */
    const direct = await Reflect.get(arms, op).call(arms);
    assert.equal(res.status, 200, op);
    assert.deepEqual(JSON.parse(mask(await res.text())), JSON.parse(mask(JSON.stringify({ ok: true, result: direct }))), op);
  }
  /* negative control: a machine's import is case-import's own refusal, inside the door's envelope */
  const machine = await (await x.fetch("/caseimport?viewer=class:admin&by=token:admin", { method: "POST", body: "{}" })).json();
  assert.deepEqual([memberAt(machine, "ok"), memberAt(machine, "result", "ok"), memberAt(machine, "result", "reason")], [true, false, "MACHINE_CANNOT_IMPORT"]);
});
