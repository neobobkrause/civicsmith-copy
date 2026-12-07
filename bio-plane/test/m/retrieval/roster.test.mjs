/* retrieval's bundle roster and gated whole-bundle reads (R63–R67): `listBundles` (`op=list`), `buildIndex`
   (`op=index`), `readImage`/`readFile` (`op=image`, `op=file`), their four routes, and the figures registered with
   record-core. Each is driven at the module's interface, over every kind of viewer: a machine credential, the founder,
   a member who may see a project, one who may not, an unrecognised stamp and none at all. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE } from "./fixture.mjs";
import { retrievalOf, retrievalRoutes, RETRIEVAL_COUNT_KEYS } from "../../../src/retrieval/index.mjs";
import { routeFinding } from "../../../src/provenance-routes/index.mjs";
import { hiddenBundles, viewerPredicate } from "../../../src/membership/index.mjs";
/** @import { ListedBundle, Viewer, Cell } from "../../../src/retrieval/index.mjs" */
/** @import { InlineFile, BlobFile, BundleImage, SqlValue, Refusal } from "../../../src/record-core/index.mjs" */
/** @import { RouteFinding, RouteMark } from "../../../src/provenance-routes/index.mjs" */
/** @import { SqlRow } from "../../../src/membership/index.mjs" */
/** @typedef {import("./fixture.mjs").World} World */
/** A roster page. @typedef {{bundles: ListedBundle[], limit: number, cursor: Cell, total: SqlValue | undefined}} Page */

/** The bare array a roster answers with no limit. @param {ListedBundle[] | Page} a */
const bare = (a) => {
  if (!Array.isArray(a)) assert.fail("the bare array");
  return a;
};
/** The page a roster answers with a limit. @param {ListedBundle[] | Page} a @returns {Page} */
const paged = (a) => {
  if (Array.isArray(a)) assert.fail("a page");
  return a;
};
/** A value the test goes on to read a member of (null or undefined throws as that read throws).
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  return v;
};
/** A row's route, as the test reads its members. @param {SqlValue | RouteFinding | undefined} v @returns {RouteFinding} */
const routeIn = (v) => {
  if (typeof v !== "object" || v === null || v instanceof Uint8Array || v instanceof ArrayBuffer) throw new TypeError("not a route");
  return v;
};
/** A value the test goes on to use as text. @param {unknown} v @returns {string} */
const asText = (v) => {
  if (typeof v !== "string") assert.fail("a text value");
  return v;
};
/** A registration refused. @param {{ok: true, module: string, keys: string[]} | Refusal} a */
const refused = (a) => {
  if (a.ok) assert.fail("the registration is refused");
  return a;
};
/** A route mark row's columns, as `routeFinding` reads them. @param {SqlRow | null} m @returns {RouteMark | null} */
const markOf = (m) => (m ? { seq: m.seq, at: m.at, by: m.by, finding: m.finding, state_at: m.state_at, register_state: m.register_state,
                             undetermined: m.undetermined, documents_n: m.documents_n } : null);
/** A file's inline text, as `.text` reads it. @param {InlineFile | BlobFile | null} f */
const textOf = (f) => {
  if (f === null) throw new TypeError("Cannot read properties of null (reading 'text')");
  return "text" in f ? f.text : undefined;
};

const ROW_KEYS = ["bundle_id", "bundle_sha", "current_state", "last_updated", "object_type", "project", "route", "title"];
const INDEX_KEYS = ["current_state", "id", "last_updated", "object_type", "sha256", "title"];
const VIEWERS = [MACHINE, "admin", V("ann"), V("vera"), "member:nobody", "garbage", "", null, undefined];

/* A record with information bundles (one marked twice, one once, one never), an inquiry, and a project only `ann` may
   see. The marks are rows of provenance-routes' `provenance_route_marks` (its R8), written in its columns as its R4
   appends them; the table is the one the fixture's provenance-routes migrated. */
