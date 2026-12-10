/* content R57 (T51; K4259): the transcriptions of one document, listed (`op=transcriptions`). Driven through the ops map as the
   door calls it, with the control plane's stamps in the query and the fields in the body. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { contentOps, CONTENT_OP_NAMES, DECLARED_OPS } from "../../../src/content/ops.mjs";

const DOC = "INFO-2026-0001-a";

function setup() {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]);
  w.read(a.sha, { pageCount: 4 });
  w.inquiry("INQ-2026-0001-q");
  w.doc("INFO-2026-0002-other", [w.cap("b")]);
  w.read(w.cap("b").sha, { pageCount: 2 });
  /** @param {number} page @param {{bundleId?: unknown, extent?: unknown, text?: unknown, transcriber?: unknown, viewer?: unknown, at?: unknown}} [o] */
  const tr = (page, o = {}) => w.content.transcribe({ bundleId: DOC, extent: { kind: "pdf-page", page }, text: `page ${page} typed`,
    transcriber: V("ty"), viewer: V("ty"), ...o });
  /** A typing the test reads back, narrowed to it; a refusal fails the test. @param {number} page */
  const typed = (page) => {
    const r = tr(page);
    if ("code" in r || !("chain_says" in r)) assert.fail(`expected a typing, got the refusal ${JSON.stringify(r)}`);
    return r;
  };
  /* the door's call: the stamps in the query, the fields in the body */
  /** @param {{readonly [field: string]: unknown} | null} body @param {string} [viewer] */
  const ask = (body, viewer = V("ty")) => {
    const url = new URL(`http://x/?op=transcriptions&viewer=${encodeURIComponent(viewer ?? "")}`);
    return contentOps(w.content, url, body).transcriptions();
  };
  /** The listing the door answers, narrowed to it; a refusal fails the test.
   *  @param {{readonly [field: string]: unknown} | null} body @param {string} [viewer] */
  const listed = (body, viewer) => listing(ask(body, viewer));
  /** The refusal the door answers, narrowed to it; a listing fails the test.
   *  @param {{readonly [field: string]: unknown} | null} body @param {string} [viewer] */
  const refusedAsk = (body, viewer) => {
    const r = ask(body, viewer);
    if (!("ok" in r) || !("reason" in r) || !("detail" in r)) assert.fail(`expected a refusal, got ${JSON.stringify(r)}`);
    return r;
  };
  return { w, a, tr, typed, ask, listed, refusedAsk };
}

/* The door's arms answer `object` (ops.mjs' ContentOps); each answer is narrowed here by the members the test reads. */
/** A listing: its members as `transcriptionsOf` answers them; any other answer fails the test. @param {object} r */
const listing = (r) => {
  if (!("ok" in r) || !("transcriptions" in r) || !("truncated" in r) || !("cursor" in r) || !("limit" in r))
    assert.fail(`expected a listing, got ${JSON.stringify(r)}`);
  return r;
};
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** One listed typing, its members as the listing gives them; any other value fails the test. @param {unknown} x */
const typing = (x) => {
  if (x === null || typeof x !== "object" || !("content_id" in x) || !("bundle_id" in x) || !("capture_sha" in x)
      || !("extent_kind" in x) || !("extent" in x) || !("ref" in x) || !("transcriber" in x) || !("at" in x)
      || !("text_sha256" in x) || !("attestations" in x))
    assert.fail(`expected a listed typing, got ${JSON.stringify(x)}`);
  return x;
};
/** A listing's typings. @param {{transcriptions: unknown}} r */
const rowsOf = (r) => {
  if (!isList(r.transcriptions)) assert.fail(`expected a list of typings, got ${JSON.stringify(r.transcriptions)}`);
  return r.transcriptions.map(typing);
};

