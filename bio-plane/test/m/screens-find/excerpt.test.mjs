/* screens-find: Find's excerpts and the Projects parts, at the module's interface (the registry screen `finder`, booted alone
   through interface-shell's harness over a scripted plane, and the parts `participation` and `projectRows` called as a screen's
   `render` calls them).
   R46, R83: a hit's and a passage's snippet draws the plane's match marks (query-language's MARK_OPEN and MARK_CLOSE) as
   emphasis, and the record's own text, brackets among it, as plain text.
   R29, R98: `participation` keeps its reads under one key of the page memory, by each project's id, and asks for a roster by it.
   R10, R29: `projectRows` draws a row for each project with the screen's own words, and "Join" only on a project she is invited to. */
import test from "node:test";
import assert from "node:assert/strict";
import { boot, ok } from "../interface-shell/harness.mjs";
import { finder } from "../../../src/screens-daily/finder.mjs";
import { projects } from "../../../src/screens-daily/projects.mjs";
import { participation } from "../../../src/screens-daily/participation.mjs";
import { projectRows } from "../../../src/screens-daily/project-rows.mjs";
import { MARK_OPEN, MARK_CLOSE } from "../../../src/query.mjs";
/** @import { Page } from "../interface-shell/harness.mjs" */
/** @import { ParticipationKey, ParticipationMemory, ParticipationAsk } from "../../../src/screens-daily/participation.mjs" */

/** @param {string} words the matched words @returns {string} the words as the plane marks a match */
const hit = (words) => MARK_OPEN + words + MARK_CLOSE;

const PLANE = {
  search: ok({ total: 3, hits: [
    { bundle_id: "INF-1", object_type: "information", title: "Work orders", snippet: "pothole " + hit("work orders") + " closed, then " + hit("repair") },
    { bundle_id: "INF-2", object_type: "information", title: "Minutes", snippet: "the [placed nowhere] note <b>as written</b>" },
    { bundle_id: "INF-3", object_type: "information", title: "No excerpt", snippet: null },
  ] }),
  meaningrows: ok({ total: 1, rows: [
    { bundle_id: "INF-4", document: { bundle_id: "INF-4", title: "Street report" }, snippet: "crews filled the " + hit("pothole") + " [sic]" },
  ] }),
  subjectsnamed: ok({ count: 0, subjects: [] }),
  searchfields: ok({ scopes: [] }),
};

/** @param {Page} p @returns {string[]} the text of each drawn row, its emphasis among it */
const rows = (p) => p.root().querySelectorAll("#cs-main .cs-row").map((r) => r.textContent.replace(/\s+/g, " "));
/** @param {Page} p @param {string} title a row's title @returns {string[]} the emphasized words of the row that holds the title */
const emphasized = (p, title) => {
  const row = p.root().querySelectorAll("#cs-main .cs-row").find((r) => r.textContent.includes(title));
  assert.ok(row, "the row of " + title + " is drawn");
  return row.querySelectorAll("em").map((e) => e.textContent);
};

test("R46: a hit's snippet draws each marked match as emphasis and the rest as plain text; a bracket or a tag of the record's own text is text, never a match; a hit with no snippet draws no excerpt", async () => {
  const p = await boot({ screens: [finder], plane: PLANE, path: "/app/finder/pothole" });
  assert.deepEqual(emphasized(p, "Work orders"), ["work orders", "repair"], "each match is emphasized, in order");
  const drawn = rows(p).join("\n");
  assert.ok(drawn.includes("pothole work orders closed, then repair"), "the excerpt reads as its text, the marks gone");
  assert.ok(!drawn.includes(MARK_OPEN) && !drawn.includes(MARK_CLOSE), "no mark reaches the page");
  assert.deepEqual(emphasized(p, "Minutes"), [], "control: brackets in the record's text are no match");
  assert.ok(drawn.includes("the [placed nowhere] note <b>as written</b>"), "control: the record's brackets and tags are drawn as written, as text");
  assert.deepEqual(emphasized(p, "No excerpt"), [], "control: a hit with no snippet draws its title alone");
});

test("R83: a passage row draws the matched words of the passage as emphasis, beside its document's title", async () => {
  const p = await boot({ screens: [finder], plane: PLANE, path: "/app/finder/pothole" });
  assert.deepEqual(emphasized(p, "Street report"), ["pothole"]);
  assert.ok(rows(p).some((r) => r.includes("crews filled the pothole [sic]") && r.includes("Street report")), "the passage's words and its document's title");
});

