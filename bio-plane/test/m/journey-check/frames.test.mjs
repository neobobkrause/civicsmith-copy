/* journey-check R21 (the carried states beside the design's), R24 (the published frame): over the design mock at the checkout's own
   commit, and a fixture instance, each with a control that holds. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { browser } from "../../../src/journey-check/run.mjs";
import { Walk, FAIL } from "../../../src/journey-check/walker.mjs";
import { designMock, WIDTHS } from "../../../src/journey-check/design.mjs";
import { CARRIED_STATES, walkStates } from "../../../src/journey-check/states.mjs";
import { walkPublished, NO_PUBLISHED_NOTE } from "../../../src/journey-check/published.mjs";
import { walkDashboards } from "../../../src/journey-check/journeys.mjs";
import { fakePlane, publishedPage } from "./fake-plane.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { DesignMock } from "../../../src/journey-check/design.mjs" */
/** @import { CarriedState } from "../../../src/journey-check/states.mjs" */

const COMMIT = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
let B;
/** @type {string} */
let dir;
/** @type {DesignMock} */
let mock;
before(async () => { B = await browser(); dir = mkdtempSync(join(tmpdir(), "jc-frames-")); mock = await designMock(B, { dir: join(dir, "design"), commit: COMMIT }); });
after(async () => { await mock?.close(); await B?.close(); rmSync(dir, { recursive: true, force: true }); });

