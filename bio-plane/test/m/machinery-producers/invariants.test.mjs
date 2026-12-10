/* conditionItems (R1) at its interface over every kind this module derives, and the invariants over them all: no hidden
   bundle (R6), a CONDITION only where a member's act can change it (R7), no place named (R8), the words members see
   (R9, with DEC-149's re-worded sentences), and the local day (R10). Adapted from queue-producers' `feeditems.test.mjs`
   (its R11–R13, R24), `sweeps.test.mjs` (its R8 over R26, R27) and `localday.test.mjs` (its R36's R27 share), which
   drive the same producers through `feedItems` (K1850; seam read §5). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso, READS } from "./world.mjs";
import { homeOfHomed, sha } from "../provenance/fixtures.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { MachineryProducers } from "../../../src/machinery-producers/index.mjs";
import { MACHINE_AUTHOR_PREFIX } from "../../../src/record-grammar/actors.mjs";
import { ACTIVITY_METHOD_VERSION } from "../../../src/network-notices/index.mjs";

/** @import { World, WorldGiven, ItemsById } from "./world.mjs" */
/** @import { MachineryItem, NoticeItem } from "../../../src/machinery-producers/index.mjs" */
/** @import { WordVars } from "../../../src/setup-words/index.mjs" */
/** @import { GovernorRow } from "../../../src/host-governor/index.mjs" */
/** @import { RequestView, RunAttribution } from "../../../src/capture-requests/index.mjs" */
/** @import { ActionsView } from "../../../src/actions/index.mjs" */
/** @import { MemberNotices, MemberNotice, MemberAttestation, MissRow } from "../../../src/network-notices/index.mjs" */

const DAY = 86400000;
const SWEEP_KINDS = ["sweep-held-backlog", "sweep-yield-anomaly", "sweep-seed-unreachable", "sweep-redirect-out-of-scope", "sweep-silent"];
const KINDS = ["governor-holding-host", "partial-capture-outstanding", "capture-completed-unattended", "render-deferred",
  "archive-fallback-eligible", "monitoring-recheck-due", ...SWEEP_KINDS,
  "notice-attestation-missed", "notice-lapse-near", "notice-project-closed"];

/** What a test's notice sets over `notice`'s own. @typedef {{attestations?: MemberAttestation[], missed_monthlies?: MissRow[],
 *    lapse_date?: string}} NoticeGiven */
/** A notice as network-notices answers it (its R22), with what the test gives over the rest.
 *  @param {string} id @param {string} status @param {NoticeGiven} [extra] @returns {MemberNotice} */
function notice(id, status, extra = {}) {
  /** @type {MemberNotice} */
  const n = { notice: id, status, opened_at: "2026-05-01T10:00:00Z", revisions: [],
    attestations: extra.attestations ?? [{ kind: "posted", as_of: "2026-05-01", digest: "d-posted", published_at: "2026-05-01T10:00:00Z", json: { activity: { level: "Active" } } }],
    level: null, next_monthly: status === "open" ? "2026-10-01" : null, lapse_date: extra.lapse_date ?? null,
    missed_monthlies: extra.missed_monthlies ?? [] };
  return n;
}
/** network-notices' answer for `project` (its R22): `notices` for PRJ-1, none for any other.
 *  @param {string} project @param {MemberNotice[]} notices @returns {MemberNotices} */
const noticesFor = (project, notices) => ({ ok: true, project, sealed_weeks: [], methodVersion: ACTIVITY_METHOD_VERSION,
  notices: project !== "PRJ-1" ? [] : notices });
/** @param {string} sweep @param {string} [at] */
const allFive = (sweep, at = iso(NOW - 3 * DAY)) => [
  { sweep, kind: "sweep-held-backlog", since: at, detail: { backlog: 40, limit: 40 } },
  { sweep, kind: "sweep-yield-anomaly", since: at, detail: { filed: 30, median: 3 } },
  { sweep, kind: "sweep-seed-unreachable", since: at, detail: { seeds: [{ seed: "https://x.example/list", reachability: { state: "fetch_failed" } }] } },
  { sweep, kind: "sweep-redirect-out-of-scope", since: at, detail: { redirects: [{ address: "https://x.example/a", target: "https://y.example/b" }] } },
  { sweep, kind: "sweep-silent", since: null, detail: { runs: 4 } }];
