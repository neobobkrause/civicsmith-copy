/* people's reads at its interface: R13–R19, and M-P5 (a person read at 50,000 lines within the response budget). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, doc, ANN, OUT, BOSS } from "./fixture.mjs";
import { READ_LIST_MAX, peopleOf } from "../../../src/people/index.mjs";
import { BOUNDS } from "../../../src/connection-grammar/index.mjs";
import { validAt } from "../../../src/civil-time/index.mjs";
import { hasWord, word } from "../../../src/setup-words/index.mjs";
/** @import { People, ClaimArgs } from '../../../src/people/index.mjs' */

/** A column as `PRAGMA table_info` reads it back. @typedef {{ readonly name: string }} ColumnRow */
/** A `SELECT COUNT(*) AS n` row. @typedef {{ readonly n: number }} CountRow */

/* civil-time's own reason for a validity open at the end, at a date: what personAt passes on or fills a key with (R40) */
/** @param {string} from @param {string} at */
const openEnd = (from, at) => {
  const v = validAt({ valid: { from, to: null, precision: "day", zone: "UTC" }, basis: null }, { value: at, precision: "day", zone: "UTC" });
  return typeof v === "object" && "why" in v ? v.why : undefined;
};

/** A validity of its bounds alone, stating no precision or zone.
 *  @param {string | null} from @param {string | null} to @returns {{ from: string | null, to: string | null, precision?: never, zone?: never }} */
const span = (from, to) => ({ from, to });

/** What an answer refuses with: its reason, or undefined when it refuses nothing. @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** A value as an object, its members read by name. @param {unknown} v @returns {object} */
const answered = (v) => { assert.ok(typeof v === "object" && v !== null); return v; };

/* One person on two records joined by a claim, with posts on each. */
/** @param {{ readonly person: (label: string, aliases?: string[]) => string, readonly p: People }} w */
function linked(w) {
  const a = w.person("Dana Kim"), b = w.person("Dana Kim");
  w.p.claimIdentity({ a, b, kind: "same_as", basis: "testimony", note: "same person", by: ANN });
  return { a, b };
}

test("R13 each read answers over the identity cluster as the viewer sees it, stating the cluster and its state, each item naming the member it is held on; an undetermined cluster answers each item with its own member and joins nothing across the not_same_as", () => {
  const w = world();
  const { a, b } = linked(w);
  /** @type {string} */
  const o1 = w.entity("office", "Clerk");
  /** @type {string} */
  const o2 = w.entity("institution", "Harbour Co");
  w.line("holds", a, o1, span("2010-01-01", "2014-12-31"));
  w.line("holds", b, o2, span("2015-01-01", "2019-12-31"));
  const career = w.p.careerOf({ entityId: a, viewer: ANN });
  assert.ok("career" in career);
  assert.equal(career.cluster.state, "linked");
  assert.deepEqual(career.cluster.members, [a, b].sort());
  assert.deepEqual(career.career.map((x) => x.member), [a, b], "each item names the member it is held on");
  /* a not_same_as between them: undetermined, nothing joined */
  w.p.claimIdentity({ a, b, kind: "not_same_as", basis: "testimony", note: "different people", by: OUT });
  const und = w.p.careerOf({ entityId: a, viewer: ANN });
  assert.ok("career" in und);
  assert.equal(und.cluster.state, "undetermined");
  assert.deepEqual(und.career.map((x) => x.member), [a]);
  /** @type {ReadonlyArray<"personAt" | "credentialsOf" | "interestsOf" | "statementsOf">} */
  const reads = ["personAt", "credentialsOf", "interestsOf", "statementsOf"];
  for (const read of reads) {
    const r = w.p[read]({ entityId: b, at: "2016-01-01", viewer: ANN });
    assert.ok("cluster" in r);
    assert.equal(r.cluster.state, "undetermined", read);
  }
  /* a fenced claim does not join for an outsider */
  const w2 = world();
  /** @type {string} */
  const x = w2.person("Eve Fox");
  /** @type {string} */
  const y = w2.person("Eve Fox");
  w2.p.claimIdentity({ a: x, b: y, kind: "same_as", basis: "testimony", note: "n", by: ANN, project: w2.project() });
  /** @type {string} */
  const warden = w2.entity("office", "Port Warden");
  w2.line("holds", y, warden, span("2010-01-01", "2012-01-01"));
  const annCareer = w2.p.careerOf({ entityId: x, viewer: ANN });
  assert.ok("career" in annCareer);
  assert.equal(annCareer.career.length, 1);
  const outCareer = w2.p.careerOf({ entityId: x, viewer: OUT });
  assert.ok("career" in outCareer);
  assert.equal(outCareer.career.length, 0);
});

