/* instance-setup's published fixtures (`fixtures.mjs`), each called here and compared with the answer the real module gives
   (the fixture rule, K4990), and the contract values other modules hold for what this module answers (FIX-L, K5044 (5)): each is
   stated as data and run against the real code, so a user's hand-built value must equal it. */
import test from "node:test";
import assert from "node:assert/strict";
import { boot } from "./fixture.mjs";
import { assistantState, instanceGroupAnswer, groupIdentityAnswer, selftestAnswer, fleetReports, bootstrapFacts } from "./fixtures.mjs";
import { NO_GROUP_RECORDED, BOOTSTRAP_FACT_KEYS } from "../../../src/setup.mjs";

test("fixture bootstrapFacts (R95): the real seven facts of an instance set up by real acts, the team named and the counts as the caller states", async () => {
  const f = await bootstrapFacts();
  assert.deepEqual(Object.keys(f).sort(), [...BOOTSTRAP_FACT_KEYS].sort());
  assert.ok("team_name" in f);   /* one of the seven keys just asserted */
  assert.equal(f.team_name, "River Town");
  assert.ok(typeof f.installed_at === "string" && typeof f.last_used_at === "string");   /* each is read as an instant below */
  assert.equal(Date.parse(f.installed_at), Date.parse("2026-10-10T08:00:00Z"), "installed when the running release was first seen");
  assert.equal(Date.parse(f.last_used_at), Date.parse("2026-10-14T17:45:00Z"), "the newest of the three held sessions");
  assert.deepEqual([f.count_projects, f.count_documents, f.count_published, f.count_members], [2, 5, 1, 3]);
});

test("fixture bootstrapFacts (R95): the team name and each count are the ones the caller states, and a count of none is 0, never null", async () => {
  const f = await bootstrapFacts({ team: "Oak Hill", members: 5, projects: 1, documents: 0, published: 0 });
  assert.ok("team_name" in f);   /* the team's name is read below */
  assert.equal(f.team_name, "Oak Hill");
  assert.deepEqual([f.count_projects, f.count_documents, f.count_published, f.count_members], [1, 0, 0, 5]);
});

test("fixture assistantState: the real answer while the group keeps nothing away and while it keeps its material away", async () => {
  const { notKept, kept } = await assistantState();
  assert.deepEqual(notKept, { ok: true, on: true, set_by: null, set_at: null, reason: null });
  assert.deepEqual([kept.ok, kept.on, kept.reason], [true, false, "We hold tenants' medical letters; none of it may leave our own Civicsmith."]);
  assert.ok(typeof kept.set_by === "string" && kept.set_by && typeof kept.set_at === "string" && kept.set_at);
  assert.deepEqual(Object.keys(kept).sort(), ["ok", "on", "reason", "set_at", "set_by"]);
});

test("fixture instanceGroupAnswer: {ok, group} for a recorded group, {ok, group: null, detail} for none", async () => {
  const { recorded, none } = await instanceGroupAnswer();
  assert.deepEqual(recorded, { ok: true, group: "river-town" });
  assert.deepEqual(none, { ok: true, group: null, detail: NO_GROUP_RECORDED });
});

test("fixture groupIdentityAnswer (R11): the real groupidentity answer of a group that recorded its name and claimed no domain, made again on each call", async () => {
  const a = await groupIdentityAnswer();
  assert.deepEqual([a.ok, a.group, a.display_name, a.display_name_recorded, a.domain, a.domain_claim, a.logo], [true, "river-town", "River Town", "River Town", null, null, false]);
  assert.deepEqual([a.domain_checks, a.domain_checks_truncated], [[], false]);
  assert.equal("detail" in a, false, "a recorded group carries no detail");
  const b = await groupIdentityAnswer();
  assert.deepEqual(b, a, "the same world gives the same answer");
  assert.notEqual(b, a, "a new answer each call, never one kept");
});

test("fixture selftestAnswer: a copy whose store binding is not bound is not healthy, its STORE binding false, answered at 500", async () => {
  const r = await selftestAnswer();
  assert.equal(r.status, 500);
  assert.equal(r.ok, false);
  assert.equal(r.bindings.STORE, false);
  assert.equal(r.bindingsAllPresent, false);
  assert.ok(typeof r.store === "string");   /* matched below */
  assert.match(r.store, /^ERR /);
  assert.equal(JSON.stringify(r).includes("a-live-admin-token-0123456789"), false, "never returns a secret");
});

test("fixture fleetReports: the real bootstrap body of each lag case installer reads", async () => {
  const r = await fleetReports();
  /** @type {("serving" | "silent" | "misnamed" | "unbound" | "storeVersionAbsent")[]} */
  const asked = ["serving", "silent", "misnamed", "unbound", "storeVersionAbsent"];
  for (const k of asked) assert.equal(r[k].status, 200, k);
  /* each answer asked with `members=1` carries each member's build, read below */
  assert.ok(r.serving.memberVersions && r.silent.memberVersions && r.misnamed.memberVersions && r.unbound.memberVersions);
  assert.ok(r.silent.memberVersions["pdf-worker"] && r.silent.memberVersions["ocr-worker"]);
  assert.deepEqual(Object.values(r.serving.memberVersions).map((v) => v.state), ["SERVING", "SERVING", "SERVING", "SERVING", "SERVING", "SERVING"]);
  assert.equal(r.serving.storeVersion, "store-7");
  assert.deepEqual([r.silent.memberVersions["pdf-worker"].state, r.silent.memberVersions["ocr-worker"].state], ["SILENT", "SILENT"]);
  assert.deepEqual(r.misnamed.memberVersions["pdf-worker"], { binding: "PDF_WORKER", state: "MISNAMED", name: "ocr-worker", version: "o-1" });
  assert.deepEqual(r.unbound.memberVersions["ocr-worker"], { binding: "OCR_WORKER", state: "UNBOUND" });
  assert.equal("storeVersion" in r.storeVersionAbsent, false);
  assert.equal("memberVersions" in r.withoutMembers, false);
  assert.equal(r.withoutMembers.storeVersion, "store-7");
});

/* The public group identity of a store that recorded no group: public-read holds the registered `identity()` it is handed and answers it as given
   (its R34), so the value is this module's. `logo` is part of the real answer. */
test("contract group-identity-public: the answer of groupIdentityPublic() with no group recorded", async () => {
  const w = await boot({ env: {} });
  assert.deepEqual(w.m.groupIdentityPublic(), { ok: true, group: null, display_name: null, domain: null, domain_verified_at: null, logo: false,
                                                detail: NO_GROUP_RECORDED });
});
