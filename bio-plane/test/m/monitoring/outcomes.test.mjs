/* monitoring R4, R8, R32 (K5148; WALK-FINAL-04B R136, R137): a removal is confirmed by a second look at least 24 hours
   after the first, a redirect that ends elsewhere is `moved`, any other non-success is `refused`, and the list row
   states the last look's outcome with the watch still due. Driven at the interface (`monitor`, `monitoring`) over the
   real record, promotion and observation log (fixture.mjs). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, serve, NOW_MS, DAEMON } from "./fixture.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { Fields } from "../../../src/monitoring/index.mjs" */

const HOUR = 3600e3;
/** One tick of `id` by the daemon, its body asserted a tick's (not a refusal before anything is fetched).
 *  @param {World} w @param {string} id */
const tick = async (w, id) => {
  const a = await w.m.monitor({ bundleId: id, viewer: DAEMON, actorClass: "machine", actor: DAEMON });
  const body = a.body;
  assert.ok("checked" in body, "a tick's answer");
  return { ...a, body };
};
/** What a tick's look states, the look asserted there: its outcome, and each other member as the look holds it (absent
 *  where its outcome has none). @param {{readonly body: {readonly look: {readonly outcome: string} | null}}} a */
const lookOf = (a) => {
  const l = a.body.look;
  assert.ok(l, "the tick's look");
  return { outcome: l.outcome, since: "since" in l ? l.since : undefined, address: "address" in l ? l.address : undefined,
           reason: "reason" in l ? l.reason : undefined };
};
/** The list row of `id`, asserted listed. @param {World} w @param {string} id */
const rowOf = (w, id) => {
  const row = w.m.monitoring({ viewer: DAEMON, now: w.clock.ms }).items.find((r) => r.bundle === id);
  assert.ok(row, "the row is listed");
  return row;
};
/** Whether a member of the read's row is a record of fields, as the read states it. @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** A row's last look, asserted stated. @param {Fields} row */
const lastLookOf = (row) => { const l = row.last_look; assert.ok(isFields(l), "a last look"); return l; };
/** The world's last observation row, asserted written. @param {World} w */
const lastLook = (w) => { const r = w.looks().at(-1); assert.ok(r, "a look is recorded"); return r; };
/** The document's front matter, asserted held. @param {World} w @param {string} id */
const fmOf = (w, id) => { const fm = w.fm(id); assert.ok(fm, "the document's front matter"); return fm; };
/** The document's re-evaluation flag, its `reeval_pending` asserted a map. @param {World} w @param {string} id */
const flagOf = (w, id) => {
  const rp = fmOf(w, id).reeval_pending;
  assert.ok(rp !== null && typeof rp === "object" && !Array.isArray(rp), "a reeval_pending map");
  return rp.flag;
};
/* what a redirect leaves on the answer: the final address in `url`, and `redirected` */
const redirectedTo = (/** @type {string} */ body, /** @type {string} */ finalUrl, type = "text/plain") => () => {
  const r = new Response(body, { status: 200, headers: { "content-type": type } });
  Object.defineProperty(r, "url", { value: finalUrl });
  Object.defineProperty(r, "redirected", { value: true });
  return r;
};

test("R4 R8 an unconfirmed removal: the first 404 or 410 is stated and not flagged, removed only by a look 24 hours or more after it", async () => {
  const w = world();
  for (const [n, st] of [[1, 404], [2, 410]]) {
    const id = `INFO-2026-004${n}-gone`;
    const loc = `https://records.example.org/outcomes-gone${n}`;
    w.monitored(id, loc, `v1-gone-${n}`, { freq: "daily" });
    w.net.routes[loc] = serve("gone", "text/plain", st);
    const first = await tick(w, id);
    assert.equal(first.body.status, null, "no removal is concluded from one look");
    assert.equal(lookOf(first).outcome, "unconfirmed_removal");
    assert.equal(first.body.reeval_raised, false);
    assert.equal(flagOf(w, id), false);
    assert.equal(fmOf(w, id).source_status, "unchanged", "the document's source_status is left as it was");
    assert.equal(lastLook(w).state, "LOOKED_INDETERMINATE");
    const since = lookOf(first).since;
    assert.equal(since, first.body.checked);
    /* a look inside the window stays unconfirmed, and keeps the first look's instant */
    w.clock.ms += 23 * HOUR;
    const inside = await tick(w, id);
    assert.deepEqual([inside.body.status, lookOf(inside).outcome, lookOf(inside).since], [null, "unconfirmed_removal", since]);
    assert.equal(inside.body.reeval_raised, false);
    /* at 24 hours from the first look it is confirmed, flagged, and read as a possible concealment */
    w.clock.ms += 1 * HOUR;
    const second = await tick(w, id);
    assert.equal(second.body.status, "removed");
    assert.equal(lookOf(second).outcome, "removed");
    assert.equal(lookOf(second).since, since);
    assert.equal(second.body.reeval_raised, true);
    assert.equal(fmOf(w, id).source_status, "removed");
    assert.equal(flagOf(w, id), true);
    assert.equal(lastLook(w).state, "LOOKED_ABSENT");
    w.clock.ms += 25 * HOUR;
    const later = await tick(w, id);
    assert.equal(later.body.status, "removed", "a removal once confirmed stays confirmed while it still answers 404 or 410");
  }
});