test("R14 personAt refuses NO_ENTITY and NO_DATE and answers names and life facts valid at the date, posts held then with capacity, the duties binding the person then as obligor, each with validity, grade and citation; an item whose validity does not settle the date is listed undetermined with the reason, never as current", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Gil Ruiz", ["G. Ruiz"]);
  assert.equal(reasonOf(w.p.personAt({ entityId: "", at: "2020-01-01", viewer: ANN })), "NO_ENTITY");
  assert.equal(reasonOf(w.p.personAt({ entityId: p, viewer: ANN })), "NO_DATE");
  assert.deepEqual(w.p.personAt({ entityId: "ENT-2026-8888", at: "2020-01-01", viewer: ANN }), { ok: true, found: false, entity_id: "ENT-2026-8888" });
  const c = w.capture("c");
  w.p.recordPersonFact({ person: p, kind: "locality", value: "Port Ellery", valid: { ...span("2018-01-01", "2022-12-31"), precision: "day", zone: "UTC" }, citation: doc(c), by: ANN });
  w.p.recordPersonFact({ person: p, kind: "locality", value: "Marlow", valid: { ...span("2010-01-01", "2012-12-31"), precision: "day", zone: "UTC" }, citation: doc(c), by: ANN });
  /** @type {string} */
  const office = w.entity("office", "Port Warden");
  const held = w.line("holds", p, office, span("2019-01-01", "2021-06-30"), { capacity: "elected" });
  /** @type {string} */
  const oldPost = w.entity("office", "Old Post");
  w.line("holds", p, oldPost, span("2001-01-01", "2003-01-01"));
  /** @type {string} */
  const openPost = w.entity("office", "Open Post");
  const open = w.line("holds", p, openPost, span("2018-01-01", null));
  /** @type {string} */
  const duty = w.duty(p);
  /** @type {string} */
  const gone = w.duty(p);
  assert.equal(w.duties.withdraw({ dutyId: gone, reason: "the test withdraws it", by: "member:bob" }).ok, true);
  const r = w.p.personAt({ entityId: p, at: "2020-06-01", viewer: ANN });
  assert.ok("names" in r);
  assert.deepEqual(r.names.map((n) => n.name).sort(), ["G. Ruiz", "Gil Ruiz"]);
  assert.deepEqual(r.facts.map((f) => f.value), ["Port Ellery"]);
  for (const f of r.facts) { assert.ok(f.valid && "grade" in f && f.citation); assert.equal(f.member, p); }
  assert.deepEqual(r.posts.map((x) => x.line_id), [held]);
  const post = r.posts[0];
  assert.ok(post);
  assert.equal(post.capacity, "elected");
  assert.ok(post.grade && post.citation && post.valid);
  /* each duty as duties answers it: its in-force answer read member by member */
  assert.ok(r.duties.length >= 1 && r.duties.every((d) => typeof d.in_force === "object" && d.in_force !== null && "state" in d.in_force
    && d.in_force.state === "in_force" && !d.withdrawn && d.obligor === p && d.member === p));
  assert.ok(r.duties.some((d) => d.duty_id === duty));
  assert.ok(!r.duties.some((d) => d.duty_id === gone), "a withdrawn duty binds nothing");
  assert.deepEqual(r.undetermined.map((x) => ("line_id" in x ? x.line_id : undefined)), [open]);
  const item = r.undetermined[0];
  assert.ok(item);
  assert.deepEqual(item.undetermined.why, openEnd("2018-01-01", "2020-06-01"), "R40: an owner's reason passed on exactly as it answers");
  assert.equal(w.p.personAt({ entityId: p, at: "2020-06-01", viewer: null }).ok, false, "fails closed with no viewer");
});