function roster() {
  const w = world();
  for (const id of ["INFO-2026-0001-a", "INFO-2026-0002-b", "INFO-2026-0003-c"])
    w.doc(id, {}, { files: [{ path: "n.md", text: `notes of ${id}` }] });
  w.doc("INQ-2026-0001-q", { object_type: "inquiry", schema: "inquiry@1" });
  const proj = w.project("Hidden", "ann");
  /** @param {string} id @param {number} seq @param {string} finding @param {{at?: string, reg?: string, und?: number, n?: number}} [extra] */
  const mark = (id, seq, finding, extra = {}) => w.st.sql.exec(
    `INSERT INTO provenance_route_marks (bundle_id, seq, at, by, finding, state_at, register_state, undetermined,
       documents_n, documents) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    id, seq, extra.at || `2026-09-27T0${seq}:00:00Z`, "member:ann", finding, "collected", extra.reg || "readable",
    extra.und ?? 1, extra.n ?? 2, "[]");
  mark("INFO-2026-0001-a", 1, "PRESENT", { und: 0 });
  mark("INFO-2026-0001-a", 2, "LOOKED_INDETERMINATE", { und: 1, n: 3 });
  mark("INFO-2026-0002-b", 1, "PRESENT", { und: 0, n: 1 });
  return { w, r: w.retrieval, proj };
}

/* The ids R43 passes for `viewer`, read from the one gate itself. */
/** @param {World} w @param {Viewer} viewer */
const passes = (w, viewer) => {
  const g = viewerPredicate(viewer);
  return w.rows(`SELECT b.bundle_id FROM bundles b WHERE (${g.sql}) ORDER BY b.bundle_id`, ...g.args).map((x) => x.bundle_id);
};

test("R63: listBundles answers exactly the bundles membership's viewerPredicate passes, in bundle_id order, each {bundle_id, object_type, current_state, title, last_updated, bundle_sha, route}; an absent or unrecognised viewer gets an empty answer, never an unfiltered one", () => {
  const { w, r, proj } = roster();
  const all = w.rows(`SELECT bundle_id FROM bundles ORDER BY bundle_id`).map((x) => x.bundle_id);
  for (const viewer of VIEWERS) {
    const got = r.listBundles({ viewer });
    assert.ok(Array.isArray(got), String(viewer));
    assert.deepEqual(got.map((b) => b.bundle_id), passes(w, viewer), String(viewer));
    for (const b of got) assert.deepEqual(Object.keys(b).sort(), ROW_KEYS);
  }
  assert.deepEqual(bare(r.listBundles({ viewer: MACHINE })).map((b) => b.bundle_id), all);
  assert.ok(bare(r.listBundles({ viewer: V("ann") })).some((b) => b.bundle_id === proj));
  assert.ok(!bare(r.listBundles({ viewer: V("vera") })).some((b) => b.bundle_id === proj), "hidden answers as absent");
  for (const viewer of [null, undefined, "", "garbage"]) assert.deepEqual(r.listBundles({ viewer }), [], String(viewer));
  assert.deepEqual(r.listBundles(), []);
  /* Each row's columns are the bundle's own. */
  for (const b of bare(r.listBundles({ viewer: MACHINE }))) {
    const own = w.row(`SELECT bundle_id, object_type, current_state, title, last_updated, bundle_sha,
                              COALESCE(project, '') AS project FROM bundles WHERE bundle_id=?`, b.bundle_id);
    const { route, ...rest } = b;
    assert.deepEqual(rest, own);
  }
});

test("R93: each row listBundles answers carries the bundle's project, the empty text for a project-less bundle, in the same statement; no row gains a project its viewer could not already see, and no other field changes", () => {
  const { w, r, proj } = roster();
  w.doc("INFO-2026-0004-p", { project: proj });
  /** @param {unknown} id */
  const stored = (id) => present(w.row(`SELECT project FROM bundles WHERE bundle_id=?`, id)).project;
  assert.equal(stored("INFO-2026-0004-p"), proj, "the fixture files the question in the project");
  assert.equal(stored("INFO-2026-0001-a") ?? null, null, "a project-less bundle stores no project");
  /* Each visible row carries what its bundle stores, and the empty text where nothing is stored. */
  for (const viewer of VIEWERS) {
    const rows = bare(r.listBundles({ viewer }));
    assert.deepEqual(rows.map((b) => b.bundle_id), passes(w, viewer), String(viewer));
    for (const b of rows) assert.equal(b.project, stored(b.bundle_id) ?? "", `${viewer} ${b.bundle_id}`);
  }
  const ann = Object.fromEntries(bare(r.listBundles({ viewer: V("ann") })).map((b) => [String(b.bundle_id), b.project]));
  assert.equal(ann["INFO-2026-0004-p"], proj, "a member who may see the project sees its question's project");
  assert.equal(ann["INFO-2026-0001-a"], "", "the empty text for a project-less bundle");
  /* The paged arm carries the same field. */
  const page = paged(r.listBundles({ viewer: V("ann"), limit: 100 })).bundles;
  assert.deepEqual(page.map((b) => b.project), bare(r.listBundles({ viewer: V("ann") })).map((b) => b.project));
  /* Control: a viewer who may not see the project is not answered its question, nor the project's name on any row. */
  const vera = bare(r.listBundles({ viewer: V("vera") }));
  assert.ok(!vera.some((b) => b.bundle_id === "INFO-2026-0004-p"), "the question is hidden from vera");
  assert.ok(!vera.some((b) => b.project === proj), "no row names the hidden project to a viewer who cannot see it");
});

test("R63: route is provenance-routes' routeFinding(object_type, mark) over the bundle's standing route mark (its highest seq, provenance-routes R8), null mark when none; the mark's own columns are never on the row", () => {
  const { w, r } = roster();
  /** @param {unknown} id */
  const standing = (id) => {
    const m = w.row(`SELECT seq, at, by, finding, state_at, register_state, undetermined, documents_n
                       FROM provenance_route_marks WHERE bundle_id=? ORDER BY seq DESC LIMIT 1`, id);
    return m ? { seq: m.seq, at: m.at, by: m.by, finding: m.finding, state_at: m.state_at,
                 register_state: m.register_state, undetermined: m.undetermined, documents_n: m.documents_n } : null;
  };
  const rows = bare(r.listBundles({ viewer: MACHINE }));
  for (const b of rows) {
    assert.deepEqual(b.route, routeFinding(b.object_type, standing(b.bundle_id)), String(b.bundle_id));
    for (const k of Object.keys(b)) assert.ok(!k.startsWith("route_"), k);
  }
  const by = Object.fromEntries(rows.map((b) => [String(b.bundle_id), b.route]));
  assert.equal(routeIn(by["INFO-2026-0001-a"]).finding, "LOOKED_INDETERMINATE", "the highest seq stands");
  assert.equal(routeIn(by["INFO-2026-0002-b"]).finding, "PRESENT");
  assert.equal(routeIn(by["INFO-2026-0003-c"]).finding, "NEVER_LOOKED", "no mark: the question never asked");
  assert.equal(routeIn(by["INQ-2026-0001-q"]).applies, false, "not information: a route does not apply");
  /* The paged arm carries the same rows. */
  assert.deepEqual(paged(r.listBundles({ viewer: MACHINE, limit: 100 })).bundles, rows);
});

test("R63: against the real provenance-routes module, a mark its provenanceRouteAssess appends is the route listBundles answers; negative controls: the superseded mark, another bundle's mark and an unknown finding are not answered as the standing one", () => {
  const { w, r } = roster();
  /** @param {string} id @param {Viewer} [viewer] */
  const routeOf = (id, viewer = MACHINE) => routeIn(present(bare(r.listBundles({ viewer })).find((b) => b.bundle_id === id)).route);
  /* Before: no mark, the question never asked. */
  assert.equal(routeOf("INFO-2026-0003-c").finding, "NEVER_LOOKED");
  /* provenance-routes' own act (its R4): no register is a route that cannot be shown, recorded as a standing mark. */
  const a = w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0003-c", author: "member:ann", viewer: MACHINE });
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal(a.appended, true);
  const m = w.row(`SELECT seq, at, by, finding, state_at, register_state, undetermined, documents_n
                     FROM provenance_route_marks WHERE bundle_id=? ORDER BY seq DESC LIMIT 1`, "INFO-2026-0003-c");
  const want = routeFinding("information", markOf(m));
  for (const viewer of [MACHINE, V("ann"), V("vera")]) assert.deepEqual(routeOf("INFO-2026-0003-c", viewer), want, viewer);
  assert.equal(want.finding, "LOOKED_INDETERMINATE");
  assert.equal(want.register, "absent");
  assert.deepEqual(present(paged(r.listBundles({ viewer: MACHINE, limit: 50 })).bundles.find((b) => b.bundle_id === "INFO-2026-0003-c")).route, want);
  /* Negative control 1: the superseded mark (seq 1) is not the standing one, and the route differs from it. */
  const first = w.row(`SELECT seq, at, by, finding, state_at, register_state, undetermined, documents_n
                         FROM provenance_route_marks WHERE bundle_id='INFO-2026-0001-a' AND seq=1`);
  assert.notDeepEqual(routeOf("INFO-2026-0001-a"), routeFinding("information", markOf(first)));
  /* Negative control 2: the route is not a constant of the finding: a different mark gives a different route. */
  assert.notDeepEqual(routeOf("INFO-2026-0001-a"), routeOf("INFO-2026-0003-c"));
  /* Negative control 3: a finding provenance-routes' vocabulary does not hold is answered as its `routeFinding` answers
     it (`means` null), never mapped onto a known finding. */
  w.st.sql.exec(`INSERT INTO provenance_route_marks (bundle_id, seq, at, by, finding, state_at, register_state, undetermined,
                   documents_n, documents) VALUES (?,?,?,?,?,?,?,?,?,?)`,
    "INFO-2026-0002-b", 9, "2026-09-27T09:00:00Z", "member:ann", "NOT_A_FINDING", "collected", "readable", 0, 1, "[]");
  const odd = routeOf("INFO-2026-0002-b");
  assert.equal(odd.finding, "NOT_A_FINDING");
  assert.equal(odd.means, null);
  assert.equal(odd.seq, 9);
  /* A hidden bundle's mark rides on no answer. */
  const proj = bare(r.listBundles({ viewer: V("ann") })).find((b) => b.object_type === "project");
  assert.ok(proj && !bare(r.listBundles({ viewer: V("vera") })).some((b) => b.bundle_id === proj.bundle_id));
});

test("R63: type is matched in its canonical form (a legacy alias finds its canonical rows), state exactly, after keeps the ids after it, and the filters combine with the gate", () => {
  const { r, proj } = roster();
  /** @param {{type?: string | null, state?: string | null, after?: string | null, limit?: unknown, viewer?: Viewer}} f */
  const ids = (f) => bare(r.listBundles({ viewer: MACHINE, ...f })).map((b) => b.bundle_id);
  assert.deepEqual(ids({ type: "information" }), ["INFO-2026-0001-a", "INFO-2026-0002-b", "INFO-2026-0003-c"]);
  for (const alias of ["inquiry", "focus", "problem"]) assert.deepEqual(ids({ type: alias }), ["INQ-2026-0001-q"], alias);
  assert.deepEqual(ids({ type: "project" }), [proj]);
  assert.deepEqual(r.listBundles({ viewer: V("vera"), type: "project" }), []);
  assert.deepEqual(ids({ state: "forming" }), [proj]);
  assert.deepEqual(ids({ state: "Forming" }), [], "state is matched exactly");
  assert.deepEqual(ids({ after: "INFO-2026-0002-b", type: "information" }), ["INFO-2026-0003-c"]);
  assert.deepEqual(ids({ after: "INFO-2026-0001-a" }), ids({}).filter((x) => asText(x) > "INFO-2026-0001-a"));
  assert.deepEqual(ids({ type: "information", state: "collected", after: "INFO-2026-0001-a" }), ["INFO-2026-0002-b", "INFO-2026-0003-c"]);
});

test("R63: with no limit, or one that is not a positive number, the answer is the bare array of every row, uncapped; with a limit, at most min(5000, floor(limit)) rows as {bundles, limit, cursor, total}, cursor the last id when the page is full, total the bundles the viewer passes", () => {
  const { w, r } = roster();
  for (let i = 4; i <= 9; i++) w.doc(`INFO-2026-000${i}-x`);
  const every = bare(r.listBundles({ viewer: MACHINE }));
  for (const limit of [undefined, null, "", "0", 0, -3, "abc", NaN, "-1"])
    assert.deepEqual(r.listBundles({ viewer: MACHINE, limit }), every, String(limit));
  const p1 = paged(r.listBundles({ viewer: MACHINE, limit: "4.9" }));
  assert.deepEqual(Object.keys(p1).sort(), ["bundles", "cursor", "limit", "total"]);
  assert.equal(p1.limit, 4);
  assert.deepEqual(p1.bundles, every.slice(0, 4));
  const firstCursor = p1.cursor;   /* the cursor as answered, before the assertion below narrows it */
  assert.equal(p1.cursor, present(every[3]).bundle_id);
  assert.equal(p1.total, every.length);
  /* Walking the cursor reaches every row; the last, short page has no cursor. */
  const walked = [...p1.bundles];
  let cur = firstCursor;
  while (cur) { const p = paged(r.listBundles({ viewer: MACHINE, limit: 4, after: asText(cur) })); walked.push(...p.bundles); cur = p.cursor;
                assert.equal(p.total, every.length, "total counts the viewer's bundles, not what is left"); }
  assert.deepEqual(walked, every);
  const big = paged(r.listBundles({ viewer: MACHINE, limit: 100000 }));
  assert.equal(big.limit, 5000, "the bound applied is published");
  assert.deepEqual([big.bundles.length, big.cursor], [every.length, null]);
  /* total through the gate: a viewer who may not see the project is never told it exists. */
  for (const viewer of VIEWERS) {
    const p = paged(r.listBundles({ viewer, limit: 2 }));
    assert.equal(p.total, passes(w, viewer).length, String(viewer));
    assert.deepEqual(p.bundles.map((b) => b.bundle_id), passes(w, viewer).slice(0, 2));
  }
});

test("R63, R64: neither read writes anything", () => {
  const { w, r } = roster();
  const snap = () => JSON.stringify(["bundles", "provenance_route_marks", "bundle_projection", "bundles_fts", "selections"]
    .map((t) => w.rows(`SELECT * FROM ${t}`)));
  const before = snap();
  r.listBundles({ viewer: MACHINE }); r.listBundles({ viewer: V("vera"), limit: 2 }); r.buildIndex({ viewer: MACHINE });
  assert.equal(snap(), before);
});

test("R64: buildIndex answers {generated, version: 2, bundles}, generated the instant of the answer, bundles every bundle R63's gate passes in id order, each {id, object_type, current_state, title, last_updated, sha256} with sha256 its bundle_sha and no locator; an absent viewer gets no bundle", () => {
  const { w, r, proj } = roster();
  for (const viewer of VIEWERS) {
    const t0 = Date.now();
    const ix = r.buildIndex({ viewer });
    const t1 = Date.now();
    assert.deepEqual(Object.keys(ix).sort(), ["bundles", "generated", "version"]);
    assert.equal(ix.version, 2);
    assert.match(ix.generated, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.ok(Date.parse(ix.generated) >= t0 && Date.parse(ix.generated) <= t1, "the instant of the answer");
    assert.deepEqual(ix.bundles.map((b) => b.id), passes(w, viewer), String(viewer));
    for (const b of ix.bundles) {
      assert.deepEqual(Object.keys(b).sort(), INDEX_KEYS);
      const own = present(w.row(`SELECT object_type, current_state, title, last_updated, bundle_sha FROM bundles WHERE bundle_id=?`, b.id));
      assert.deepEqual(b, { id: b.id, object_type: own.object_type, current_state: own.current_state, title: own.title,
                            last_updated: own.last_updated, sha256: own.bundle_sha });
    }
  }
  assert.ok(r.buildIndex({ viewer: V("ann") }).bundles.some((b) => b.id === proj));
  assert.ok(!r.buildIndex({ viewer: V("vera") }).bundles.some((b) => b.id === proj));
  assert.deepEqual(r.buildIndex().bundles, []);
  assert.deepEqual(r.buildIndex({ viewer: null }).bundles, []);
});

test("R65: readImage and readFile answer record-core's readImage(id) and readFile(id, path) only when membership's inSight(id, viewer) is true; otherwise null, exactly as for an absent bundle, an absent viewer seeing nothing", () => {
  const { w, r, proj } = roster();
  const ids = [...w.rows(`SELECT bundle_id FROM bundles`).map((x) => asText(x.bundle_id)), "INFO-2026-0099-z", "", null];
  for (const viewer of VIEWERS) for (const id of ids) {
    const sees = !!id && !!viewer && w.membership.inSight(id, viewer) === true;
    const img = r.readImage({ id, viewer });
    const file = r.readFile({ id, path: "bundle.md", viewer });
    if (sees) {
      assert.deepEqual(img, w.record.readImage(id), `${viewer} ${id}`);
      assert.deepEqual(file, w.record.readFile(id, "bundle.md"), `${viewer} ${id}`);
    } else {
      assert.equal(img, null, `${viewer} ${id}`);
      assert.equal(file, null, `${viewer} ${id}`);
    }
  }
  /* Hidden answers exactly as absent. */
  /** @type {[BundleImage | null, InlineFile | BlobFile | null]} */
  const hidden = [r.readImage({ id: proj, viewer: V("vera") }), r.readFile({ id: proj, path: "bundle.md", viewer: V("vera") })];
  /** @type {[BundleImage | null, InlineFile | BlobFile | null]} */
  const absent = [r.readImage({ id: "PROJ-2026-0999-z", viewer: V("vera") }), r.readFile({ id: "PROJ-2026-0999-z", path: "bundle.md", viewer: V("vera") })];
  assert.deepEqual(hidden, absent);
  assert.notEqual(r.readImage({ id: proj, viewer: V("ann") }), null);
  /* A file the bundle does not hold is record-core's null. */
  assert.equal(r.readFile({ id: "INFO-2026-0001-a", path: "nope.md", viewer: MACHINE }), null);
  assert.equal(textOf(r.readFile({ id: "INFO-2026-0001-a", path: "n.md", viewer: V("vera") })), "notes of INFO-2026-0001-a");
  assert.equal(r.readImage({ id: "INFO-2026-0001-a" }), null);
  assert.equal(r.readFile({ id: "INFO-2026-0001-a", path: "n.md" }), null);
});

test("R66: retrievalRoutes holds list (type, state, after — absent or empty: none —, limit, viewer), index (viewer), image (id, viewer) and file (id, path, viewer), each answering exactly what the service answers for those parameters", () => {
  const { r } = roster();
  /** @param {string} qs */
  const routes = (qs) => retrievalRoutes(r, new URL(`http://x/?${qs}`), null);
  for (const viewer of [MACHINE, V("ann"), V("vera"), "garbage"]) {
    const v = encodeURIComponent(viewer);
    assert.deepEqual(routes(`viewer=${v}`).list(), r.listBundles({ viewer }));
    assert.deepEqual(routes(`viewer=${v}&after=`).list(), r.listBundles({ viewer }), "an empty after is none");
    assert.deepEqual(routes(`viewer=${v}&type=focus&state=collected`).list(), r.listBundles({ viewer, type: "focus", state: "collected" }));
    assert.deepEqual(routes(`viewer=${v}&after=INFO-2026-0002-b&limit=2`).list(), r.listBundles({ viewer, after: "INFO-2026-0002-b", limit: 2 }));
    const ix = routes(`viewer=${v}`).index();
    assert.deepEqual(ix.bundles, r.buildIndex({ viewer }).bundles);
    assert.deepEqual(routes(`id=INFO-2026-0001-a&viewer=${v}`).image(), r.readImage({ id: "INFO-2026-0001-a", viewer }));
    assert.deepEqual(routes(`id=INFO-2026-0001-a&path=n.md&viewer=${v}`).file(), r.readFile({ id: "INFO-2026-0001-a", path: "n.md", viewer }));
  }
  /* No viewer stamp: nothing. */
  assert.deepEqual(routes("").list(), []);
  assert.deepEqual(routes("limit=3").list(), { bundles: [], limit: 3, cursor: null, total: 0 });
  assert.deepEqual(routes("").index().bundles, []);
  assert.equal(routes("id=INFO-2026-0001-a").image(), null);
  assert.equal(routes("id=INFO-2026-0001-a&path=n.md").file(), null);
});

