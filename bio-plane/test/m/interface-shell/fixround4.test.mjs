/* interface-shell, fix round 4 (T51; K4429; cause-shell-4): R117's re-points (B3, K4467: `readheld` on `document`, screens-inquiry J21, N5).
   The tests of this round's other lines are in r120.test.mjs (R120), p9.test.mjs (R122, R93), c59.test.mjs (R5) and keyfile.test.mjs (R115, R116). */
import "./register.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { checkScreens, RE_POINTS } from "../../../src/interface-shell/index.mjs";
import { SCREEN_REGISTRY } from "../../../src/wizard-scripts/index.mjs";
/** @import { Screen } from "../../../src/interface-shell/index.mjs" */

/** a screen of `id` with the one act `op` @param {string} id @param {string} op @returns {Screen} */
const screen = (id, op) => ({ id, render: () => "", acts: [{ op }] });

test("R117 (B3, N5) a document screen naming readheld is served, the read of a record stored unread; control: another unlisted op on document, and readheld on another screen, still throw", () => {
  assert.equal(checkScreens([screen("document", "readheld")]), true);
  assert.throws(() => checkScreens([screen("document", "scanmirror")]), /document.*scanmirror/);
  assert.throws(() => checkScreens([screen("finder", "readheld")]), /finder.*readheld/);
});

test("R73 R117 a re-point is held only until the registry lists the op on that screen: no RE_POINTS entry is one the registry already lists for it", () => {
  for (const [id, ops] of Object.entries(RE_POINTS)) {
    const reg = SCREEN_REGISTRY.find((r) => r.id === id);
    assert.ok(reg, id + " is a registry screen");
    for (const op of ops) assert.equal(reg.acts.includes(op) || (reg.owed || []).some((o) => o.op === op), false, `${id}: ${op} is listed by the registry, so it is no re-point`);
  }
});

/* G53 (fix round 6; K4699): a re-point stands until the registry the shell reads at run time (`wizard-scripts`' generated
   `SCREEN_REGISTRY`, the one `checkScreens` admits by) lists the op on that screen (R134). The design's `registry.json` can move
   ahead of it; a re-point the design already lists stays until the generated registry is taken again from the design
   (ARCH's correction, 10 Dec 2026: the regeneration is wizard-scripts'). */
test("G53 R117 no re-point is one the registry the shell reads lists for its screen; control: it does list the two ops R117 named before G53", () => {
  /** @param {string} id */
  const listedOn = (id) => {
    const reg = SCREEN_REGISTRY.find((s) => s.id === id);
    assert.ok(reg, id + " is a screen of the registry the shell reads");
    return [...reg.acts, ...(reg.owed || []).map((o) => o.op)];
  };
  for (const [id, ops] of Object.entries(RE_POINTS)) for (const op of ops) {
    assert.equal(listedOn(id).includes(op), false, `${id}: ${op} is listed by the registry the shell reads, so it is no re-point`);
  }
  assert.ok(listedOn("security").includes("scanmirror"));
  assert.ok(listedOn("places").includes("officeconfirm"));
});