test("R15 careerOf answers every holds line of the cluster in validity order with capacity, title as written (lines' title, null when not stated, never composed), bounds, grade and citation; credentialsOf the educated_at and credentialed_by lines, each credential with its issuer's scheme identifier as entities holds it under a scheme the active profiles name for the issuer's kind, else null with why; interestsOf the owns_interest_in lines and the money where the person is payee of income or a gift or payer of a contribution", () => {
  const w = world();
  const { a, b } = linked(w);
  /** @type {string} */
  const gov = w.entity("office", "Clerk");
  /** @type {string} */
  const co = w.entity("institution", "Harbour Co");
  const l2 = w.line("holds", b, co, span("2015-01-01", "2019-12-31"), { capacity: word("label.linecapacities.officer_or_director"), title: "Vice-President, Harbour Operations" });
  const l1 = w.line("holds", a, gov, span("2010-01-01", "2014-12-31"), { capacity: "elected" });
  /** @type {string} */
  const early = w.entity("institution", "Early Co");
  const l0 = w.line("holds", a, early, span(null, null));
  /** @type {string} */
  const college = w.entity("institution", "Marlow College");
  w.line("educated_at", a, college, span("1990-01-01", "1994-06-01"));
  /* the test profile names `port_ellery_registry` for institutions (jurisdictions R61); none for a movement */
  /** @type {string} */
  const bar = w.entity("institution", "Marlow Bar");
  /** @type {string} */
  const board = w.entity("institution", "Licensing Board");
  /** @type {string} */
  const guild = w.entity("movement", "Pilots' Guild");
  w.identify(bar, "port_ellery_registry", "MR0042");
  const cred = w.line("credentialed_by", b, bar, span("1996-01-01", "2026-12-31"));
  const bare = w.line("credentialed_by", a, board, span("1997-01-01", "2026-12-31"));
  const guilded = w.line("credentialed_by", a, guild, span("1998-01-01", "2026-12-31"));
  const read = w.p.careerOf({ entityId: a, viewer: ANN });
  assert.ok("career" in read);
  const career = read.career;
  assert.deepEqual(career.map((x) => x.line_id), [l1, l2, l0], "validity order, unstated last");
  const [first, second, third] = career;
  assert.ok(first && second && third);
  assert.equal(second.capacity, word("label.linecapacities.officer_or_director"));
  for (const x of career) assert.ok("grade" in x && "citation" in x && "valid" in x && "title" in x);
  assert.equal(second.title, "Vice-President, Harbour Operations", "the title as the line's basis words it");
  assert.deepEqual([first.title, third.title], [null, null], "not stated: null, never composed from the office or capacity");
  const credRead = w.p.credentialsOf({ entityId: a, viewer: ANN });
  assert.ok("credentials" in credRead);
  const creds = credRead.credentials;
  assert.deepEqual(creds.map((x) => x.kind).sort(), ["credentialed_by", "credentialed_by", "credentialed_by", "educated_at"]);
  const held = creds.find((x) => x.line_id === cred);
  assert.ok(held && "issuer_identifier" in held);
  assert.deepEqual(held.issuer_identifier, { scheme: "port_ellery_registry", id: "MR0042", valid: null }, "as entities holds it");
  assert.equal("issuer_identifier_why" in held ? held.issuer_identifier_why : undefined, undefined);
  const none = creds.find((x) => x.line_id === bare);
  assert.ok(none && "issuer_identifier" in none && "issuer_identifier_why" in none && typeof none.issuer_identifier_why === "string");
  assert.equal(none.issuer_identifier, null);
  assert.match(none.issuer_identifier_why, /holds no identifier under port_ellery_registry/);
  const unnamed = creds.find((x) => x.line_id === guilded);
  assert.ok(unnamed && "issuer_identifier" in unnamed && "issuer_identifier_why" in unnamed && typeof unnamed.issuer_identifier_why === "string");
  assert.equal(unnamed.issuer_identifier, null);
  assert.match(unnamed.issuer_identifier_why, /name no identifier scheme for an issuer of kind movement/);
  const educated = creds.find((x) => x.kind === "educated_at");
  assert.ok(educated);
  assert.ok(!("issuer_identifier" in educated));
  /* with no profile active, no scheme is named: null with why, never a guess */
  const w0 = world({ profiles: [] });
  /** @type {string} */
  const p0 = w0.person("Uli Penn");
  /** @type {string} */
  const i0 = w0.entity("institution", "Marlow Bar");
  w0.line("credentialed_by", p0, i0, span("1996-01-01", "2026-12-31"));
  const read0 = w0.p.credentialsOf({ entityId: p0, viewer: ANN });
  assert.ok("credentials" in read0);
  const c0 = read0.credentials[0];
  assert.ok(c0 && "issuer_identifier" in c0 && "issuer_identifier_why" in c0 && typeof c0.issuer_identifier_why === "string");
  assert.equal(c0.issuer_identifier, null);
  assert.match(c0.issuer_identifier_why, /name no identifier scheme/);
  const asOfRead = w.p.credentialsOf({ entityId: a, at: "2000-01-01", viewer: ANN });
  assert.ok("credentials" in asOfRead);
  const asOf = asOfRead.credentials;
  assert.deepEqual(asOf.map((x) => x.line_id).sort(), [cred, bare, guilded].sort());
  const share = w.line("owns_interest_in", a, co, span("2016-01-01", "2016-12-31"));
  const party = (/** @type {string} */ entity) => ({ entity });
  /** @type {string} */
  const inc = w.fact({ kind: "income", from: party(co), to: party(a), amount: "1000.00" });
  /** @type {string} */
  const gift = w.fact({ kind: "gift", from: party(co), to: party(b), amount: "50.00" });
  /** @type {string} */
  const contrib = w.fact({ kind: "contribution", from: party(a), to: party(gov), amount: "200.00" });
  w.fact({ kind: "gift", from: party(a), to: party(co), amount: "9.00" });
  w.fact({ kind: "contribution", from: party(co), to: party(b), amount: "9.00" });
  const i = w.p.interestsOf({ entityId: a, viewer: ANN });
  assert.ok("interests" in i);
  assert.deepEqual(i.interests.map((x) => x.line_id), [share]);
  assert.deepEqual(i.money.map((m) => `${m.fact_id}:${m.side}`).sort(), [`${contrib}:payer`, `${gift}:payee`, `${inc}:payee`].sort());
  for (const m of i.money) assert.ok(m.citation && m.grade, "each cited and graded");
  assert.ok(!("total" in i), word("money.says.facts_total"));
});

