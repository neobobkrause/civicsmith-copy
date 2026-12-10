/* R2's producers at conditionItems' interface (R1), copied from queue-producers' `producers.test.mjs` (its R3; K1850):
   every CONDITION kind R2 derives, each from its provider's published fact, gated by the viewer and homed through the
   walk queue passes in (queue R7). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso, READS } from "./world.mjs";
import { homeOfHomed, sha } from "../provenance/fixtures.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { RequestView } from "../../../src/capture-requests/index.mjs" */
/** @import { Fields } from "../../../src/monitoring/index.mjs" */

/** A request as capture-requests' reads answer it (its RequestView): no run's or member's, never rendered and not yet
 *  captured, so it states no attribution. Each fake below writes over it the fields its test is about. @type {RequestView} */
const REQUEST = { request: "CR-0", run: null, target: null, address: "https://example.org/", host: "example.org",
  purpose: "investigate", ua_mode: "civicos", state: "requested", code: null, detail: null, capture_sha: null, attempts: 0,
  requested_at: iso(NOW), updated: iso(NOW), expires: iso(NOW), captured_at: null, lead_inquiry: null, run_woken_at: null,
  render: false, source_reason: null, sweep: null, co_archive: null, step: null, render_deferral: null,
  attribution: { ok: false, code: "CAPTURE_ATTRIBUTION_ONE_PRINCIPAL", plane: null, claude: null } };

test("R2: governor-holding-host, its documents gathered at most 16, past which the home set states subject_bound", () => {
  const w = world({ governor: { governorHolding: () => [{ host: "h.example", cooloff_until: NOW + 1000, refusals: 2, last_refusal_status: 429,
    appetite_per_min: null, tokens: 0, refilled_at: NOW, last_grant_at: 0, last_refusal_at: null, granted: 0, refused_total: 2,
    updated_at: null }] } });
  for (let i = 0; i < 17; i++) {
    const b = `INF-${String(i).padStart(2, "0")}`; w.bundle(b);
    w.run(`INSERT INTO register (capture_sha, bundle_id, path, encoding, registered, bytes) VALUES (?,?,?,'utf8',?,1)`, `c${i}`, b, "snapshots/x", iso(NOW));
    w.run(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations) VALUES (?,?,?,?,?,?,1)`,
      `https://h.example/${i}`, `https://h.example/${i}`, `c${i}`, "direct", iso(NOW), iso(NOW));
  }
  const it = byId(w.read(null, "class:admin"))["CONDITION::governor-holding-host::h.example"];
  assert.ok(it && it.kind === "governor-holding-host", "the host's item is raised");
  assert.equal(it.case.state, "undetermined"); assert.ok(it.case.reasons.includes("subject_bound"));
  assert.equal(it.subject.bundles.length, 8);
  assert.equal(it.basis.retry_in_ms, 1000);
});