test("R4 R8 control: a 200 after an unconfirmed 404 clears it, so a later 404 starts the window again", async () => {
  const w = world();
  const id = "INFO-2026-0043-back";
  const loc = "https://records.example.org/outcomes-back";
  w.monitored(id, loc, "v1-back", { freq: "daily" });
  w.net.routes[loc] = serve("gone", "text/plain", 404);
  assert.equal(lookOf(await tick(w, id)).outcome, "unconfirmed_removal");
  w.clock.ms += 2 * HOUR;
  w.net.routes[loc] = serve("v1-back", "text/plain", 200);
  const back = await tick(w, id);
  assert.equal(back.body.status, "unchanged");
  assert.equal(back.body.look, null, "the source answered: nothing is pending");
  assert.equal(rowOf(w, id).last_look, undefined);
  w.clock.ms += 25 * HOUR;
  w.net.routes[loc] = serve("gone", "text/plain", 404);
  const again = await tick(w, id);
  assert.deepEqual([again.body.status, lookOf(again).outcome, again.body.reeval_raised], [null, "unconfirmed_removal", false],
    "28 hours after the first 404, but a 200 came between: the window starts again");
});

test("R4 R8 a redirect that ends at another address is `moved`, naming the final address, its bytes compared there", async () => {
  const w = world();
  const id = "INFO-2026-0044-moved";
  const loc = "https://records.example.org/outcomes-old";
  const to = "https://records.example.org/outcomes-new";
  w.monitored(id, loc, "v1-moved");
  w.net.routes[loc] = redirectedTo("v1-moved", to);
  const same = await tick(w, id);
  assert.equal(same.body.status, "unchanged", "the bytes at the final address are those captured");
  assert.deepEqual(same.body.look, { outcome: "moved", address: to });
  assert.equal(same.body.reeval_raised, false, "a move is stated and never flagged");
  assert.equal(flagOf(w, id), false);
  assert.equal(lastLookOf(rowOf(w, id)).outcome, "moved");
  assert.equal(lastLookOf(rowOf(w, id)).address, to);
  /* the bytes are compared where the redirect ends: other bytes there are `modified`, flagged as modified is */
  w.net.routes[loc] = redirectedTo("v2-moved, other bytes", to);
  const other = await tick(w, id);
  assert.deepEqual([other.body.status, lookOf(other).outcome, lookOf(other).address], ["modified", "moved", to]);
  assert.equal(other.body.reeval_raised, true);
});

test("R4 R8 control: a redirect that ends at the same address is not `moved`, and a move that stops clears the row", async () => {
  const w = world();
  const id = "INFO-2026-0045-samehop";
  const loc = "https://records.example.org/outcomes-same";
  w.monitored(id, loc, "v1-same");
  w.net.routes[loc] = redirectedTo("v1-same", loc);
  const same = await tick(w, id);
  assert.equal(same.body.status, "unchanged");
  assert.equal(same.body.look, null);
  w.net.routes[loc] = redirectedTo("v1-same", "https://records.example.org/outcomes-elsewhere");
  assert.equal(lookOf(await tick(w, id)).outcome, "moved");
  w.net.routes[loc] = serve("v1-same");
  assert.equal((await tick(w, id)).body.look, null, "the address answers directly again");
  assert.equal(rowOf(w, id).last_look, undefined);
});

test("R4 R8 R32 another non-success is `refused` with its reason; the list row states it and the watch is still due", async () => {
  const w = world();
  const id = "INFO-2026-0046-refused";
  const loc = "https://records.example.org/outcomes-refused";
  w.monitored(id, loc, "v1-refused", { freq: "weekly" });
  w.net.routes[loc] = serve("v1-refused");
  assert.equal((await tick(w, id)).body.status, "unchanged");
  assert.equal(rowOf(w, id).state, "scheduled", "control: a watch that was answered waits for its interval");
  assert.equal(rowOf(w, id).last_look, undefined);
  w.clock.ms += HOUR;
  w.net.routes[loc] = serve("no", "text/plain", 403);
  const r = await tick(w, id);
  assert.equal(r.body.status, null);
  assert.equal(lookOf(r).outcome, "refused");
  assert.equal(lookOf(r).reason, r.body.note);
  assert.equal(r.body.reeval_raised, false);
  assert.equal(flagOf(w, id), false);
  assert.equal(lastLook(w).state, "LOOKED_INDETERMINATE");
  const row = rowOf(w, id);
  assert.equal(row.state, "due", "a refused watch is not pushed a week away");
  assert.deepEqual([lastLookOf(row).outcome, lastLookOf(row).reason], ["refused", lookOf(r).reason]);
  /* the same for an unconfirmed removal */
  const gone = "INFO-2026-0047-unconfirmed";
  const gloc = "https://records.example.org/outcomes-unconfirmed";
  w.monitored(gone, gloc, "v1-unc", { freq: "weekly" });
  w.net.routes[gloc] = serve("gone", "text/plain", 404);
  await tick(w, gone);
  const grow = rowOf(w, gone);
  assert.deepEqual([grow.state, lastLookOf(grow).outcome], ["due", "unconfirmed_removal"]);
  /* once answered, the row returns to its interval */
  w.net.routes[loc] = serve("v1-refused");
  await tick(w, id);
  const ok = rowOf(w, id);
  assert.deepEqual([ok.state, ok.last_look], ["scheduled", undefined]);
});