test("R16 statementsOf answers each member's statements and acts (decider, signatory, implementer, author) merged in events' order, three-valued: two events whose order the record does not settle are answered as such, never placed", () => {
  const w = world();
  const { a, b } = linked(w);
  /** @type {string} */
  const s1 = w.event("statement", { start: "2020-01-05" }, [{ entity: a, role: "speaker" }]);
  /** @type {string} */
  const d1 = w.event("order", { start: "2020-03-01" }, [{ entity: b, role: "signatory" }]);
  /** @type {string} */
  const d2 = w.event("adoption", { start: "2020-03-01" }, [{ entity: a, role: "decider" }]);
  w.event("meeting", { start: "2020-02-01" }, [{ entity: a, role: "present" }]);
  /** @type {string} */
  const s0 = w.event("communication", { start: "2019-12-01" }, [{ entity: b, role: "sender" }]);
  const r = w.p.statementsOf({ entityId: a, viewer: ANN });
  assert.ok("items" in r);
  const ids = r.items.map((x) => x.event_id);
  assert.equal(ids.length, 4, "the meeting where they were only present is neither a statement nor an act");
  assert.deepEqual(ids.slice(0, 2), [s0, s1]);
  assert.deepEqual(ids.slice(2).sort(), [d1, d2].sort());
  assert.equal(r.order_undetermined.length, 1);
  const pair = r.order_undetermined[0];
  assert.ok(pair);
  assert.deepEqual([pair.a, pair.b].sort(), [d1, d2].sort());
  assert.ok(pair.why);
  const signed = r.items.find((x) => x.event_id === d1);
  assert.ok(signed);
  assert.deepEqual(signed.as, ["signatory"]);
  assert.deepEqual(signed.members, [b]);
});

test("R17 every read bounds each list at 500 items in its stated order with truncated per list by reading one past, and never answers a count of a truncated list as whole", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ivy Lane");
  /** @type {string} */
  const org = w.entity("institution", "Big Co");
  for (let i = 0; i < 501; i++) w.line("holds", p, org, span(`2000-01-${String(1 + (i % 28)).padStart(2, "0")}`, "2030-01-01"));
  const career = w.p.careerOf({ entityId: p, viewer: ANN });
  assert.ok("career" in career);
  assert.equal(career.career.length, READ_LIST_MAX);
  assert.equal(career.truncated, true);
  const at = w.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN });
  assert.ok("posts" in at);
  assert.equal(at.posts.length, READ_LIST_MAX);
  assert.equal(at.truncated.posts, true);
  assert.equal(at.truncated.facts, false);
  const w2 = world();
  /** @type {string} */
  const q = w2.person("Jo Ash");
  for (let i = 0; i < 500; i++) {
    /** @type {string} */
    const office = w2.entity("office", `O${i}`);
    w2.line("holds", q, office, span("2000-01-01", "2030-01-01"));
  }
  const exact = w2.p.careerOf({ entityId: q, viewer: ANN });
  assert.ok("career" in exact);
  assert.equal(exact.career.length, 500);
  assert.equal(exact.truncated, false, "exactly the bound is whole");
});

test("R18 staffingAt answers, for an organisation and its parts at a date, the persons holding a holds line to it then, and beside them each registered roster source's answer with its level, or 'held as a table, not read'; roster rows are never copied into lines", () => {
  const w = world();
  /** @type {string} */
  const dept = w.entity("body", "Works Department");
  /** @type {string} */
  const unit = w.entity("body", "Roads Unit");
  /** @type {string} */
  const other = w.entity("body", "Other");
  w.line("part_of", unit, dept, span("2000-01-01", "2030-01-01"));
  /** @type {string} */
  const p1 = w.person("Kay Orr");
  /** @type {string} */
  const p2 = w.person("Lu Pei");
  /** @type {string} */
  const p3 = w.person("Mo Quin");
  w.line("holds", p1, dept, span("2019-01-01", "2021-01-01"), { capacity: "employee" });
  w.line("holds", p2, unit, span("2018-01-01", "2022-01-01"), { capacity: "employee" });
  w.line("holds", p3, dept, span("2010-01-01", "2011-01-01"));
  w.line("holds", p3, other, span("2019-01-01", "2021-01-01"));
  /* lines' table, counted where it is stored */
  const lineCount = () => {
    /** @type {CountRow | null} */
    const row = w.one(`SELECT COUNT(*) AS n FROM lines`);
    return row?.n;
  };
  const before = lineCount();
  const r = w.p.staffingAt({ organisation: dept, at: "2020-01-01", viewer: ANN });
  assert.equal(r.ok, true);
  assert.ok("staff" in r);
  assert.deepEqual(r.staff.map((s) => s.person).sort(), [p1, p2].sort());
  assert.deepEqual(r.units, [dept, unit]);
  assert.deepEqual(r.rosters, [{ source: null, level: word("people.held_as_a_table_not") }]);
  w.p.registerRosterSource("calculations", /** @param {{ readonly organisation: string }} args */ ({ organisation }) => ({ rows: [{ name: "K. Orr", organisation }] }));
  const r2 = w.p.staffingAt({ organisation: dept, at: "2020-01-01", viewer: ANN });
  assert.equal(r2.ok, true);
  assert.ok("rosters" in r2);
  const roster = r2.rosters[0];
  assert.ok(roster && "level" in roster && "answer" in roster);
  assert.equal(roster.level, "held as a table, read by calculations");
  /* the answer the test's own roster source gave, handed back as it gave it */
  const answer = answered(roster.answer);
  assert.ok("rows" in answer);
  const rows = answered(answer.rows);
  assert.ok("0" in rows);
  const row = answered(rows[0]);
  assert.ok("name" in row);
  assert.deepEqual(row.name, "K. Orr");
  assert.equal(lineCount(), before, "no roster row becomes a line");
  assert.equal(reasonOf(w.p.staffingAt({ organisation: dept, viewer: ANN })), "NO_DATE");
  assert.equal(reasonOf(w.p.staffingAt({ organisation: "ENT-2026-9191", at: "2020-01-01", viewer: ANN })), "NO_SUCH_ENTITY");
});