test("R67: retrieval registers R60's counts(hid) once at start through record-core's registerCounts under indexed, selections and selectionItems, so record-core's counts answer them as retrieval's counts does, for every kind of viewer", async () => {
  const { w, r, proj } = roster();
  assert.deepEqual([...RETRIEVAL_COUNT_KEYS], ["indexed", "selections", "selectionItems"]);
  await r.selectionCreate({ owner: "o", viewer: V("ann"), ids: ["INFO-2026-0001-a", proj] });
  await r.selectionCreate({ owner: "o", viewer: MACHINE, q: "" });
  for (const viewer of VIEWERS) {
    const hid = viewer === undefined ? null : hiddenBundles(viewer);
    const mine = r.counts(hid), theirs = w.record.counts(hid);
    for (const k of RETRIEVAL_COUNT_KEYS) assert.equal(theirs[k], Object.entries(mine).find(([n]) => n === k)?.[1], `${viewer} ${k}`);
  }
  assert.ok(Number(w.record.counts(hiddenBundles(V("vera"))).selectionItems) < Number(w.record.counts(null).selectionItems), "the subtraction is retrieval's");
  /* Once: the factory answers the same instance and registers nothing more; another module cannot report these keys. */
  assert.equal(retrievalOf(w.host), r);
  const again = refused(w.record.registerCounts("retrieval", ["other"], () => ({ other: 1 })));
  assert.equal(again.reason, "COUNTS_DECLARED");
  for (const k of RETRIEVAL_COUNT_KEYS) {
    const clash = refused(w.record.registerCounts("someone-else", [k], () => ({ [k]: 1 })));
    assert.deepEqual([clash.reason, clash.heldBy], ["COUNTS_DECLARED", "retrieval"], k);
  }
});
