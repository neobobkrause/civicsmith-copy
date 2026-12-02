/* The ops map (`projectRosterOps`): each of the fourteen ops answers what its service answers, every parameter and stamp
   read from the query (the control plane's `by` and `viewer` among them), never from a body; and this module's rows. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { projectRosterOps, PROJECT_ROSTER_CHECKS, PROJECT_JOIN_REQUEST_CHECKS } from "../../../src/project-roster/index.mjs";
import { ROOT_ADMIN } from "../../../src/member-roster/index.mjs";
/** @import { RosterOps } from "../../../src/project-roster/index.mjs" */

/** @param {Record<string, string>} o */
const q = (o) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
/**
 * A read of an absent value: a TypeError, as a member read of null or undefined throws (`(x) ?? absent()`).
 * @returns {never}
 */
const absent = () => { throw new TypeError("Cannot read properties of null or undefined"); };

test("R1 R3 R4 R5 R8 R9 R10 R11 R12 R14 R21 R24 R26 R30 each op answers its service, its parameters and stamps from the query; a body names nothing", async () => {
  const w = await world().group("ann", "bob", "cal");
  w.owned("PROJ-P", "ann", ["bob"]);
  w.m.projectVisibilitySet({ projectId: "PROJ-P", setting: "discoverable", by: "ann", viewer: V("ann") });
  /**
   * @param {keyof RosterOps} name
   * @param {Record<string, string>} params
   * @param {unknown} [body]
   */
  const op = (name, params, body = null) =>
    (used.add(name), projectRosterOps(w.r, new URL(`http://x/?${q(params)}`), body, {})[name]());
  /* the module's ops are the ones its map holds, and each is asked below (K3268; op-declarations declares R35's, T51-107) */
  const names = Object.keys(projectRosterOps(w.r, new URL("http://x/"), null, {})).sort();
  assert.equal(names.length, 18);
  const used = new Set(/** @type {string[]} */ ([]));
  /* reads */
  assert.deepEqual(op("projectparticipants", { projectId: "PROJ-P", by: "bob" }),
    w.r.projectParticipants({ projectId: "PROJ-P", by: "bob" }));
  assert.deepEqual(op("projectvisibility", { projectId: "PROJ-P", viewer: V("bob") }),
    w.r.projectVisibility({ projectId: "PROJ-P", viewer: V("bob") }));
  const dir = ((op("projectdirectory", { viewer: V("cal"), limit: "1" })) ?? absent());
  assert.deepEqual(["limit" in dir ? dir.limit : undefined, (("projects" in dir ? dir.projects : undefined) ?? absent()).map((p) => p.id)], [1, ["PROJ-P"]]);
  /* R30: a read, the stamped viewer from the query; a body's viewer names nothing, so it is the absent answer */
  assert.deepEqual(op("projectownervotes", { projectId: "PROJ-P", viewer: V("bob") }),
    w.r.projectOwnerVotes({ projectId: "PROJ-P", viewer: V("bob") }));
  assert.deepEqual(op("projectownervotes", { projectId: "PROJ-P" }, { viewer: V("bob") }), noSuchProject("PROJ-P"));
  /* R26: the stamped viewer and `limit` from the query; no viewer sent is the empty list */
  assert.deepEqual(op("projectlist", { viewer: V("bob"), limit: "5" }), w.r.projectList({ viewer: V("bob"), limit: 5 }));
  const list = ((op("projectlist", { viewer: V("bob") })) ?? absent());
  assert.deepEqual((("projects" in list ? list.projects : undefined) ?? absent()).map((p) => [p.id, "stage" in p ? p.stage : undefined]), [["PROJ-P", "forming"]]);
  assert.deepEqual(op("projectlist", {}, { viewer: V("bob") }),
    { ok: true, projects: [], count: 0, limit: 200, truncated: false, next: null }, "a body's viewer names nothing");
  /* R35: the stamped viewer, `limit` and `after` from the query; a body's viewer names nothing */
  assert.deepEqual(op("projectinvitations", { viewer: V("cal"), limit: "5" }), w.r.projectInvitations({ viewer: V("cal"), limit: 5 }));
  const invitations = ((op("projectinvitations", {}, { viewer: V("cal") })) ?? absent());
  assert.equal("count" in invitations ? invitations.count : undefined, 0, "a body's viewer names nothing");
  /* the request's life through the ops */
  const asked = ((op("projectrequest", { projectId: "PROJ-P", comment: "hello", by: "cal", viewer: V("cal") })) ?? absent());
  assert.deepEqual([asked.ok, "comment" in asked ? asked.comment : undefined], [true, "hello"]);
  const own = ((op("projectrequests", { by: "cal", viewer: V("cal"), limit: "5" })) ?? absent());
  assert.equal((("requests" in own ? own.requests : undefined) ?? absent()).length, 1);
  const queue = ((op("projectrequests", { projectId: "PROJ-P", by: "ann", viewer: V("ann") })) ?? absent());
  const first = (((("requests" in queue ? queue.requests : undefined) ?? absent())[0]) ?? absent());
  assert.equal("handle" in first ? first.handle : undefined, "cal");
  const withdrawn = ((op("projectrequestwithdraw", { projectId: "PROJ-P", by: "cal", viewer: V("cal") })) ?? absent());
  assert.equal("state" in withdrawn ? withdrawn.state : undefined, "withdrawn");
  op("projectrequest", { projectId: "PROJ-P", by: "cal", viewer: V("cal") });
  const granted = ((op("projectrequestanswer", { projectId: "PROJ-P", handle: "cal", answer: "grant", comment: "welcome",
    by: "ann", viewer: V("ann") })) ?? absent());
  assert.deepEqual(["state" in granted ? granted.state : undefined, "comment" in granted ? granted.comment : undefined,
    "participation" in granted ? granted.participation : undefined], ["granted", "welcome", "invited"]);
  /* ownership through the ops */
  assert.equal(((op("projectowneradd", { projectId: "PROJ-P", handle: "bob", by: "ann", viewer: V("ann") })) ?? absent()).ok, true);
  const short = ((op("projectownerremove", { projectId: "PROJ-P", handle: "bob", by: "ann", reason: "done", viewer: V("ann") })) ?? absent());
  assert.deepEqual(["reason" in short ? short.reason : undefined, "deciders" in short ? short.deciders : undefined], ["VOTES_SHORT", ["ann"]]);
  const active = ((op("projectownerrescue", { projectId: "PROJ-P", handle: "cal", by: "second", reason: "r", viewer: V("second") })) ?? absent());
  assert.equal("reason" in active ? active.reason : undefined,
    "OWNERS_ARE_ACTIVE");
  /* T45: the scope and the approval setting through the ops; `needs` is read as JSON, anything else refused */
  w.project("PROJ-S");
  w.m.projectClaimOwner({ projectId: "PROJ-S", memberId: "ann" });
  const sc = ((op("projectscopeset", { projectId: "PROJ-S", scope: "counsel_matter", reason: "counsel", by: "ann", viewer: V("ann") })) ?? absent());
  assert.deepEqual([sc.ok, "scope" in sc ? sc.scope : undefined, "by" in sc ? sc.by : undefined], [true, "counsel_matter", "ann"]);
  assert.equal(w.r.projectScope("PROJ-S").scope, "counsel_matter");
  const ap = ((op("projectapprovalset", { projectId: "PROJ-S", needs: JSON.stringify([{ tier: 2 }, { public: true }]),
    reason: "care", by: "ann", viewer: V("ann") })) ?? absent());
  assert.deepEqual([ap.ok, "needs" in ap ? ap.needs : undefined], [true, [{ tier: 2 }, { public: true }]]);
  const invalid = ((op("projectapprovalset", { projectId: "PROJ-S", needs: "not json", reason: "r", by: "ann", viewer: V("ann") })) ?? absent());
  assert.equal("reason" in invalid ? invalid.reason : undefined,
    "APPROVAL_RULE_INVALID");
  const outsider = ((op("projectscopeset", { projectId: "PROJ-S", scope: "none", reason: "r", by: "cal", viewer: V("cal") })) ?? absent());
  assert.equal("reason" in outsider ? outsider.reason : undefined,
    "NO_SUCH_PROJECT", "an outsider of hidden S: as an id naming nothing");
  /* a body's own `by`, `viewer` or parameters never reach a service */
  const forged = { by: "ann", viewer: V("ann"), projectId: "PROJ-P", handle: "cal" };
  const notOwner = ((op("projectowneradd", { projectId: "PROJ-P", handle: "bob", by: "cal", viewer: V("cal") }, forged)) ?? absent());
  assert.equal("reason" in notOwner ? notOwner.reason : undefined,
    "NOT_THE_OWNER");
  const noMember = ((op("projectrequests", {}, forged)) ?? absent());
  assert.equal("reason" in noMember ? noMember.reason : undefined, "PROJECT_REQUEST_NEEDS_A_MEMBER");
  /* R31–R33: the stake and whether the owners are gone, through the ops */
  const staked = ((op("projectstakeset", { projectId: "PROJ-P", stake: "a stake", by: "ann", viewer: V("ann") })) ?? absent());
  assert.deepEqual("stake" in staked ? staked.stake : undefined, "a stake");
  assert.deepEqual(op("projectstake", { projectId: "PROJ-P", viewer: V("ann") }), w.r.projectStakeHistory({ projectId: "PROJ-P", viewer: V("ann") }));
  assert.deepEqual(op("projectownersgone", { projectId: "PROJ-P", viewer: V("second") }), w.r.projectOwnersGone({ projectId: "PROJ-P", viewer: V("second") }));
  assert.deepEqual([...used].sort(), names, "every op of the map was asked");
});