/** host-governor's row for a host it holds in cool-off (its R13): one refusal, at `lastRefusalAt` where the row carries one,
 *  and nothing granted. @param {string} host @param {number | null} lastRefusalAt @returns {GovernorRow} */
const holding = (host, lastRefusalAt) => ({ host, appetite_per_min: null, tokens: 0, refilled_at: 0, last_grant_at: 0,
  cooloff_until: NOW + 5, refusals: 1, last_refusal_at: lastRefusalAt, last_refusal_status: null, granted: 0, refused_total: 1,
  updated_at: null });
/** capture-requests' attribution of the daemon's act at a run's request (its R10), naming no run and no member, so no
 *  requester is told. @type {RunAttribution} */
const UNNAMED = { ok: true, actor: "token:daemon", machine_attributed: true, at_the_request_of: { run: null, inquiry: null },
  principals: { plane: "p", claude: "c" }, statement: "s" };
/** A request as capture-requests' reads answer it (its R24, R26); a test's request gives its own members over these.
 *  @type {RequestView} */
const REQUEST = { request: "", run: null, target: null, address: "", host: "", purpose: "investigate", ua_mode: "civicos",
  state: "captured", code: null, detail: null, capture_sha: null, attempts: 0, requested_at: iso(NOW), updated: iso(NOW),
  expires: iso(NOW), captured_at: null, lead_inquiry: null, run_woken_at: null, render: false, source_reason: null, sweep: null,
  co_archive: null, step: null, render_deferral: null, attribution: UNNAMED };
/** actions R12's place holding `zone`; none where no zone is held. @param {string | null} zone @returns {ActionsView | null} */
function placeIn(zone) {
  if (zone === null) return null;
  return { time_zone: { value: zone, status: "ruled", basis: "TEST" } };
}

/** The item a read answered under `id`, which the test holds it answers. @param {ItemsById} m @param {string} id
 *  @returns {MachineryItem} */
function the(m, id) {
  const it = m[id];
  assert.ok(it, `${id}: answered`);
  return it;
}
/** The notice item (R5) a read answered under `id`. @param {ItemsById} m @param {string} id @returns {NoticeItem} */
function noticeItem(m, id) {
  const it = the(m, id);
  assert.ok(it.kind === "notice-attestation-missed" || it.kind === "notice-lapse-near" || it.kind === "notice-project-closed", id);
  return it;
}