test("R2: partial-capture-outstanding per live session; capture-completed-unattended per machine-completed bundle and per completed request", () => {
  /* a run's completed request, its attribution the run's two principals (capture-requests R10) */
  /** @type {RequestView} */
  const completed = { request: "CR-9", run: "r", target: "INQ-1", address: "https://y.example/",
      host: "y.example", purpose: "investigate", ua_mode: "civicos", state: "captured", capture_sha: "z", captured_at: iso(NOW - 1),
      code: null, detail: null, attempts: 1, requested_at: iso(NOW - 2), updated: iso(NOW - 1), expires: iso(NOW), lead_inquiry: null,
      run_woken_at: null, render: false, source_reason: null, sweep: null, co_archive: null, step: null, render_deferral: null,
      attribution: { ok: true, actor: "token:daemon", machine_attributed: true, at_the_request_of: { run: "r", inquiry: "INQ-1" },
                     principals: { plane: "token:plane", claude: "claude:account" }, statement: "the daemon captured this" } };
  const w = world({ capture: { liveCaptureSessions: () => [{ session: "S1", locator: "https://x.example/", primarySha: sha("p1"),
      created: iso(NOW - 10), updated: iso(NOW), expires: iso(NOW + 10), ticks: 2, state: { queue: [1, 2], discovered: 5, spent: 3 } }] },
    provenance: homeOfHomed({ [sha("p1")]: "INF-P" }),
    captureRequests: { completed: () => ({ requests: [completed] }) } });
  w.bundle("INF-P"); w.bundle("INF-U"); w.bundle("INQ-1", "inquiry");
  /* R14: a machine-completed document holds a capture (its register row) */
  w.run(`INSERT INTO register (capture_sha, bundle_id, path, encoding, registered, bytes) VALUES ('cu','INF-U','snapshots/u','utf8',?,1)`, iso(NOW));
  /** @param {string} key @param {string} author @param {string} created */
  const man =(key, author, created) => w.run(`INSERT INTO manifest (bundle_id, snap_key, kind, base, author, created, files_json) VALUES ('INF-U',?, 'revision', 'b', ?, ?, '[]')`, key, author, created);
  man("k1", "alice", iso(NOW - 100)); man("k2", "token:daemon", iso(NOW - 50));
  const m = byId(w.read(null, "class:admin"));
  const p = m["CONDITION::partial-capture-outstanding::S1"];
  assert.ok(p && p.kind === "partial-capture-outstanding", "the live session's item is raised");
  assert.deepEqual([p.subject.kind, p.subject.id, p.basis.outstanding], ["bundle", "INF-P", 2]);
  const u = m["CONDITION::capture-completed-unattended::INF-U"];
  assert.ok(u && u.basis.source === "manifest", "the machine-completed bundle's item is raised, from the manifest");
  assert.deepEqual([u.basis.started_by, u.basis.completed_by], ["alice", "token:daemon"]);
  assert.ok(m["CONDITION::capture-completed-unattended::CR-9"]);
});

test("R2: render-deferred per held or expired render, its reason the code's own translation", () => {
  const w = world({ captureRequests: { rendersHeld: () => ({ requests: [
    { ...REQUEST, request: "CR-1", target: "INQ-1", address: "https://a.example/", host: "a.example", render: true, state: "requested", code: "RENDER_NO_RENDERER", requested_at: iso(NOW), expires: iso(NOW + 5) },
    { ...REQUEST, request: "CR-2", target: "INQ-1", address: "https://b.example/", host: "b.example", render: true, state: "expired", code: "RENDER_DEFERRED", requested_at: iso(NOW), expires: iso(NOW) }] }) } });
  const m = byId(w.read(null, "class:admin"));
  const held = m["CONDITION::render-deferred::CR-1"], expired = m["CONDITION::render-deferred::CR-2"];
  assert.ok(held && held.kind === "render-deferred" && expired && expired.kind === "render-deferred", "each render's item is raised");
  assert.equal(held.basis.render.state, "deferred");
  assert.equal(held.basis.check, "C-83.3");
  assert.equal(expired.basis.render.state, "expired");
});