test("R20 rows: each code this module mints carries its row, frozen, numbered, its `where` naming this module's region; the translations name the group's Civicsmith only so", () => {
  const FORBIDDEN = /\b(cop(y|ies)|instances?|planes?|servers?)\b/i;
  const want = {
    TARGET_NOT_JOINED: "C-56.5", LAST_OWNER: "C-33.28", PROJECT_DIRECTORY_NEEDS_A_MEMBER: "C-70.4",
    PROJECT_REQUEST_NEEDS_A_MEMBER: "C-95.1", PROJECT_REQUEST_NOT_OUTSIDE: "C-95.2", PROJECT_REQUEST_ALREADY_OPEN: "C-95.3",
    PROJECT_REQUEST_NONE_OPEN: "C-95.4", PROJECT_REQUEST_ANSWER_NOT_THE_OWNER: "C-95.5", PROJECT_REQUEST_UNKNOWN_ANSWER: "C-95.6",
    PROJECT_REQUEST_REQUESTER_INACTIVE: "C-95.7", PROJECT_REQUEST_REQUESTER_ALREADY_A_PARTICIPANT: "C-95.8",
    PROJECT_REQUESTS_NOT_VISIBLE: "C-95.9",
  };
  const rows = { ...PROJECT_ROSTER_CHECKS, ...PROJECT_JOIN_REQUEST_CHECKS };
  assert.deepEqual(Object.fromEntries(Object.entries(rows).map(([k, r]) => [k, r.check])), want);
  assert.ok(Object.isFrozen(PROJECT_ROSTER_CHECKS) && Object.isFrozen(PROJECT_JOIN_REQUEST_CHECKS));
  for (const [code, row] of Object.entries(rows)) {
    assert.ok(Object.isFrozen(row), code);
    assert.match(row.where, /^src\/project-roster\/index\.mjs [#\w]+ > is-[a-z-]+$/, code);
    assert.ok(typeof row.translation === "string" && row.translation.length > 40, code);
    assert.doesNotMatch(row.translation, FORBIDDEN, code);
  }
});

test("R20 every refusal and answer a battery of this module's acts gives (translation, detail, message, remedy) names the group's Civicsmith only as \"your group's Civicsmith\", never a copy, an instance, a plane or a server", async () => {
  const FORBIDDEN = /\b(cop(y|ies)|instances?|planes?|servers?)\b/i;
  const w = await world().group("ann", "bob", "cal", "dee");
  w.owned("PROJ-P", "ann", ["bob"], ["dee"]);
  w.project("PROJ-D", "Discoverable D");
  w.m.projectClaimOwner({ projectId: "PROJ-D", memberId: "ann" });
  w.m.projectVisibilitySet({ projectId: "PROJ-D", setting: "discoverable", by: "ann", viewer: V("ann") });
  w.project("PROJ-M");
  w.bundle("INFO-1");
  const r = w.r;
  const answers = [
    r.projectParticipants({ projectId: "PROJ-P", by: "cal" }),
    r.projectParticipants({ projectId: "PROJ-P", by: "ann" }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: "cal", viewer: V("cal") }),
    r.projectOwnerAdd({ projectId: "PROJ-D", handle: "bob", by: "cal", viewer: V("cal") }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: "bob", viewer: V("bob") }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "zed", by: "ann", viewer: V("ann") }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "dee", by: "ann", viewer: V("ann") }),
    r.projectOwnerAdd({ projectId: "INFO-1", handle: "bob", by: "ann", viewer: V("ann") }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: "ann", viewer: V("ann") }),
    r.projectOwnerAdd({ projectId: "PROJ-P", handle: "bob", by: "ann", viewer: V("ann") }),
    r.projectOwnerRemove({ projectId: "PROJ-P", handle: "bob", by: "ann", reason: " ", viewer: V("ann") }),
    r.projectOwnerRemove({ projectId: "PROJ-P", handle: "dee", by: "ann", reason: "r", viewer: V("ann") }),
    r.projectOwnerRemove({ projectId: "PROJ-P", handle: "bob", by: "ann", reason: "r", viewer: V("ann") }),
    r.projectOwnerRemove({ projectId: "PROJ-P", handle: "bob", by: "ann", reason: "r", viewer: V("ann") }),
    r.projectOwnerRescue({ projectId: "PROJ-P", handle: "cal", by: "cal", reason: "r", viewer: ROOT_ADMIN }),
    r.projectOwnerRescue({ projectId: "PROJ-M", handle: "cal", by: "second", reason: "r", viewer: V("second") }),
    r.projectOwnerRescue({ projectId: "PROJ-P", handle: "cal", by: "second", reason: "r", viewer: V("second") }),
    r.projectVisibility({ projectId: "PROJ-P", viewer: V("ann") }),
    r.projectVisibility({ projectId: "PROJ-M", viewer: ROOT_ADMIN }),
    r.projectDirectory({ viewer: "class:probe" }),
    r.projectDirectory({ viewer: V("cal") }),
    r.projectRequest({ projectId: "PROJ-D", by: "class:ai", viewer: "class:ai" }),
    r.projectRequest({ projectId: "PROJ-P", by: "bob", viewer: V("bob") }),
    r.projectRequest({ projectId: "PROJ-D", by: "cal", viewer: V("cal") }),
    r.projectRequest({ projectId: "PROJ-D", by: "cal", viewer: V("cal") }),
    r.projectRequestWithdraw({ projectId: "PROJ-P", by: "bob", viewer: V("bob") }),
    r.projectRequestAnswer({ projectId: "PROJ-D", handle: "cal", answer: "grant", by: ROOT_ADMIN, viewer: ROOT_ADMIN }),
    r.projectRequestAnswer({ projectId: "PROJ-D", handle: "cal", answer: "maybe", by: "ann", viewer: V("ann") }),
    r.projectRequestAnswer({ projectId: "PROJ-D", handle: "bob", answer: "grant", by: "ann", viewer: V("ann") }),
    r.projectRequests({ projectId: "PROJ-P", by: "bob", viewer: V("bob") }),
    r.projectRequests({ by: "class:ai", viewer: "class:ai" }),
    r.projectRequestAnswer({ projectId: "PROJ-D", handle: "cal", answer: "grant", comment: "ok", by: "ann", viewer: V("ann") }),
  ];
  w.r.projectRequest({ projectId: "PROJ-D", by: "dee", viewer: V("dee") });
  w.m.memberSet({ memberId: "dee", status: "revoked", by: ROOT_ADMIN });
  answers.push(r.projectRequestAnswer({ projectId: "PROJ-D", handle: "dee", answer: "grant", by: "ann", viewer: V("ann") }));
  let refusals = 0, texts = 0;
  /** @type {("translation" | "detail" | "message" | "remedy")[]} */
  const TEXTS = ["translation", "detail", "message", "remedy"];
  for (const [i, a] of answers.entries()) {
    assert.ok(a && typeof a === "object", String(i));
    if (a.ok === false) refusals++;
    for (const k of TEXTS) {
      const text = k === "translation" ? ("translation" in a ? a.translation : undefined)
        : k === "detail" ? ("detail" in a ? a.detail : undefined)
        : k === "message" ? ("message" in a ? a.message : undefined)
        : ("remedy" in a ? a.remedy : undefined);
      if (typeof text === "string") { texts++; assert.doesNotMatch(text, FORBIDDEN, `${i} ${("reason" in a ? a.reason : undefined) ?? "ok"} ${k}`); }
    }
  }
  assert.ok(refusals >= 25 && texts >= 38, `the battery reached ${refusals} refusals and ${texts} texts`);
});