/* A world in which every producer has something to say: every kind R2–R5 derive, for olga, an owner of PRJ-1. */
/** @param {WorldGiven} [extra] @returns {World} */
function busy(extra = {}) {
  const w = world({
    governor: { governorHolding: () => [holding("h.example", NOW - 10)] },
    capture: { liveCaptureSessions: () => [{ session: "S1", locator: "https://x.example/", primarySha: sha("p1"), created: iso(NOW),
      updated: iso(NOW), expires: iso(NOW + 10), ticks: 1, state: { queue: [1] } }] },
    provenance: homeOfHomed({ [sha("p1")]: "INF-1" }),
    captureRequests: {
      completed: () => ({ requests: [{ ...REQUEST, request: "CR-C", run: "r", target: "INQ-S", address: "https://y.example/", host: "y.example",
        purpose: "investigate", ua_mode: "civicos", capture_sha: "cap1", captured_at: iso(NOW) }] }),
      rendersHeld: () => ({ requests: [{ ...REQUEST, request: "CR-R", target: "INQ-S", address: "https://a.example/", host: "a.example",
        state: "requested", code: "RENDER_DEFERRED", requested_at: iso(NOW), expires: iso(NOW + 5) }] }) },
    monitoring: { monitoring: () => READS.seeded.monitoring, archiveEligible: () => READS.seeded.archiveEligible },
    linkSweep: { sweepConditions: () => ({ ok: true, conditions: allFive("GATH-1#agendas") }) },
    networkNotices: { noticesOf: ({ project }) => noticesFor(project, [
      notice("WO-1", "open", { missed_monthlies: [{ month: "2026-08", at: "2026-08-01T00:00:00Z" }], lapse_date: "2026-09-05" }),
      notice("WO-3", "closed", { attestations: [{ kind: "closed", as_of: "2026-08-20", digest: "d-closed", json: {}, published_at: "2026-08-20T00:00:00Z" }] })]) },
    ...extra,
  });
  w.member("olga");
  w.bundle("PRJ-1", "project", { title: "Contracts" }); w.bundle("INQ-S", "inquiry"); w.bundle("INF-1"); w.bundle("INF-U"); w.bundle(READS.seeded.bundles.unscheduled);
  w.bundle("GATH-1", "information", { title: "Council agendas" });
  w.run(`UPDATE bundles SET project='PRJ-1' WHERE bundle_id='GATH-1'`);
  w.join("PRJ-1", "olga", { owner: true });
  w.cite("PRJ-1", "INQ-S"); w.leg("INQ-S", "INF-1"); w.cite("INQ-S", "GATH-1");
  w.run(`INSERT INTO register (capture_sha, bundle_id, path, encoding, registered, bytes) VALUES ('cap1','INF-1','snapshots/x','utf8',?,1)`, iso(NOW));
  w.run(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations) VALUES (?,?,?,?,?,?,1)`,
    READS.seeded.addresses.gone, READS.seeded.addresses.gone, "cap1", "direct", iso(NOW), iso(NOW));
  /** @param {string} key @param {string} author @param {string} created */
  const man = (key, author, created) => w.run(`INSERT INTO manifest (bundle_id, snap_key, kind, base, author, created, files_json)
    VALUES ('INF-U', ?, 'revision', 'b', ?, ?, '[]')`, key, author, created);
  man("k1", "olga", iso(NOW - 100)); man("k2", `${MACHINE_AUTHOR_PREFIX}daemon`, iso(NOW - 50));
  return w;
}

/** A list met on the walk below, its members of no stated kind until each is read. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** An object met on the walk below, its members by name, each of no stated kind until it is read.
 *  @typedef {{readonly [key: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null;

/* Every string a member reads on an item: its summary and detail, the words of its options, and every sentence under it
   (its basis, its age, its excluded homes), never its id, class or kind. */
/** @param {MachineryItem} item @returns {[string, string][]} */
function memberWords(item) {
  /** @type {[string, string][]} */
  const out = [];
  /** @param {unknown} v @param {string} key @param {boolean} [top] the item itself, whose id, class, kind and case are not read */
  const walk = (v, key, top = false) => {
    if (typeof v === "string") { if (!["id", "class", "kind", "source", "reason", "recipients_rule"].includes(key)) out.push([key, v]); return; }
    if (isList(v)) { for (const x of v) walk(x, key); return; }
    if (isMembers(v)) for (const [k, x] of Object.entries(v)) if (!top || !["id", "class", "kind", "case"].includes(k)) walk(x, k);
  };
  walk(item, "", true);
  /* the item's excluded homes, where it carries them */
  const excluded = "excluded" in item.case ? item.case.excluded : undefined;
  for (const a of isList(excluded) ? excluded : []) if (isMembers(a)) walk(a.detail, "detail");
  return out;
}

test("R1: conditionItems answers every item R2–R5 derive, each homed through homesOf and offered optionsOf, none carrying disposition or catalogue_id, and writes nothing", () => {
  const w = busy();
  const before = w.statements.length;
  const r = w.read("olga");
  assert.deepEqual(Object.keys(r), ["items"], "the answer is {items}");
  assert.deepEqual([...new Set(r.items.map((i) => i.kind))].sort(), [...KINDS].sort(), "every kind R2–R5 derive");
  for (const it of r.items) {
    assert.equal(it.class, "CONDITION", it.id);
    assert.ok(it.id.startsWith(`CONDITION::${it.kind}::`), it.id);
    assert.ok(!("disposition" in it) && !("catalogue_id" in it), `${it.id}: the mint's and queue's`);
    assert.equal(it.case.state, "determined", it.id);
    assert.ok(Array.isArray(it.options), it.id);
  }
  const m = byId(r);
  /* homed through the walk passed in: the sweep's project at depth 0 and the walk from its bundle (queue R7) */
  assert.deepEqual(the(m, "CONDITION::sweep-silent::GATH-1#agendas").case.ancestors.map((a) => [a.id, a.depth]), [["INQ-S", 1], ["PRJ-1", 0]]);
  assert.deepEqual(the(m, "CONDITION::capture-completed-unattended::CR-C").case.ancestors.map((a) => [a.id, a.depth]), [["PRJ-1", 1]]);
  assert.ok(w.asked.homes.some((s) => s.length === 1 && s[0] === "GATH-1"), "the walk asked from the sweep's bundle");
  assert.deepEqual(the(m, "CONDITION::notice-attestation-missed::WO-1").options, [{ id: "opt", on: ["PRJ-1"] }], "options are optionsOf's");
  assert.deepEqual(the(m, "CONDITION::render-deferred::CR-R").options, [{ id: "opt", on: ["INQ-S"] }]);
  assert.ok(!w.statements.slice(before).some((q) => /^\s*(INSERT|UPDATE|DELETE|CREATE|DROP|ALTER)\b/i.test(q)), "it writes nothing");
  /* without the walk, nothing is given a home it was not handed, and nothing is offered */
  const bare = w.read("olga", "member:olga", { homes: false, options: false });
  assert.equal(bare.items.length, r.items.length);
  for (const it of bare.items) {
    assert.deepEqual(it.case.ancestors.filter((a) => a.depth > 0), [], it.id);
    assert.ok(it.options.every((o) => o.id !== "opt"), it.id);
  }
  /* the functions are held for one read only: a later read without them is not homed by an earlier read's walk */
  w.read("olga");
  assert.ok(w.read("olga", "member:olga", { homes: false }).items.every((it) => it.case.ancestors.every((a) => a.depth === 0)));
});

test("R6: no answer names a bundle the viewer may not see, and no count reveals one", () => {
  const HID = "PRJ-H", GONE = READS.seeded.addresses.gone;
  const w = world({
    governor: { governorHolding: () => [holding("h.example", null)] },
    capture: { liveCaptureSessions: () => [{ session: "S1", locator: "https://h.example/1", primarySha: sha("c-h"), created: iso(NOW),
      updated: iso(NOW), expires: iso(NOW + 10), ticks: 1, state: {} }] },
    provenance: homeOfHomed({ [sha("c-h")]: HID }),
    captureRequests: { completed: () => ({ requests: [{ ...REQUEST, request: "CR-1", run: "r", target: "INQ-S", address: "https://h.example/1",
      host: "h.example", purpose: "investigate", ua_mode: "civicos", capture_sha: "c-h", captured_at: iso(NOW) }] }) },
    monitoring: { archiveEligible: () => READS.seeded.archiveEligible },
    linkSweep: { sweepConditions: () => ({ ok: true, conditions: allFive(`${HID}#s`) }) },
  });
  w.member("alice"); w.bundle(HID, "project"); w.bundle("INF-V"); w.bundle("INQ-S", "inquiry"); w.bundle("PRJ-A", "project");
  w.join("PRJ-A", "alice", { owner: true }); w.cite("PRJ-A", "INQ-S"); w.cite(HID, "INF-V"); w.cite(HID, "INQ-S");
  for (const [cap, b] of [["c-h", HID], ["c-v", "INF-V"]]) {
    w.run(`INSERT INTO register (capture_sha, bundle_id, path, encoding, registered, bytes) VALUES (?,?,?,'utf8',?,1)`, cap, b, "snapshots/x", iso(NOW));
    w.run(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations) VALUES (?,?,?,?,?,?,1)`,
      "https://h.example/1", "https://h.example/1", cap, "direct", iso(NOW), iso(NOW));
    w.run(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations) VALUES (?,?,?,?,?,?,1)`,
      GONE, GONE, cap, "direct", iso(NOW), iso(NOW));
  }
  /** @param {string} key @param {string} author */
  const man = (key, author) => w.run(`INSERT INTO manifest (bundle_id, snap_key, kind, base, author, created, files_json) VALUES (?,?, 'revision', 'b', ?, ?, '[]')`, HID, key, author, iso(NOW));
  man("k1", "alice"); man("k2", "token:daemon");
  const r = w.read("alice");
  assert.ok(!JSON.stringify(r).includes(HID), "the hidden project is named nowhere");
  const m = byId(r);
  const host = the(m, "CONDITION::governor-holding-host::h.example");
  assert.ok(host.kind === "governor-holding-host", host.id);
  assert.deepEqual(host.subject.bundles, ["INF-V"], "only the documents she sees, counted");
  const address = the(m, `CONDITION::archive-fallback-eligible::${GONE}`);
  assert.ok(address.kind === "archive-fallback-eligible", address.id);
  assert.deepEqual(address.subject.bundles, ["INF-V"]);
  assert.equal(m["CONDITION::partial-capture-outstanding::S1"], undefined, "a condition about a hidden bundle is withheld whole");
  assert.equal(m[`CONDITION::capture-completed-unattended::${HID}`], undefined);
  const requested = the(m, "CONDITION::capture-completed-unattended::CR-1");
  assert.ok(requested.kind === "capture-completed-unattended", requested.id);
  assert.deepEqual(requested.basis.grade_notes, [], "a hidden capture carries no note");
  assert.ok(!r.items.some((i) => /^sweep-/.test(i.kind)), "a sweep whose bundle she may not see is no item");
  /* an operator credential the gate does not filter sees it, so the fixture is not empty by accident */
  assert.ok(JSON.stringify(w.read(null, "class:admin")).includes(HID));
});