test("R19 registerRosterSource takes one source per module, refused through membership's listenerRefusal (LISTENER_MALFORMED, LISTENER_DECLARED); sources are asked in the modules' total order; a source that throws is named as failed and the read still answers", () => {
  const w = world();
  /** @type {string} */
  const org = w.entity("body", "Board");
  assert.equal(reasonOf(w.p.registerRosterSource("", () => 1)), "LISTENER_MALFORMED");
  assert.equal(reasonOf(w.p.registerRosterSource("plane", "no")), "LISTENER_MALFORMED");
  assert.equal(w.p.registerRosterSource("plane", () => ({ rows: [] })).ok, true);
  assert.equal(reasonOf(w.p.registerRosterSource("plane", () => ({}))), "LISTENER_DECLARED");
  w.p.registerRosterSource("calculations", () => { throw new Error("sheet unreadable"); });
  const r = w.p.staffingAt({ organisation: org, at: "2020-01-01", viewer: ANN });
  assert.equal(r.ok, true);
  assert.ok("rosters" in r);
  assert.deepEqual(r.rosters.map((x) => x.source), ["calculations", "plane"], "the modules' total order, not registration order");
  const failed = r.rosters[0];
  assert.ok(failed && "failed" in failed && typeof failed.error === "string");
  assert.equal(failed.failed, true);
  assert.match(failed.error, /sheet unreadable/);
});