test("R29, R98: participation takes a row that states its place at its word and reads no roster for it; a row that states none is read once, by its id as text, and kept under the part's one key", async () => {
  /** @type {[ParticipationKey, ParticipationMemory][]} */
  const sets = [];
  /** @type {ParticipationAsk[]} */
  const asks = [];
  /** @type {{ui: {mine?: ParticipationMemory}, me: {member: string, handle: string | null}}} */
  const view = { ui: {}, me: { member: "mai-id", handle: "mai" } };
  const cs = {
    /** @param {ParticipationKey} key @param {ParticipationMemory} value */
    set: (key, value) => { sets.push([key, value]); view.ui[key] = value; },
    /** @param {string} op @param {ParticipationAsk} ask */
    call: async (op, ask) => {
      assert.equal(op, "projectparticipants");
      asks.push(ask);
      return { ok: true, result: { ok: true, participants: [{ member: "mai-id", handle: "mai", state: "invited" }] } };
    },
  };
  const list = [{ id: "PROJ-1", participation: "joined" }, { id: "PROJ-2", participation: null }, { id: 7 }];
  assert.deepEqual(participation(cs, view, list), { "PROJ-1": "joined" }, "a stated place is taken at its word; one being read answers no state");
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(asks, [{ query: { projectId: "7" } }], "only the row that states no place is read, by its id as text");
  assert.deepEqual(sets, [["mine", { 7: { state: "ok", value: "invited" } }]], "the read is kept under the part's key, by the project's id");
  assert.deepEqual(participation(cs, view, list), { "PROJ-1": "joined", 7: "invited" }, "the kept read answers her place");
  assert.equal(asks.length, 1, "control: a redraw reads none again");
});

test("R10, R29: projectRows draws each project by the screen's own words, and Join only on a project the member is invited to", () => {
  /** @type {string[]} */
  const joins = [];
  const cs = {
    /** @param {string} key @returns {string} */
    w: (key) => "{" + key + "}",
    /** @param {string} name @returns {string} */
    icon: (name) => "<i>" + name + "</i>",
    /** @param {string} screen @param {string} id @param {string} title @returns {string} */
    ref: (screen, id, title) => "<a>" + screen + ":" + id + ":" + title + "</a>",
    /** @param {string} op @param {{label: string, data: {project: string}}} o @returns {string} */
    act: (op, o) => { joins.push(op + ":" + o.label + ":" + o.data.project); return "<button>" + o.label + "</button>"; },
    /** @param {...string} cells @returns {string} */
    row: (...cells) => "<row>" + cells.join("|") + "</row>",
    /** @param {string} html @returns {string} */
    sheet: (html) => html,
  };
  const list = { projects: [{ id: "PROJ-1", name: "Potholes", stage: "investigating", question_count: 1 }, { id: "PROJ-2", name: "Library", stage: "forming", question_count: 3 }] };
  const plain = /** @type {(list: unknown) => string} the rows' drawing, as the part answers it */ (projectRows(cs, {}, "screen.home", false));
  const html = plain(list);
  assert.ok(html.includes("project:PROJ-1:Potholes") && html.includes("project:PROJ-2:Library"), "each project is a reference opening `project`");
  assert.ok(html.includes("{screen.home.questions.one}") && html.includes("{screen.home.questions.many}"), "the count is said in the screen's own words");
  assert.ok(html.includes("{screen.home.stage.investigating}"), "the stage ladder is worded by the screen's prefix");
  assert.deepEqual(joins, [], "control: with no Join label and no states, no project offers Join");
  const joining = /** @type {(list: unknown) => string} the rows' drawing, as the part answers it */ (projectRows(cs, {}, "screen.projects", false, "act.projectjoin.label.projects", { "PROJ-2": "invited", "PROJ-1": "joined" }));
  assert.ok(joining(list).includes("{screen.projects.stage.forming}"));
  assert.deepEqual(joins, ["projectjoin:act.projectjoin.label.projects:PROJ-2"], "Join is offered on the invited project alone");
});

test("R10: Projects, registered as a screen with its parts, draws each project `projectlist` answers as a row opening `project`", async () => {
  const plane = { projectlist: ok({ projects: [{ id: "PROJ-1", name: "Potholes", stage: "forming", question_count: 2, participation: "joined", mine: { in: true, owner: false } }] }),
    themeread: ok({ themes: [] }), projectdirectory: ok({ projects: [] }), projectrequests: ok({ requests: [] }) };
  const p = await boot({ screens: [projects], plane, path: "/app/projects" });
  const drawn = rows(p);
  assert.equal(drawn.length, 1, "one row for the one project");
  assert.ok(drawn.some((r) => r.includes("Potholes")), "the project is named");
  assert.equal(p.byOp("projectparticipants").length, 0, "control (R98): a row that states its participation is read no further");
});