test("R7: a CONDITION earns an item only where a member's act can change it: its options are the acts on the documents behind it, or the act that answers it", () => {
  const w = busy();
  const r = w.read("olga");
  for (const it of r.items) {
    if (it.kind === "notice-lapse-near" || it.kind === "notice-project-closed") {
      assert.deepEqual(it.options.map((o) => o.id), ["noticeprepare"], `${it.id}: a revision or a stop answers it`);
      continue;
    }
    const docs = it.subject.kind === "bundle" ? [it.subject.id]
      : it.subject.kind === "notice" ? [it.subject.project]
      : it.subject.kind === "capture_request" ? ["INQ-S"]
      : "bundles" in it.subject ? it.subject.bundles : [it.subject.id];
    assert.deepEqual(it.options, docs.length ? [{ id: "opt", on: docs }] : [], it.id);
  }
  assert.deepEqual(the(byId(r), "CONDITION::governor-holding-host::h.example").options, [], "a host with no documents offers nothing");
  /* a condition whose fact stops holding leaves, for every member at once */
  w.fakes.governor.governorHolding = () => [];
  w.fakes.linkSweep.sweepConditions = () => ({ ok: true, conditions: [] });
  const after = w.read("olga");
  assert.ok(!after.items.some((i) => i.kind === "governor-holding-host" || /^sweep-/.test(i.kind)));
});

