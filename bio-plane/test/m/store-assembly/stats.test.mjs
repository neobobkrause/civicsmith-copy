/* store-assembly's copy of plane's test of this name (K624: by copy). store-assembly R100 (K842, K861, K923): the stats figures (op=stats and purge's proof) and the leg grades, each owner's export
   registered by plane under its owner's name, and the plane's own stats sight (`src/store-assembly/stats.mjs`), registered as
   `plane`; each value is pinned as `legacy-store` answered it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { store } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { runProductionsOf } from "../../../src/run-productions/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
import { inquiryOf, legCapped, inquiryLegGrades, Inquiry } from "../../../src/inquiry/index.mjs";
import { RecordCore } from "../../../src/record-core/index.mjs";
import { Membership } from "../../../src/membership/index.mjs";
import { ProjectRoster } from "../../../src/project-roster/index.mjs";
import { RunProductions } from "../../../src/run-productions/index.mjs";
import { BasisVersions } from "../../../src/basis-versions/index.mjs";
import { ObservationLog } from "../../../src/observation-log/index.mjs";
/** @import { FixtureStore } from "./fixture.mjs" */

/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** An answer the test reads member by member. @typedef {{readonly [field: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** An answer, asserted an object, read member by member. @param {unknown} v @returns {Fields} */
const fields = (v) => { assert.ok(isFields(v), "the answer is an object"); return v; };
/** A figure, asserted a number. @param {unknown} v @returns {number} */
const num = (v) => { assert.ok(typeof v === "number", "the figure is a number"); return v; };
/** The module a refused registration names as holding the key; an answer that is no refusal names none. @param {object} a */
const heldByOf = (a) => ("heldBy" in a ? a.heldBy : undefined);
/** A refused registration's code; an answer that is no refusal has none. @param {object} a */
const codeOf = (a) => ("code" in a ? a.code : undefined);
/** The module a refused registration names as declaring the slot; an answer that is no refusal names none. @param {object} a */
const declaredByOf = (a) => ("declaredBy" in a ? a.declaredBy : undefined);

/* The figures op=stats answers on the wire, the set `legacy-store` answered (pinned); their order is free (K861 (5)). */
const WIRE = ["bundles", "files", "history", "refs", "projectParticipants", "projectOwnerVotes",
              "proposedReadings", "inquiryMigrationReplays", "observationsNonLead", "basisVersions", "basisVersionLegs",
              "suggestRefusals"];

const projMd = (/** @type {string} */ title) => ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
  "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  `objective: "Find out what happened."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");

/* A store with its group recorded, members alice and bob, and one project of alice's (hidden: the default). */
async function world() {
  const x = await store();
  instanceSetupOf(x.ctx).instanceGroupSeed({ slug: "oak-watch", author: "admin" });
  for (const m of ["alice", "bob"])
    x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                            VALUES (?, ?, ?, 'member', 'active', '["contribute"]', 't', 't')`, m, `Cover ${m}`, `h_${m}`);
  const created = promotionOf(x.ctx).promote({ base: null, snapKey: "k1", author: "member:alice", ownerMemberId: "alice",
    files: [{ path: "bundle.md", text: projMd("Budget watch") }], meta: { object_type: "project" } });
  assert.equal(created.ok, true, JSON.stringify(created));
  return { ...x, created, P: created.bundleId };
}
/** The first row a query answers, which the test reads on. @param {FixtureStore} x @param {string} q @param {...unknown} a */
const one = (x, q, ...a) => must([...x.ctx.storage.sql.exec(q, ...a)][0], q);

test("R100: op=stats answers every figure of the wire's set, through the caller's sight, each as its table counts it", async () => {
  const x = await world();
  const whole = fields(await x.call("/stats", null));   /* no viewer sent: a direct internal call, counted whole */
  for (const k of WIRE) assert.equal(Object.hasOwn(whole, k), true, `op=stats carries ${k}`);
  assert.equal(whole.bundles, one(x, `SELECT count(*) c FROM bundles`).c);
  assert.equal(whole.bundles, 1);
  assert.equal(whole.files, one(x, `SELECT count(*) c FROM files`).c);
  assert.equal(whole.history, one(x, `SELECT count(*) c FROM history`).c);
  assert.equal(whole.refs, one(x, `SELECT count(*) c FROM refs`).c);
  assert.equal(whole.projectParticipants, one(x, `SELECT count(*) c FROM project_participants`).c);
  assert.ok(num(whole.projectParticipants) >= 1, "the owner participates");
  assert.equal(whole.projectOwnerVotes, 0);
  assert.equal(Object.hasOwn(whole, "textIndexOk"), false, "the default answer carries no index check (A-01)");
  const prod = runProductionsOf(x.ctx).counts(null);
  assert.equal(whole.proposedReadings, prod.proposedReadings);
  assert.equal(whole.suggestRefusals, prod.suggestRefusals);
  assert.equal(whole.inquiryMigrationReplays, 0);
  assert.equal(whole.basisVersions, 0);
  assert.equal(whole.basisVersionLegs, 0);
  /* Through the caller's sight: the owner sees the project's rows, a member outside it sees none, and a stamp no one
     is fails closed. */
  const owner = fields(await x.call("/stats?viewer=member:alice", null));
  for (const k of ["bundles", "files", "history", "projectParticipants"]) assert.equal(owner[k], whole[k], `alice ${k}`);
  for (const v of ["member:bob", ""]) {
    const out = fields(await x.call(`/stats?viewer=${encodeURIComponent(v)}`, null));
    for (const k of ["bundles", "files", "history", "projectParticipants"]) assert.equal(out[k], 0, `${v || "(empty)"} ${k}`);
    assert.equal(out.refs, one(x, `SELECT count(*) c FROM refs WHERE COALESCE(bundle_id, '') <> ? AND COALESCE(target_id, '') <> ?`, x.P, x.P).c, `${v || "(empty)"} refs`);
  }
});

/* A-01 (walk T51 alpha): the FTS5 integrity check re-reads the whole text index; `op=stats` ran it on every call (5.7 s live,
   and the single-threaded object made every other op wait). It runs only when the caller names `deep=1` and the control
   plane's `capacity` stamp is `1` (the administrator class). */
/* A value handed on as it is, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
/** @param {FixtureStore} x */
const checks = (x) => {
  /** @type {string[]} */
  const seen = [];
  const sql = x.ctx.storage.sql, exec = sql.exec.bind(sql);
  /* the store's one handle, which every module already holds, is deliberately given a recording `exec` that hands each
     statement on: one function cannot be stated as every module's own `exec` at once (each states its rows' iterable its
     own way), so it is laid on unstated */
  sql.exec = unstated((/** @type {string} */ q, /** @type {unknown[]} */ ...a) => { if (/integrity-check/.test(String(q))) seen.push(q); return exec(q, ...a); });
  return seen;
};

test("R100 (A-01): the default `op=stats` answer runs no text-index integrity check and carries no `textIndexOk`; `deep=1` from the administrator class runs it once and carries it", async () => {
  const x = await world();
  const seen = checks(x);
  for (const path of ["/stats", "/stats?capacity=1", "/stats?viewer=member:alice", "/stats?viewer=member:alice&capacity=1"]) {
    const out = fields(await x.call(path, null));
    assert.equal(Object.hasOwn(out, "textIndexOk"), false, `${path} carries no textIndexOk`);
  }
  assert.equal(seen.length, 0, "no default read issued an integrity check");
  const deep = fields(await x.call("/stats?capacity=1&deep=1", null));
  assert.equal(deep.textIndexOk, true);
  assert.equal(seen.length, 1, "the named flag ran the check once");
  const later = fields(await x.call("/stats?capacity=1", null));
  assert.equal(Object.hasOwn(later, "textIndexOk"), false, "the flag does not stay on");
  assert.equal(seen.length, 1);
  const member = fields(await x.call("/stats?deep=1&viewer=member:alice", null));
  assert.equal(Object.hasOwn(member, "textIndexOk"), false, "a caller without the capacity stamp cannot ask for the walk");
  assert.equal(seen.length, 1);
});

test("R100 (A-01): purge's private proof keeps the index check (a deliberate read)", async () => {
  const x = await world();
  const seen = checks(x);
  assert.equal(recordOf(x.ctx).proofCounts().textIndexOk, true);
  assert.equal(seen.length, 1);
});

test("R100: the log counts: the wire's `observationsNonLead` leaves out lead rows, purge's proof counts the whole log and the leads, and neither carries the other's key", async () => {
  const x = await world();
  const base = fields(await x.call("/stats", null));
  const cols = [...x.ctx.storage.sql.exec(`PRAGMA table_info(observation_log)`)]
    .filter((c) => c.notnull && c.dflt_value === null && !c.pk);
  const put = (/** @type {string} */ kind) => x.ctx.storage.sql.exec(
    `INSERT INTO observation_log (${cols.map((c) => c.name).join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    ...cols.map((c) => (c.name === "authority_kind" ? kind : /INT|REAL/i.test(String(c.type)) ? 0 : `v-${kind}-${c.name}`)));
  put("lead");
  put("extract");
  const wire = fields(await x.call("/stats", null));
  assert.equal(wire.observationsNonLead, num(base.observationsNonLead) + 1, "the lead row is not on the wire");
  assert.equal(wire.observationsNonLead, one(x, `SELECT count(*) c FROM observation_log WHERE authority_kind <> 'lead'`).c);
  for (const k of ["observations", "leads"]) assert.equal(Object.hasOwn(wire, k), false, `the wire carries no ${k}`);
  const proof = recordOf(x.ctx).proofCounts();
  assert.equal(proof.observations, one(x, `SELECT count(*) c FROM observation_log`).c);
  assert.equal(proof.leads, one(x, `SELECT count(*) c FROM leads`).c);
  assert.equal(Object.hasOwn(proof, "observationsNonLead"), false);
});

/* Each owner's exported figures, registered under the owner's name (record-core R63). */
/** @type {Array<[string, readonly string[]]>} */
const OWNED = [["record-core", RecordCore.COUNT_KEYS], ["membership", Membership.COUNT_KEYS],
               ["project-roster", ProjectRoster.COUNT_KEYS],   /* N783 (K2270): `projectOwnerVotes` */
               ["run-productions", RunProductions.COUNT_KEYS], ["inquiry", Inquiry.COUNT_KEYS],
               ["observation-log", ObservationLog.COUNT_KEYS], ["basis-versions", BasisVersions.COUNT_KEYS]];

test("R100: each owner's figures are registered under its own name, the stats sight as `store-assembly`, the leg grades as `inquiry`, the promotion step as `control-plane`; nothing is registered twice", async () => {
  const x = await store();
  const rc = recordOf(x.ctx);
  for (const [owner, keys] of OWNED) {
    assert.deepEqual(heldByOf(rc.registerCounts(owner, ["zz-probe"], () => ({}))), owner, `${owner} has registered its figures`);
    for (const k of keys) {
      const r = rc.registerCounts("zz-probe", [k], () => ({}));
      assert.equal(codeOf(r), "COUNTS_DECLARED", k);
      assert.equal(heldByOf(r), owner, `${k} is ${owner}'s`);
    }
  }
  /* The plane's own figures are its sight's, registered by no module; record-core no longer reports refs (K877). */
  for (const k of ["refs", "textIndexOk", "observationsNonLead"]) assert.equal(Object.hasOwn(rc.counts(null), k), false, k);
  assert.deepEqual(OWNED.flatMap(([, keys]) => keys).sort(),
    ["basisVersionLegs", "basisVersions", "bundles", "files", "history", "inquiryMigrationReplays", "leads", "observations",
     "projectOwnerVotes", "projectParticipants", "proposedReadings", "suggestRefusals"]);
  assert.equal(heldByOf(rc.registerStatsSource("x", () => ({}))), "store-assembly");
  assert.equal(declaredByOf(retrievalOf(x.ctx).registerLegGrades("x", () => [])), "inquiry");
  assert.equal(promotionOf(x.ctx).registerStep("store-door", {}).ok, false, "store-door's step is held under its name (K2037)");
  assert.equal(promotionOf(x.ctx).registerStep("plane-held", {}).ok, true, "no step is held as `plane-held`");
});

test("R100: the leg grades registered as `inquiry` cap each leg's capture letter by its target's earned capture ceiling, as inquiry's export answers them (inquiry R13, R14)", async () => {
  const x = await world();
  const legs = [{ grade: "A", target_id: x.P }, { grade: "C", target_id: "INFO-none" }, { grade: "B", target_id: x.P }];
  const cap = inquiryOf(x.ctx).earned(null, [x.P, "INFO-none"])?.earned?.capture || {};
  assert.deepEqual(inquiryLegGrades(x.ctx)(legs), legs.map((l) => legCapped(l.grade, cap[l.target_id], l.target_id)));
  assert.equal(inquiryLegGrades(x.ctx)([]).length, 0);
});
