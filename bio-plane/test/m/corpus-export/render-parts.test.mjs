/* corpus-export — a rendering past RENDER_MAX records of a source is continued by part, and says so in its own body (R10,
   R14; fix round 6 G22, K4571). Driven through the op arm `exportrender`, over the real owners, with one record more than
   the bound. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { rich, ANN } from "./rich.mjs";
import { must, bodyOf, ftmBody, ocel2Body, popoloBody, ocdsBody, fdpBody } from "./expect.mjs";
import { corpusExportOps, FORMATS, RENDER_MAX } from "../../../src/corpus-export/index.mjs";
/** @import { CorpusExport } from '../../../src/corpus-export/index.mjs' */
/** @import { Body } from '../../../src/corpus-export/render.mjs' */

const TOTAL = RENDER_MAX + 1;

/** A source a part reads, by the name `crowded` keeps its ids under. @typedef {"events" | "entities" | "facts"} Source */

/* One world holding TOTAL events, TOTAL persons and TOTAL money facts, each the real owner's act. `source` is each source's
   record ids in the order a part reads them (id order), as the store holds them: events, entities (the persons, the board
   they are paid by and the world's own) and money facts. */
function crowded() {
  const w = rich();
  const open = w.capture("minutes");
  /** @type {unknown[]} */
  const events = [], persons = [], facts = [];
  const board = w.entity("institution", "Harbour Board", { sector: "government" });
  const master = w.entity("office", "Harbour Master");
  for (let i = 0; i < TOTAL; i++) {
    events.push(w.eventOn(open, "meeting"));
    persons.push(w.person(`Person ${i}`));
    facts.push(w.factOn(open, { from: { entity: board, as_written: "Harbour Board" }, to: { entity: persons[i], as_written: `Person ${i}` } }));
  }
  /* a membership whose person is the last entity (part 2) and whose post and organization are in part 1 */
  const late = must(persons.at(-1), "the last person");
  const holds = w.line("holds", late, master, { from: "2020-01-01" });
  w.line("post_in", master, board, {});
  /** @param {string} table @param {string} col @returns {unknown[]} */
  const ids = (table, col) => w.rows(`SELECT ${col} AS id FROM ${table} ORDER BY ${col}`).map((r) => r.id);
  return { w, late, master, board, holds, source: { events: ids("events", "event_id"), entities: ids("entities", "entity_id"), facts: ids("money_facts", "fact_id") },
           events: new Set(events), persons: new Set(persons), facts: new Set(facts) };
}
/** @param {{readonly ce: CorpusExport}} w @param {string} format @param {string | null} n */
const part = (w, format, n) => corpusExportOps(w.ce, (k) => (k === "format" ? format : k === "viewer" ? ANN : k === "part" ? n : null)).exportrender();
/* The items a rendering holds of the record kind the crowded world made 5,001 of. */
/** @param {string} format @param {Body} body @param {ReadonlySet<unknown>} ids @returns {Array<{readonly [field: string]: unknown}>} */
const mine = (format, body, ids) => {
  /** @type {ReadonlyArray<{readonly [field: string]: unknown}>} */
  const all = format === "ocel2" ? ocel2Body(body).events : format === "popolo" ? popoloBody(body).persons : format === "ocds" ? ocdsBody(body).releases
    : format === "fdp" ? fdpBody(body).resources[0].data : ftmBody(body).entities;
  const key = format === "fdp" ? "fact_id" : "id";
  return all.filter((x) => ids.has(x[key]));
};
/** @param {string} format @param {Body} body @returns {string | undefined} */
const noteOf = (format, body) => body[format === "fdp" ? "description" : "note"];