test("R21: the design mock offers every carried state the walk pairs, drawn by its own control at both widths; control: a state the mock does not offer fails by its name", { timeout: 300000 }, async () => {
  for (const st of CARRIED_STATES) for (const w of WIDTHS) {
    const d = await mock.drawState(st.screen, st.control, st.option, w);
    assert.ok(d.png, `${st.screen}, ${st.state} at ${w}px: ${d.why}`);
  }
  const walk = new Walk({ out: join(dir, "a"), arm: "live" });
  await walkStates(walk, B, mock, { out: walk.out, states: [{ screen: "document", state: "compare", control: "mk-dst", option: "compare" }] });
  assert.deepEqual(walk.failures.map((f) => f.kind), [FAIL.DESIGN]);
  assert.match((walk.failures[0] ?? assert.fail("no failure")).detail, /^document, compare: the mock's mk-dst offers no state like \/compare\//);
});

test("R21: a state the live screen reaches is paired at both widths; control: a state the live instance does not hold is a note, never a pass and never a failure", { timeout: 300000 }, async () => {
  const walk = new Walk({ out: join(dir, "b"), arm: "live" });
  const ctx = await B.newContext(); const page = await ctx.newPage();
  const states = CARRIED_STATES.filter((s) => s.screen === "project").slice(0, 2);
  const reached = states[0] ?? assert.fail("no project state"), unreached = states[1] ?? assert.fail("no second project state");
  const written = await walkStates(walk, B, mock, { out: walk.out, page, base: "http://x", states,
    reach: { [`${reached.screen}, ${reached.state}`]: async (p) => { await p.setContent("<main>the live state</main>"); return true; } } });
  await ctx.close();
  assert.equal(written.length, 2, "one state, two widths");
  for (const f of written) assert.ok(existsSync(join(walk.out, f)), f);
  assert.deepEqual(walk.failures, []);
  assert.deepEqual(walk.notes, [localize("journey-check.states.name_not_reached_on_this_instance", "{name}: not reached on this instance", { name: `${unreached.screen}, ${unreached.state}` })]);
});

test("R21: a state that cannot be reached is listed by its name as a note on both arms, neither a pass nor a failure; a reached state passes on both", { timeout: 300000 }, async () => {
  const states = CARRIED_STATES.filter((s) => s.screen === "project").slice(0, 2);
  const reached = states[0] ?? assert.fail("no project state"), unreached = states[1] ?? assert.fail("no second project state");
  const name = (/** @type {CarriedState} */ st) => `${st.screen}, ${st.state}`;
  const ctx = await B.newContext(); const page = await ctx.newPage();
  const reach = { [name(reached)]: async (p) => { await p.setContent("<main>the state</main>"); return true; } };
  const local = new Walk({ out: join(dir, "c"), arm: "local" });
  const wrote = await walkStates(local, B, mock, { out: local.out, page, base: "http://x", states, reach });
  const live = new Walk({ out: join(dir, "d"), arm: "live" });
  await walkStates(live, B, mock, { out: live.out, page, base: "http://x", states, reach });
  await ctx.close();
  assert.equal(wrote.length, 2, "the reached state is paired at both widths");
  assert.deepEqual(local.failures, []);
  assert.deepEqual(local.notes, [localize("journey-check.states.name_not_reached_on_the_local", "{name}: not reached on the local arm, which makes its own data", { name: name(unreached) })]);
  assert.deepEqual(live.failures, []);
  assert.equal(live.notes.length, 1);
});

/* a fixture instance holding a published case (fake-plane.mjs `publishedPage`, drawn as the screen draws it); `bad` makes the minimum a request */
/**
 * @param {{ bad?: boolean }} [options]
 * @returns {Promise<{ base: string, seen: string[], close: () => void }>}
 */
function publishedInstance({ bad = false } = {}) {
  /** @type {string[]} */
  const seen = [];
  const server = createServer((req, res) => {
    seen.push(`${req.method} ${req.url}${req.headers.authorization ? " AUTH" : ""}`);
    /** @param {number} s @param {string} t @param {string} b */
    const send = (s, t, b) => { res.writeHead(s, { "content-type": t }); res.end(b); };
    const url = req.url ?? assert.fail("a request with no address");
    if (url.startsWith("/app/assets/")) return send(200, "text/css", "main{}");
    if (url.startsWith("/api/")) return send(200, "application/json", '{"ok":true}');
    if (url.includes("/finding/")) return send(200, "text/html", publishedPage().replace(/<main[\s\S]*<\/main>/, '<main id="cs-main" data-screen="published"><h1>Finding 1</h1></main>'));
    return send(200, "text/html", publishedPage({ bad }));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => {
    const at = server.address();
    ok({ base: `http://127.0.0.1:${(at !== null && typeof at === "object" ? at : assert.fail("the server listens on no port")).port}`, seen, close: () => server.close() });
  }));
}

test("R24: with a published case on the instance, the live arm opens it signed out at both widths, pairs it, sets a minimum, opens a finding's page and presses Print the case with print stubbed; it sends no Authorization header", { timeout: 300000 }, async () => {
  const inst = await publishedInstance();
  try {
    const walk = new Walk({ out: join(dir, "c"), arm: "live" });
    walk.copyHost = new URL(inst.base).host;
    await walkPublished(walk, B, inst.base, mock, { path: "/app/published/c1", out: walk.out });
    assert.deepEqual(walk.failures, [], walk.failures.map((f) => f.detail).join(" | "));
    assert.equal(walk.pairs.filter((p) => /^pairs\/published-(1280|390)\.png$/.test(p)).length, 2);
    assert.ok(walk.steps.some((s) => /Print the case/.test(s.label) && s.ok));
    assert.ok(!inst.seen.some((x) => /AUTH$/.test(x)), "no request carried an Authorization header");
  } finally { inst.close(); }
});

test("R24 control: a page that sets a minimum by a request fails; with no case the note is written and nothing is walked", { timeout: 300000 }, async () => {
  const inst = await publishedInstance({ bad: true });
  try {
    const walk = new Walk({ out: join(dir, "d"), arm: "live" });
    walk.copyHost = new URL(inst.base).host;
    await walkPublished(walk, B, inst.base, mock, { path: "/app/published/c1", out: walk.out });
    assert.ok(walk.failures.some((f) => /setting a minimum strength sent a request/.test(f.detail)), JSON.stringify(walk.failures));
  } finally { inst.close(); }
  const none = new Walk({ out: join(dir, "e"), arm: "live" });
  await walkPublished(none, B, "http://127.0.0.1:9", mock, { path: "", out: none.out });
  assert.deepEqual(none.notes, [NO_PUBLISHED_NOTE]);
  assert.deepEqual(none.steps, []);
});

test("R22: each dashboard is paired with the design's drawing at both widths where the arm gives the mock (the local arm); control: a mock that draws neither fails each by name", { timeout: 300000 }, async () => {
  const fp = await fakePlane({});
  try {
    const walk = new Walk({ out: join(dir, "f"), arm: "local" });
    walk.copyHost = new URL(fp.base).host;
    const ctx = await B.newContext(); const page = walk.watch(await ctx.newPage());
    try { await walkDashboards(walk, page, fp.base, { mock, b: B, out: walk.out }); } finally { await ctx.close(); }
    assert.deepEqual(walk.failures, [], JSON.stringify(walk.failures));
    for (const id of ["dash-project", "dash-action"]) for (const w of WIDTHS) {
      const file = `pairs/dashboard-${id}-${w}.png`;
      assert.ok(walk.pairs.includes(file), file);
      assert.ok(existsSync(join(walk.out, file)), file);
    }
    const bare = new Walk({ out: join(dir, "g"), arm: "local" });
    bare.copyHost = walk.copyHost;
    const ctx2 = await B.newContext(); const page2 = bare.watch(await ctx2.newPage());
    try { await walkDashboards(bare, page2, fp.base, { mock: { commit: "none", draw: async () => null }, b: B, out: bare.out }); } finally { await ctx2.close(); }
    assert.deepEqual([...new Set(bare.failures.map((f) => f.kind))], [FAIL.DESIGN]);
    assert.deepEqual(bare.pairs, []);
  } finally { await fp.close(); }
});