test("R8: no place is named in this module's behaviour or outward text", () => {
  const text = JSON.stringify(busy().read("olga"));
  for (const place of ["Oakland", "California", "Alameda", "CPRA", "Brown Act", "Sunshine", "San Francisco", "Berkeley"])
    assert.ok(!text.includes(place), place);
  /* the windows are counted in the zone actions holds, whichever it is: none is built in */
  for (const zone of ["Pacific/Auckland", "Europe/Lisbon"]) {
    const m = byId(busy({ actions: { place: () => placeIn(zone) } }).read("olga"));
    assert.equal(noticeItem(m, "CONDITION::notice-attestation-missed::WO-1").basis.zone, zone);
  }
});

test("R9 (DEC-107, DEC-131; H15, H19): no member-facing sentence of any item says 'obligation', 'condition' or 'signal'; the codes, kinds and ids are unchanged", () => {
  const w = busy();
  const r = w.read("olga");
  const noZone = busy({ actions: { place: () => placeIn(null) } }).read("olga");
  for (const it of [...r.items, ...noZone.items]) {
    for (const [key, s] of memberWords(it))
      assert.doesNotMatch(s, /\b(obligation|condition|signal)s?\b/i, `${it.id} ${key}: "${s}"`);
    assert.equal(it.class, "CONDITION", it.id);
    assert.ok(it.id.startsWith("CONDITION::"), it.id);
  }
  const m = byId(r);
  /* the re-worded sentences (T34-54's share, N550): a status is our own machinery's fact */
  assert.match(the(m, "CONDITION::governor-holding-host::h.example").basis.detail, /^a status is a fact about OUR OWN machinery \(D-103\/D-95\)/);
  assert.match(the(m, "CONDITION::render-deferred::CR-R").basis.detail, /^a status is a fact about OUR OWN machinery \(D-491/);
  assert.match(the(m, "CONDITION::sweep-held-backlog::GATH-1#agendas").basis.detail, /^a sweep's status is link-sweep's \(its R8, R11\)/);
  const silent = the(m, "CONDITION::sweep-silent::GATH-1#agendas").age;
  assert.deepEqual([silent.state, typeof ("detail" in silent ? silent.detail : undefined)],
    ["undetermined", "string"]);
  /* the codes unchanged */
  assert.deepEqual("reason" in silent ? silent.reason : undefined, "no_condition_instant");
  assert.equal(the(m, "CONDITION::sweep-held-backlog::GATH-1#agendas").basis.source, "link-sweep.sweepConditions");
  assert.deepEqual([...MachineryProducers.SWEEP_CONDITION_KINDS].sort(), [...SWEEP_KINDS].sort());
});

test("R9 (DEC-149; T34-87): each member-facing sentence that named the copy says 'your team's Civicsmith'; the developer-facing doctrine keeps 'this instance's'", () => {
  const m = byId(busy().read("olga"));
  const missed = noticeItem(m, "CONDITION::notice-attestation-missed::WO-1").detail;
  assert.ok(missed.includes("team's Civicsmith"), missed);
  const closed = noticeItem(m, "CONDITION::notice-project-closed::WO-3").detail;
  assert.ok(closed.includes("team's Civicsmith"), closed);
  assert.equal(MachineryProducers.ZONE_UNDETERMINED, word("machinery-producers.zone_undetermined"));
  const none = byId(busy({ actions: { place: () => placeIn(null) } }).read("olga"));
  const missedAge = the(none, "CONDITION::notice-attestation-missed::WO-1").age;
  assert.equal("detail" in missedAge ? missedAge.detail : undefined, MachineryProducers.ZONE_UNDETERMINED, "the copied sentence, as a member reads it");
  /* every other member-facing sentence names no copy, instance or plane; a sentence carrying doctrine ids (D-, DEC-, REC-)
     is developer-facing (the DEC-149 grep's class), and keeps its words */
  /* render-deferred carries C-83's own translation whole (R2: "its reason is the code's own translation"): those words are
     the minting module's, read and never re-typed here, so they are taken out before the check */
  for (const it of Object.values(m)) {
    const carried = it.kind === "render-deferred" && it.basis.translation ? it.basis.translation : null;
    for (const [key, s] of memberWords(it))
      if (!/\b(D|DEC|REC)-\d/.test(s))
        assert.doesNotMatch(carried ? s.split(carried).join("") : s, /\b(this|the|our) (copy|instance|plane)\b/i, `${it.id} ${key}: "${s}"`);
  }
  assert.match(the(m, "CONDITION::governor-holding-host::h.example").basis.detail, /this instance's governor is holding the host/);
  assert.match(the(m, "CONDITION::render-deferred::CR-R").basis.detail, /this instance's renderer/);
});

/* R10: the instant 2026-09-01T00:00:00Z is 2026-08-31 17:00 in Los Angeles, where the UTC day and the local day differ. */
const LA = "America/Los_Angeles";
/** @param {string | null} zone @returns {World} */
function zoned(zone) {
  const w = world({
    actions: { place: () => placeIn(zone) },
    networkNotices: { noticesOf: ({ project }) => noticesFor(project, [
      notice("WO-NEAR", "open", { lapse_date: "2026-09-07" }),
      notice("WO-EDGE", "open", { lapse_date: "2026-09-08" }),
      notice("WO-MISS", "open", { missed_monthlies: [{ month: "2026-08", at: "2026-08-01T00:00:00Z" }] }),
      /* a closing stated only as a day: its publication carries no instant (an empty one reads as none) */
      notice("WO-CLOSED", "closed", { attestations: [{ kind: "closed", as_of: "2026-08-02", digest: "d-closed", json: {}, published_at: "" }] })]) },
  });
  w.member("alice"); w.bundle("PRJ-1", "project"); w.join("PRJ-1", "alice", { owner: true });
  return w;
}

test("R10: west of UTC at the day boundary, R5's windows and an item's age in days are the local day in the instance's zone, never the UTC day", () => {
  /** @param {string} s */
  const ms = (s) => Date.parse(s);
  const m = byId(zoned(LA).read("alice"));
  /* the lapse window opens 7 local days before the lapse; the local day is 2026-08-31, so a lapse on 2026-09-08 is not yet
     within it (the UTC day, 2026-09-01, would have raised it), and one on 2026-09-07 is */
  assert.deepEqual(the(m, "CONDITION::notice-lapse-near::WO-NEAR").age,
    { state: "determined", since: "2026-08-31T07:00:00Z", ms: 17 * 3600000, days: 0 }, "aged from the local day the window opened");
  assert.equal(m["CONDITION::notice-lapse-near::WO-EDGE"], undefined, "8 local days away: not yet within the window");
  assert.equal(noticeItem(m, "CONDITION::notice-lapse-near::WO-NEAR").basis.zone, LA, "the zone the day was taken in is stated");
  /* 30 local days from a closing stated only as a day: 2026-08-02 to 2026-08-31 is 29, so it stands (UTC: 30, gone) */
  assert.deepEqual(the(m, "CONDITION::notice-project-closed::WO-CLOSED").age,
    { state: "determined", since: "2026-08-02T07:00:00Z", ms: NOW - ms("2026-08-02T07:00:00Z"), days: 29 });
  /* an instant's age in days is counted on local days: 2026-08-01T00:00Z is 2026-07-31 in Los Angeles */
  const missAge = the(m, "CONDITION::notice-attestation-missed::WO-MISS").age;
  assert.equal("days" in missAge ? missAge.days : undefined, 31);
  /* one local day later, the edge cases turn */
  const later = byId(zoned(LA).read("alice", "member:alice", { now: ms("2026-09-01T07:00:00Z") }));
  assert.ok(later["CONDITION::notice-lapse-near::WO-EDGE"], "at local midnight of 2026-09-01 the window opens");
  assert.equal(later["CONDITION::notice-project-closed::WO-CLOSED"], undefined, "and the thirtieth local day has come");
});

test("R10: with no zone held, the day and the age are undetermined, stated, never computed on UTC", () => {
  for (const zone of [null, "Mars/Olympus_Mons"]) {
    const m = byId(zoned(zone).read("alice"));
    /** @param {MachineryItem} it */
    const why = (it) => [it.age.state, "reason" in it.age ? it.age.reason : undefined];
    const undetermined = ["undetermined", "zone_undetermined"];
    /* no item is withheld for want of a zone: the lapse window is read at the latest local day any zone has reached */
    assert.ok(m["CONDITION::notice-lapse-near::WO-EDGE"], `${zone}: possibly within 7 days somewhere: raised, its age undetermined`);
    assert.deepEqual(why(the(m, "CONDITION::notice-lapse-near::WO-EDGE")), undetermined);
    const edgeAge = the(m, "CONDITION::notice-lapse-near::WO-EDGE").age;
    assert.match("detail" in edgeAge ? edgeAge.detail : "", /never counted on the UTC day/);
    assert.equal(noticeItem(m, "CONDITION::notice-lapse-near::WO-EDGE").basis.zone, null, "no zone is stated as none");
    assert.ok(m["CONDITION::notice-project-closed::WO-CLOSED"], "a closing stated as a day stands while its 30 days cannot be counted");
    assert.deepEqual(why(the(m, "CONDITION::notice-project-closed::WO-CLOSED")), undetermined);
    assert.deepEqual(why(the(m, "CONDITION::notice-attestation-missed::WO-MISS")), undetermined);
    assert.ok(!JSON.stringify(Object.values(m).map((i) => i.age)).includes("T00:00:00Z"), "no age is dated at a UTC midnight");
  }
});

test("R2, R4, R5, R11 (T50; plan rule 6; K3366): each item's summary is read by key through setup-words' word, never composed", () => {
  const m = byId(busy().read("olga"));
  /** @param {string} key @param {WordVars} vars */
  const w = (key, vars) => word(`machinery-producers.summary.${key}`, vars);
  assert.equal(the(m, "CONDITION::governor-holding-host::h.example").summary, word("observation-log.vocabulary.condition_governor_holding_host"));
  assert.equal(the(m, "CONDITION::partial-capture-outstanding::S1").summary, w("capture_did_finish", { locator: "https://x.example/" }));
  assert.equal(the(m, "CONDITION::render-deferred::CR-R").summary.startsWith(w("render_waiting", { address: "https://a.example/", words: "" }).trimEnd()), true);
  assert.equal(the(m, `CONDITION::archive-fallback-eligible::${READS.seeded.addresses.gone}`).summary, w("stopped_answering_often", { address: READS.seeded.addresses.gone }));
  assert.equal(the(m, `CONDITION::monitoring-recheck-due::${READS.seeded.bundles.unscheduled}`).summary, w("monitored_check_scheduled", { bundle: READS.seeded.bundles.unscheduled }));
  const title = `"Council agendas" (agendas)`;
  assert.equal(the(m, "CONDITION::sweep-held-backlog::GATH-1#agendas").summary, w("sweep_held_captures", { title }));
  assert.equal(the(m, "CONDITION::sweep-yield-anomaly::GATH-1#agendas").summary, w("sweep_filed_unusual", { title }));
  assert.equal(the(m, "CONDITION::sweep-seed-unreachable::GATH-1#agendas").summary, w("listing_page_sweep", { title }));
  assert.equal(the(m, "CONDITION::sweep-redirect-out-of-scope::GATH-1#agendas").summary, w("sweep_met_redirect", { title }));
  assert.equal(the(m, "CONDITION::sweep-silent::GATH-1#agendas").summary, w("sweep_filed_last", { title, runs: 4 }));
  assert.equal(the(m, "CONDITION::notice-attestation-missed::WO-1").summary, w("monthly_attestation_working", { title: "Contracts", month: "2026-08" }));
  assert.equal(the(m, "CONDITION::notice-lapse-near::WO-1").summary, w("working_notice_will", { title: "Contracts", lapse_date: "2026-09-05" }));
  assert.equal(the(m, "CONDITION::notice-project-closed::WO-3").summary, w("closed_while_working", { title: "Contracts" }));
  assert.equal(the(m, "CONDITION::notice-project-closed::WO-3").options[0]?.label, word("machinery-producers.label.stop_notice_handoff"));
});