test("M-P5 a person read at 50,000 lines answers within the response budget (connection-grammar's time budget)", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Nia Vale");
  /** @type {string[]} */
  const orgs = Array.from({ length: 50 }, (_, i) => w.entity("institution", `Org ${i}`));
  const [org0, org1] = orgs;
  assert.ok(org0 && org1);
  /* one holds line and one part_of line recorded through lines, each cloned 25,000 times in SQL with its bound cache
     (50,000 recorded acts would measure the fixture, not the read) */
  const seeds = [w.line("holds", p, org0, span("2000-01-01", "2030-01-01")), w.line("part_of", org1, org0, span("2000-01-01", "2030-01-01"))];
  /** @param {string} t */
  const cols = (t) => {
    /** @type {ColumnRow[]} */
    const info = w.rows(`PRAGMA table_info(${t})`);
    return info.map((c) => c.name).filter((c) => c !== "line_id");
  };
  for (const [k, seed] of seeds.entries()) for (const t of ["lines", "line_bound_cache"])
    w.st.sql.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 25000)
                   INSERT INTO ${t} (line_id, ${cols(t).join(", ")}) SELECT printf('LIN-2026-%d%015d', ${k}, i), ${cols(t).join(", ")}
                   FROM ${t}, n WHERE line_id = ?`, seed);
  /** @type {CountRow | null} */
  const lines = w.one(`SELECT COUNT(*) AS n FROM lines`);
  assert.equal(lines?.n, 50002);
  const t0 = Date.now();
  const r = w.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN });
  const ms = Date.now() - t0;
  assert.equal(r.ok, true);
  assert.ok("posts" in r);
  assert.equal(r.truncated.posts, true);
  assert.ok(ms < BOUNDS.time_budget_ms, `${ms} ms`);
});

test("R14 peopleOf given no services reaches the real modules on the same host (K1563 (1)); personAt reads a holds line stated current through a day (lines R21) as held on or before that day and undetermined after it, and a line whose bound cache is stale as undetermined with its owner's reason, never as current", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ora Penn");
  /** @type {string} */
  const post = w.entity("office", "Harbour Clerk");
  const open = w.line("holds", p, post, span("2018-01-01", null));
  const c = w.capture("current through");
  assert.equal(w.lines.recordCurrentThrough({ lineId: open, day: "2022-12-31", basis: { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } }, by: ANN }).ok, true);
  const plane = peopleOf(w.peopleHost, { record: w.record, membership: w.membership });
  assert.notEqual(plane, w.p, "the plane's own instance");
  const inside = plane.personAt({ entityId: p, at: "2020-06-01", viewer: ANN });
  assert.ok("posts" in inside);
  assert.deepEqual(inside.posts.map((x) => x.line_id), [open], "the real lines, read through the default wiring");
  const current = inside.posts[0];
  assert.ok(current);
  assert.equal(current.current_through, "2022-12-31");
  const after = plane.personAt({ entityId: p, at: "2024-06-01", viewer: ANN });
  assert.ok("posts" in after);
  assert.deepEqual(after.posts, []);
  assert.deepEqual(after.undetermined.map((x) => ("line_id" in x ? x.line_id : undefined)), [open]);
  const ended = after.undetermined[0];
  assert.ok(ended);
  /* civil-time's reason for the open end, read as its sentence */
  const openReason = openEnd("2018-01-01", "2024-06-01");
  assert.ok(typeof openReason === "object");
  assert.deepEqual(ended.undetermined.why, { key: "lines.why.stated_current_through", vars: { why: word(openReason.key, openReason.vars), day: "2022-12-31" } }, "R40: civil-time's reason, read as its sentence in lines' composed key");
  assert.ok(hasWord("lines.why.stated_current_through"));
  /* a stale bound cache (lines R7) */
  /** @type {string} */
  const dock = w.entity("office", "Dock Warden");
  const shut = w.line("holds", p, dock, span("2010-01-01", "2030-01-01"));
  w.st.sql.exec(`UPDATE line_bound_cache SET to_instant='2011-01-01' WHERE line_id=?`, shut);
  const stale = plane.personAt({ entityId: p, at: "2020-06-01", viewer: ANN });
  assert.ok("posts" in stale);
  assert.ok(!stale.posts.some((x) => x.line_id === shut));
  const staleItem = stale.undetermined.find((x) => "line_id" in x && x.line_id === shut);
  assert.ok(staleItem);
  const owned = w.lines.readLine({ lineId: shut, viewer: ANN });
  assert.ok("line" in owned && owned.line);
  const valid = owned.line.valid;
  assert.deepEqual(staleItem.undetermined.why, "why" in valid ? valid.why : undefined,
    "R40: the owner's reason, passed on exactly as lines answers it");
  /* the other services resolve too: candidates (entities), statements (events), interests (money), duties */
  for (const r of [plane.samePersonCandidates({ entityId: p, viewer: ANN }), plane.statementsOf({ entityId: p, viewer: ANN }),
                   plane.interestsOf({ entityId: p, viewer: ANN }), plane.careerOf({ entityId: p, viewer: ANN })]) assert.equal(r.ok, true);
});

test("R39 personAt answers claims: every unwithdrawn identity claim the viewer may see with an end in the cluster it states, same_as, not_same_as and unsure alike, each {claim_id, a, b, kind, grade, why, by, at} as R1 and R2 answer it, ordered by at then claim_id; withdrawIdentityClaim with a listed id leaves the rest; control: a claim made in a project hidden from the viewer is absent and uncounted", () => {
  const w = world();
  /** @type {string} */
  const a = w.person("Dana Kim");
  /** @type {string} */
  const b = w.person("Dana Kim");
  /** @type {string} */
  const c = w.person("Dana Kim");
  /** @type {string} */
  const far = w.person("Other Kim");
  /** @param {string} x @param {string} y @param {string} kind @param {ClaimArgs} [extra] the claim's other arguments */
  const claim = (x, y, kind, extra = {}) => w.p.claimIdentity({ a: x, b: y, kind, basis: "testimony", note: "said so", by: ANN, ...extra });
  const same = claim(a, b, "same_as");
  const unsure = claim(b, c, "unsure", { by: OUT });
  claim(c, far, "same_as");                         /* c is outside the cluster: unsure joins nothing, so this claim is not on it */
  assert.ok("grade" in same && "grade" in unsure);
  const read = (viewer = ANN) => w.p.personAt({ entityId: a, at: "2020-01-01", viewer });
  const r = read();
  assert.ok("claims" in r);
  assert.deepEqual(r.cluster.members, [a, b].sort());
  assert.deepEqual(r.claims.map((x) => x.claim_id), [same.claim_id, unsure.claim_id], "both, each with its id, in the order made");
  assert.equal(r.claims_truncated, false);
  for (const x of r.claims) assert.deepEqual(Object.keys(x).sort(), ["a", "at", "b", "basis", "by", "claim_id", "grade", "kind", "why"]);
  assert.deepEqual(r.claims[0], { claim_id: same.claim_id, a, b, kind: "same_as", basis: "testimony", grade: same.grade, why: same.why, by: ANN, at: same.at },
                   "as claimIdentity answered it (R1, R2)");
  const [first, second] = r.claims;
  assert.ok(first && second);
  assert.deepEqual([second.kind, second.by, second.grade, second.why], ["unsure", OUT, unsure.grade, unsure.why]);
  /* a member names the claim to withdraw from the page itself */
  assert.equal(w.p.withdrawIdentityClaim({ claimId: first.claim_id, reason: "different people", by: ANN }).ok, true);
  const after = read();
  assert.ok("claims" in after);
  assert.deepEqual(after.cluster.members, [a]);
  assert.deepEqual(after.claims.map((x) => x.claim_id), [], "the withdrawn claim is gone and b left the cluster");
  const onB = w.p.personAt({ entityId: b, at: "2020-01-01", viewer: ANN });
  assert.ok("claims" in onB);
  assert.deepEqual(onB.claims.map((x) => x.claim_id), [unsure.claim_id],
                   "only the unsure one is left on b");
  /* an undetermined cluster states its whole component: the not_same_as inside it is listed with the rest */
  const w2 = world();
  /** @type {string[]} */
  const [x, y, z] = ["Q X", "Q Y", "Q Z"].map((n) => w2.person(n));
  assert.ok(x && y && z);
  /** @param {string} p @param {string} q @param {string} kind */
  const t = (p, q, kind) => w2.p.claimIdentity({ a: p, b: q, kind, basis: "testimony", note: "n", by: ANN });
  const xy = t(x, y, "same_as"), yz = t(y, z, "same_as"), apart = t(x, z, "not_same_as");
  assert.ok("grade" in xy && "grade" in yz && "grade" in apart);
  const u = w2.p.personAt({ entityId: x, at: "2020-01-01", viewer: ANN });
  assert.ok("claims" in u);
  assert.equal(u.cluster.state, "undetermined");
  assert.deepEqual(u.claims.map((c) => [c.claim_id, c.kind]), [[xy.claim_id, "same_as"], [yz.claim_id, "same_as"], [apart.claim_id, "not_same_as"]]);
  /* ties in at by claim_id: each claim's at and id are the stored row's text */
  assert.ok(u.claims.every((c, i, l) => {
    if (i === 0) return true;
    const prev = l[i - 1];
    assert.ok(prev && typeof prev.at === "string" && typeof c.at === "string" && typeof prev.claim_id === "string" && typeof c.claim_id === "string");
    return prev.at < c.at || (prev.at === c.at && prev.claim_id < c.claim_id);
  }));
  /* control: a claim made in a project hidden from the viewer is neither listed nor counted */
  const w3 = world();
  /** @type {string} */
  const p = w3.person("Eve Fox");
  /** @type {string} */
  const q = w3.person("Eve Fox");
  /** @type {string} */
  const s = w3.person("Eve Fox");
  const open = w3.p.claimIdentity({ a: p, b: q, kind: "unsure", basis: "testimony", note: "n", by: ANN });
  const fenced = w3.p.claimIdentity({ a: p, b: s, kind: "same_as", basis: "testimony", note: "n", by: ANN, project: w3.project() });
  assert.ok("grade" in open && "grade" in fenced && typeof fenced.claim_id === "string");
  const ann = w3.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN }), out = w3.p.personAt({ entityId: p, at: "2020-01-01", viewer: OUT });
  assert.ok("claims" in ann && "claims" in out);
  assert.deepEqual(ann.claims.map((c) => c.claim_id), [open.claim_id, fenced.claim_id], "control: the participant sees both");
  assert.deepEqual(out.claims.map((c) => c.claim_id), [open.claim_id]);
  assert.equal(out.claims_truncated, false);
  assert.ok(!JSON.stringify(out).includes(fenced.claim_id), "never named");
  /* it writes nothing */
  /** @param {string} tb @returns {unknown[]} the table's rows */
  const rowsOf = (tb) => w3.rows(`SELECT * FROM ${tb} ORDER BY 1`);
  const census = () => JSON.stringify(["identity_claims", "identity_cluster"].map((tb) => rowsOf(tb)));
  const before = census();
  w3.p.personAt({ entityId: p, at: "2020-01-01", viewer: ANN });
  assert.equal(census(), before);
});

test("R39 personAt's claims are bounded at 1,000 (R5's bound) with claims_truncated by reading one past; a claim hidden from the viewer is not counted toward it (control: the participant reads one past)", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ivy Lane");
  /** @type {string} */
  const q = w.person("Ivy Lane");
  const unsure = () => w.p.claimIdentity({ a: p, b: q, kind: "unsure", basis: "testimony", note: "maybe", by: ANN });
  for (let i = 0; i < 1000; i++) assert.equal(unsure().ok, true);
  /** @param {string} viewer */
  const read = (viewer) => {
    const r = w.p.personAt({ entityId: p, at: "2020-01-01", viewer });
    assert.ok("claims" in r);
    return r;
  };
  const whole = read(ANN);
  assert.deepEqual([whole.claims.length, whole.claims_truncated], [1000, false], "exactly the bound is whole");
  w.p.claimIdentity({ a: p, b: q, kind: "unsure", basis: "testimony", note: "hidden", by: ANN, project: w.project() });
  const out = read(OUT), ann = read(ANN);
  assert.deepEqual([out.claims.length, out.claims_truncated], [1000, false], "the hidden claim is not counted");
  assert.deepEqual([ann.claims.length, ann.claims_truncated], [1000, true], "one past the bound is read");
  assert.deepEqual(ann.claims.map((c) => c.claim_id), whole.claims.map((c) => c.claim_id), "the first 1,000 in their order");
});

test("R43 each claim row personAt answers carries basis, as stored and as identityOf serves it, stored basis", () => {
  const w = world();
  const c = w.capture("c");
  /** @type {string} */
  const a = w.person("Bea Roy");
  /** @type {string} */
  const b = w.person("Bea Roy");
  const made = w.p.claimIdentity({ a, b, kind: "same_as", basis: "testimony", note: "I know her", by: ANN });
  /** @type {string} */
  const other = w.person("Bea Roy");
  const named = w.p.claimIdentity({ a, b: other, kind: "unsure", basis: "testimony", note: "maybe", by: OUT });
  assert.equal(made.ok, true);
  assert.ok("grade" in made && typeof made.claim_id === "string" && "grade" in named && typeof named.claim_id === "string");
  const r = w.p.personAt({ entityId: a, at: "2020-01-01", viewer: ANN });
  assert.ok("claims" in r);
  const served = w.p.identityOf({ entityId: a, viewer: ANN });
  assert.ok("links" in served);
  const byId = new Map(r.claims.map((x) => [x.claim_id, x]));
  /** The claim row personAt answers under an id. @param {string | number | bigint | null | undefined} id */
  const rowOf = (id) => { const x = byId.get(id); assert.ok(x); return x; };
  assert.equal(rowOf(made.claim_id).basis, "testimony");
  const theirs = [...served.links, ...served.unsure, ...served.not_same_as].map((x) => [x.claim_id, x.basis]);
  assert.ok(theirs.length >= 1);
  for (const [id, basis] of theirs) assert.equal(rowOf(id).basis, basis, "as identityOf serves it");
  assert.equal(rowOf(named.claim_id).basis, "testimony");
  /** @type {ReadonlyArray<unknown>} */
  const bases = ["identifier", "corroborated_name", "name", "testimony"];
  for (const x of r.claims) assert.ok(bases.includes(x.basis), String(x.claim_id));
});

test("R44 personAt answers the person's withdrawn facts the viewer may see, each marked withdrawn with who, when and why, apart from the facts not withdrawn, which are answered as before; control: a withdrawn fact on a capture the viewer may not see is absent, and an expunged fact is not listed", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Lea Ng");
  const c = w.capture("c"), fenced = w.capture("d", { fenced: true });
  const valid = { from: "1970-01-01", to: "2090-12-31", precision: "day", zone: "UTC" };
  const keep = w.p.recordPersonFact({ person: p, kind: "name", value: "Lea Ng", valid, citation: doc(c), by: ANN });
  const gone = w.p.recordPersonFact({ person: p, kind: "birth", value: "1970-01-01", valid, citation: doc(c), by: ANN });
  const hidden = w.p.recordPersonFact({ person: p, kind: "locality", value: "Dock", valid, citation: doc(fenced), by: ANN });
  const addr = w.p.recordPersonFact({ person: p, kind: "address", value: "2 Dock Rd", valid, citation: doc(c), by: ANN });
  /** The id of a fact recordPersonFact recorded (R9). @param {object | null} f @returns {string} */
  const idOf = (f) => { assert.ok(f && "fact_id" in f && typeof f.fact_id === "string"); return f.fact_id; };
  const keepId = idOf(keep), goneId = idOf(gone), hiddenId = idOf(hidden), addrId = idOf(addr);
  /** @type {Array<[string, string]>} */
  const withdrawals = [[goneId, "misread the year"], [hiddenId, "wrong"], [addrId, "old"]];
  for (const [f, why] of withdrawals) assert.equal(w.p.withdrawPersonFact({ factId: f, reason: why, by: ANN }).ok, true);
  /** @param {string} viewer */
  const read = (viewer) => {
    const r = w.p.personAt({ entityId: p, at: "2024-01-01", viewer });
    assert.ok("withdrawn_facts" in r);
    return r;
  };
  const ann = read(ANN), out = read(OUT);
  assert.deepEqual(ann.facts.map((f) => f.fact_id), [keepId], "the facts not withdrawn are answered as before");
  assert.deepEqual(ann.withdrawn_facts.map((f) => f.fact_id).sort(), [goneId, hiddenId, addrId].sort());
  const row = ann.withdrawn_facts.find((f) => f.fact_id === goneId);
  assert.ok(row && row.withdrawn);
  assert.equal(row.withdrawn.by, ANN);
  assert.equal(row.withdrawn.reason, "misread the year");
  assert.ok(row.withdrawn.at);
  assert.equal(row.kind, "birth");
  const address = ann.withdrawn_facts.find((f) => f.fact_id === addrId);
  assert.ok(address);
  assert.equal(address.publishable, false);
  assert.equal(ann.truncated.withdrawn_facts, false);
  assert.deepEqual(out.withdrawn_facts.map((f) => f.fact_id).sort(), [goneId, addrId].sort(), "control: the fenced capture's fact is absent");
  assert.ok(!JSON.stringify(out).includes(hiddenId));
  /* an expunged fact is removed, not listed */
  assert.equal(w.p.expunge({ id: goneId, ground: "unlawful", reason: "x", by: BOSS }).ok, true);
  assert.ok(!read(ANN).withdrawn_facts.some((f) => f.fact_id === goneId));
});
