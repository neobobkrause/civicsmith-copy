/* interface-shell, fix round 10 (T51; K5308): R134's four ops, each the registry's now, and R135's choice controls telling their screen of a change.
   fixtures-own: a stand-in screen whose render and handlers are the test's own input */
import "./register.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { checkScreens, RE_POINTS } from "../../../src/interface-shell/index.mjs";
import { OPS } from "../../../src/op-declarations/index.mjs";
import { SCREEN_REGISTRY } from "../../../src/wizard-scripts/index.mjs";
import { boot } from "./harness.mjs";
/** @import { Page } from "./harness.mjs" */
/** @import { Screen } from "../../../src/interface-shell/index.mjs" */

/** @param {string} id @param {string} op @returns {Screen} */
const screen = (id, op) => ({ id, render: () => "", acts: [{ op }] });

/* R134: each of its four ops was a re-point only until the registry listed it on its screen; the registry lists each now
   (`wizard-library` R54), so it is admitted by the registry and held by no re-point */
/** @type {readonly (readonly [id: string, op: string, other: string])[]} */
const R134_OPS = [["setup", "factconfirm", "explore"], ["question", "leggrade", "document"], ["document", "resolve", "explore"], ["queue", "signerknown", "explore"]];
test("R134 factconfirm on setup, leggrade on question, resolve on document and signerknown on queue are each served, listed by the registry on that screen and so no re-point; control: each on a screen the registry does not list it for, and another unlisted op on its own screen, still throw", () => {
  for (const [id, op, other] of R134_OPS) {
    const reg = SCREEN_REGISTRY.find((r) => r.id === id);
    assert.ok(reg, `${id} is a registry screen`);
    assert.ok(reg.acts.includes(op) || (reg.owed || []).some((o) => o.op === op), `the registry lists ${op} on ${id}`);
    assert.equal((RE_POINTS[id] || []).includes(op), false, `${op} is no re-point of ${id}: a re-point stands only until the registry lists the op`);
    assert.ok(Object.hasOwn(OPS, op), `${op} is an op OPS holds`);
    assert.equal(checkScreens([screen(id, op)]), true);
    assert.throws(() => checkScreens([screen(other, op)]), new RegExp(other + ".*" + op));
    assert.throws(() => checkScreens([screen(id, "stepsourcewithdraw")]), new RegExp(id + ".*stepsourcewithdraw"));
  }
});

/* R135: a radio group and a box tell the screen of a change as a typed field does */
/** @satisfies {Screen} */
const FORM = {
  id: "home", reads: () => ({}),
  words: [["screen.home.t.l", "fx label", false], ["screen.home.t.a", "fx a", false], ["screen.home.t.b", "fx b", false]],
  acts: [],
  /** @param {any} cs @param {any} view */
  render(cs, view) {
    const edited = (c2, v2, value) => { c2.set("unsaved", true); c2.set("last", JSON.stringify(value)); };
    return cs.checks("rr", { text: "role" }, [["a", "screen.home.t.a", true], ["b", "screen.home.t.b", false]], { radio: true, typing: edited })
      + cs.checks("nn", { text: "none" }, [["none", "screen.home.t.a", false]], { typing: edited })
      + cs.checks("plain", { text: "plain" }, [["x", "screen.home.t.a", false]])
      + '<p id="unsaved">' + (view.ui.unsaved ? "yes" : "no") + '</p><p id="last">' + cs.esc(view.ui.last || "-") + "</p>";
  },
};
/** @param {Page} p @param {string} id @param {boolean} on @returns {Promise<void>} */
const tick = async (p, id, on) => { const el = p.doc.getElementById(id); el.checked = on; p.fire(el, "change"); await p.settle(); };

test("R135 a radio group tells its screen of a change with the chosen value, and the nothing-left-out box with the ticked values; control: a group given no handler tells nothing and fails nothing", async () => {
  const p = await boot({ screens: [FORM], path: "/app" });
  assert.equal(p.doc.getElementById("unsaved").textContent, "no");
  await tick(p, "plain-0", true);
  assert.equal(p.doc.getElementById("unsaved").textContent, "no", "a group with no handler tells nothing");
  await tick(p, "rr-1", true);
  assert.equal(p.doc.getElementById("unsaved").textContent, "yes", "the radio's change reached the screen");
  assert.equal(p.doc.getElementById("last").textContent, JSON.stringify("b"), "with the chosen value");
  const q = await boot({ screens: [FORM], path: "/app" });
  await tick(q, "nn-0", true);
  assert.equal(q.doc.getElementById("unsaved").textContent, "yes", "the box's change reached the screen");
  assert.equal(q.doc.getElementById("last").textContent, JSON.stringify(["none"]), "with the values ticked");
});