/** @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const present = (v, what) => {
  if (v == null) assert.fail(`expected ${what}, got ${v}`);
  return v;
};

test("R57 a typed document lists its typings with their attestations, the text left to op=transcription", () => {
  const { typed, w, ask } = setup();
  const t1 = typed(1), t0 = typed(0);
  assert.equal(w.content.transcriptionAttest({ contentId: t1.content_id, attestor: V("zed"), viewer: V("zed"),
    at: "2026-09-28T00:00:00Z", note: "Compared with the scan." }).ok, true);
  assert.equal(w.content.transcriptionAttest({ contentId: t1.content_id, attestor: V("amy"), viewer: V("amy"),
    at: "2026-09-27T00:00:00Z", note: "Read it twice." }).ok, true);
  const answer = ask({ bundleId: DOC });
  assert.equal("ok" in answer && answer.ok, true, JSON.stringify(answer));
  const r = listing(answer);
  assert.deepEqual(rowsOf(r).map((x) => x.content_id), [t0.content_id, t1.content_id].sort());
  const row = present(rowsOf(r).find((x) => x.content_id === t1.content_id), "the typing of page 1");
  assert.deepEqual(Object.keys(row).sort(), ["attestations", "bundle_id", "capture_sha", "content_id", "extent", "extent_kind",
    "at", "ref", "text_sha256", "transcriber"].sort());
  assert.deepEqual([row.bundle_id, row.capture_sha, row.extent_kind, row.extent, row.ref, row.transcriber, row.at, row.text_sha256],
    [DOC, t1.capture_sha, "pdf-page", t1.extent, t1.ref, V("ty"), present(w.row(`SELECT at FROM transcriptions WHERE content_id=?`, t1.content_id), "the row").at, t1.text_sha256]);
  assert.deepEqual(row.attestations, [{ attestor: V("amy"), at: "2026-09-27T00:00:00Z", counts: true },
                                     { attestor: V("zed"), at: "2026-09-28T00:00:00Z", counts: true }]);
  assert.deepEqual(present(rowsOf(r).find((x) => x.content_id === t0.content_id), "the typing of page 0").attestations, []);
  assert.deepEqual([r.truncated, r.cursor], [false, null]);
  assert.equal(JSON.stringify(r).includes("typed"), false, "the typed text is not listed");
});

test("R57 a typing attested by its own typist is listed with counts false, as op=transcription reads it", () => {
  const { typed, w, listed } = setup();
  const t = typed(2);
  w.st.sql.exec(`INSERT INTO transcription_attestations (content_id,bundle_id,attestor,at,note) VALUES (?,?,?,?,?)`,
    t.content_id, DOC, V("ty"), "2026-09-29T00:00:00Z", "own");
  const row = present(rowsOf(listed({ bundleId: DOC }))[0], "the one typing");
  assert.deepEqual(row.attestations, [{ attestor: V("ty"), at: "2026-09-29T00:00:00Z", counts: false }]);
  const read = w.content.transcriptionRead({ id: t.content_id, viewer: V("ty") });
  if ("code" in read || !("attestations" in read)) assert.fail(`expected the transcription, got ${JSON.stringify(read)}`);
  assert.deepEqual(row.attestations, read
    .attestations.map(({ attestor, at, counts }) => ({ attestor, at, counts })));
});

test("R57 a document nothing has typed lists no typings, and another document's typings are not listed", () => {
  const { tr, listed } = setup();
  assert.deepEqual(listed({ bundleId: "INFO-2026-0002-other" }).transcriptions, []);
  tr(0);
  assert.deepEqual(listed({ bundleId: "INFO-2026-0002-other" }).transcriptions, []);
  assert.equal(listed({ bundleId: "INFO-2026-0002-other" }).ok, true);
});

test("R57 an unseen document answers as an absent one", () => {
  const { tr, w, listed, refusedAsk } = setup();
  tr(1);
  const absent = refusedAsk({ bundleId: "INFO-2026-0404-none" });
  const unseen = refusedAsk({ bundleId: DOC }, "nobody");
  assert.equal(absent.ok, false);
  assert.equal(absent.reason, "NO_SUCH_BUNDLE");
  if (!("target" in unseen)) assert.fail(`expected the target named, got ${JSON.stringify(unseen)}`);
  assert.deepEqual(unseen, { ...absent, target: unseen.target, detail: unseen.detail });
  assert.equal(unseen.reason, "NO_SUCH_BUNDLE");
  assert.equal(refusedAsk({ bundleId: DOC }, "").reason, "NO_SUCH_BUNDLE");
  assert.equal(listed({ bundleId: DOC }, V("ty")).ok, true, "the control: the same call by a member who sees it lists");
  assert.equal(w.count("transcriptions"), 1);
});

test("R57 refusals: no document named, a thing that is not a document", () => {
  const { refusedAsk } = setup();
  assert.equal(refusedAsk({}).reason, "NO_TARGET");
  assert.equal(refusedAsk(null).reason, "NO_TARGET");
  assert.equal(refusedAsk({ bundleId: "  " }).reason, "NO_TARGET");
  const inq = refusedAsk({ bundleId: "INQ-2026-0001-q" });
  assert.deepEqual([inq.ok, inq.reason], [false, "NOT_A_DOCUMENT"]);
  assert.ok(inq.detail);
});

test("R57 a page is bounded by limit, ordered by content id, and its cursor reads the next page to the end", () => {
  const { typed, listed } = setup();
  const ids = [0, 1, 2, 3].map((p) => typed(p).content_id).sort();
  const p1 = listed({ bundleId: DOC, limit: 3 });
  assert.deepEqual(rowsOf(p1).map((x) => x.content_id), ids.slice(0, 3));
  assert.deepEqual([p1.truncated, p1.cursor, p1.limit], [true, ids[2], 3]);
  const p2 = listed({ bundleId: DOC, limit: 3, after: p1.cursor });
  assert.deepEqual(rowsOf(p2).map((x) => x.content_id), ids.slice(3));
  assert.deepEqual([p2.truncated, p2.cursor], [false, null]);
  assert.equal(listed({ bundleId: DOC, limit: 4 }).truncated, false, "exactly a page is not truncated");
  assert.equal(listed({ bundleId: DOC, limit: 0 }).limit, 50, "a limit that is not a positive number is the default");
  assert.equal(listed({ bundleId: DOC, limit: 100000 }).limit, 200, "clamped to the maximum");
  assert.equal(rowsOf(listed({ bundleId: DOC, after: ids[3] })).length, 0);
});

test("R57 the op is declared: one row, a read, requiring the document", () => {
  assert.ok(CONTENT_OP_NAMES.includes("transcriptions"));
  const d = DECLARED_OPS.transcriptions;
  assert.deepEqual([d.mutating, d.weight, d.fields.requires], [false, "read", ["bundleId"]]);
  assert.deepEqual(d.fields.accepts, ["bundleId", "limit", "after"]);
  assert.deepEqual(d.classes, DECLARED_OPS.transcriptionattest.classes.concat("probe"));
});