test("R10 R14 a rendering of RENDER_MAX + 1 records of a source: the first part states it is part 1 and names the next, the next part holds the last record, in every format", () => {
  const c = crowded();
  /* the source each format reads, and which of its records the format renders as its own items */
  /** @type {{[format: string]: [Source, ReadonlySet<unknown>]}} */
  const reads = { "ftm-event": ["events", c.events], ocel2: ["events", c.events], popolo: ["entities", c.persons],
                  "ftm-people": ["entities", c.persons], ftm: ["facts", c.facts], ocds: ["facts", c.facts], fdp: ["facts", c.facts] };
  for (const format of FORMATS) {
    const [name, only] = must(reads[format], format);
    const order = c.source[name];
    const own = new Set(order.filter((id) => only.has(id)));
    /** @param {unknown[]} ids */
    const want = (ids) => ids.filter((id) => own.has(id));
    const first = part(c.w, format, null);
    assert.ok(first.ok, format);
    /* an entity a line names is rendered in the part that names it too (by id, one entity): ftm-people's late person */
    /** @param {unknown[]} ids */
    const named = (ids) => ids.filter((id) => !(format === "ftm-people" && id === c.late));
    const a = named(mine(format, first.rendering, own).map((x) => x.id ?? x.fact_id));
    assert.deepEqual(a, named(want(order.slice(0, RENDER_MAX))), `${format}: the first part holds the first RENDER_MAX of the source`);
    assert.equal(a.includes(order.at(-1)) && own.has(order.at(-1)), false, `${format}: the last record is not in the first part`);
    const note = noteOf(format, first.rendering);
    assert.equal(typeof note, "string", `${format}: the first part's own body states the cut`);
    assert.match(must(note), /\b1\b/, `${format}: it says it is part 1`);
    assert.match(must(note), /\b2\b/, `${format}: it names the next part`);
    assert.deepEqual([first.part, first.next, first.truncated], [1, 2, true], format);
    const second = part(c.w, format, "2");
    assert.ok(second.ok, format);
    const b = named(mine(format, second.rendering, own).map((x) => x.id ?? x.fact_id));
    assert.deepEqual(b, named(want(order.slice(RENDER_MAX))), `${format}: part 2 holds the rest of the source, its last record among it`);
    assert.ok(b.length > 0 && b.at(-1) === named([...own].sort()).at(-1), `${format}: the last record of its kind is in part 2`);
    assert.equal(typeof noteOf(format, second.rendering), "string", `${format}: the last part says it is the last`);
    assert.deepEqual([second.part, second.next, second.truncated], [2, null, false], format);
    assert.deepEqual([...a, ...b].sort(), named([...own].sort()), `${format}: the two parts hold every record once`);
    if (format === "popolo") {
      /* a reference to a record in another part is resolved by id: the membership of a part-2 person is whole, and once */
      const m = [first, second].flatMap((r) => popoloBody(bodyOf(r)).memberships).filter((x) => x.id === c.holds);
      assert.equal(m.length, 1, "the membership appears in exactly one part");
      const [one] = m;
      assert.deepEqual([one?.person_id, one?.post_id, one?.organization_id], [c.late, c.master, c.board]);
      assert.equal(must(popoloBody(first.rendering).posts.find((x) => x.id === c.master), "the post").organization_id, c.board);
    }
  }
});

test("R10 R14 a rendering within the bound is whole and carries no cut: part 1, no next, no note; a part that is not a whole number is refused", () => {
  const w = rich();
  const open = w.capture("minutes");
  w.eventOn(open, "meeting");
  for (const format of ["ftm-event", "fdp"]) {
    const r = part(w, format, null);
    assert.deepEqual([r.ok, r.part, r.next, r.truncated], [true, 1, null, false], format);
    assert.equal(noteOf(format, bodyOf(r)), undefined, `${format}: nothing cut, nothing said`);
  }
  for (const bad of ["0", "-1", "1.5", "x"]) {
    const r = part(w, "ftm-event", bad);
    assert.deepEqual([r.ok, r.reason], [false, "EXPORT_PART_MALFORMED"], bad);
  }
});