test("R2 (N229, N330): archive-fallback-eligible per address monitoring.archiveEligible answers; monitoring-recheck-due when overdue past its interval or unscheduled", () => {
  const H = 3600000;
  const { monitoring: plan, archiveEligible: page, bundles, addresses } = READS.seeded;
  const GONE = addresses.gone, AT = READS.seeded.now;   /* the instant monitoring's fixture reads at: the read is made then */
  const dueItem = plan.items.find((i) => i.state === "due"), scheduled = plan.items.find((i) => i.state === "scheduled");
  const unscheduled = plan.items.find((i) => i.state === "unscheduled");
  assert.ok(page.ok && dueItem && scheduled && unscheduled, "monitoring's fixture answers its page and a due, a scheduled and an unscheduled item");
  /* the scheduled item's document, as monitoring's fixture names the documents it seeded */
  const scheduledBundle = [bundles.unscheduled, bundles.due, bundles.modified, bundles.removed, bundles.quiet].find((b) => b === scheduled.bundle);
  assert.ok(scheduledBundle, "the scheduled item is one of the fixture's documents");
  const [first] = page.eligible;
  assert.ok(first && typeof first.first_failure_since === "string", "monitoring's page names an address and when it began failing");
  /* the plan's rows the fake answers, each monitoring's row with what the test varies written over it */
  /** @param {Fields} row @param {Fields} over @returns {Fields} */
  const rowWith = (row, over) => ({ ...row, ...over });
  const lateRow = rowWith(dueItem, { bundle: "INF-1", address: "https://late.example/", due_at: iso(AT - 3 * H), interval_ms: H });
  const soonRow = rowWith(dueItem, { bundle: "INF-2", address: "https://soon.example/", due_at: iso(AT - H / 2), interval_ms: H });
  const unscheduledRow = rowWith(unscheduled, { bundle: "INF-4" });
  /* monitoring's held pause (its R30), as an administrator's pause by "ada" with no instant held */
  /** @param {string | null} by @param {string | null} at @returns {{paused: true, by: string | null, at: string | null}} */
  const pausedBy = (by, at) => ({ paused: true, by, at });
  /** @type {number | null} */
  let askedAt = null;
  /* monitoring's real answers; only what the test varies is set: the page's bound and pause, and two due items' instants (the
     real fixture's due item has never been checked: no instant, so never overdue) */
  const w = world({
    monitoring: { archiveEligible: (now) => { askedAt = now; return { ...page, truncated: true, paused: pausedBy("ada", null) }; },
                  monitoring: () => ({ ...plan, items: [lateRow, soonRow, dueItem, unscheduledRow, scheduled] }) } });
  for (const b of ["INF-1", "INF-2", bundles.due, "INF-4", scheduledBundle, "INF-G"]) w.bundle(b);
  w.run(`INSERT INTO register (capture_sha, bundle_id, path, encoding, registered, bytes) VALUES ('cg','INF-G','snapshots/x','utf8',?,1)`, iso(NOW));
  w.run(`INSERT INTO captured_locators (address_norm, address, capture_sha, via, first_retrieved, last_retrieved, observations) VALUES (?,?,?,?,?,?,1)`,
    GONE, GONE, "cg", "direct", iso(NOW), iso(NOW));
  const m = byId(w.read(null, "class:admin", { now: AT }));
  assert.equal(askedAt, AT, "asked at the read's own instant");
  /** @param {string} k */
  const kinds = (k) => Object.keys(m).filter((id) => id.startsWith(`CONDITION::${k}::`)).sort();
  assert.deepEqual(kinds("archive-fallback-eligible"), [`CONDITION::archive-fallback-eligible::${GONE}`]);
  const a = m[`CONDITION::archive-fallback-eligible::${GONE}`];
  assert.ok(a && a.kind === "archive-fallback-eligible" && "paused" in a.basis && a.age.state === "determined",
    "the address's item is raised, carrying the pause, its age known");
  assert.deepEqual(a.subject.bundles, ["INF-G"]);
  assert.deepEqual([a.basis.source, a.basis.bound, a.basis.paused], ["monitoring.archiveEligible", { limit: 50, truncated: true }, pausedBy("ada", null)]);
  assert.deepEqual(a.basis.reachability, first.reachability);
  assert.equal(a.age.ms, AT - Date.parse(first.first_failure_since));
  assert.deepEqual(kinds("monitoring-recheck-due"),
    ["CONDITION::monitoring-recheck-due::INF-4", "CONDITION::monitoring-recheck-due::https://late.example/"]);
  const late = m["CONDITION::monitoring-recheck-due::https://late.example/"];
  assert.ok(late && late.age.state === "determined", "the late check's item is raised, its age known");
  assert.equal(late.age.ms, 3 * H);
  /* an answer monitoring marks not ok names no address, whatever list it carries */
  // fixtures-own: synthetic monitoring's fixtures publish no not-ok archiveEligible answer (only flaggedRefusal for flagged); this is monitoring's real eligible page with `ok` turned false, to show the list is not read from an answer marked not ok
  /* the rest of monitoring's not-ok answer (its ArchiveEligibleRead) as it states it: no reason, uncut, a detail */
  const w2 = world({ monitoring: { archiveEligible: () => ({ ...page, ok: false, reason: null, truncated: false, detail: "not ok" }) } });
  assert.ok(!w2.read(null, "class:admin", { now: AT }).items.some((i) => i.kind === "archive-fallback-eligible"));
});
