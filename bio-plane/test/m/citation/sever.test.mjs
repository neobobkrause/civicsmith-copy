/* citation: `sever` and `reinstate` (R4) and their fixed weight (R7), at the module's interface. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, STAMP, projMd } from "./fixture.mjs";
import { CITE_CHECKS, CITE_LOG_SAMPLE, EDGE_NOTE_MAX, EDGE_REASON_MAX } from "../../../src/citation/index.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { INLINE_MAX } from "../../../src/promotion/index.mjs";
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { MoveAnswer, MoveArgs } from "../../../src/citation/index.mjs" */

const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };

async function setup() {
  const w = world();
  for (const n of [1, 2, 3]) w.info(`INFO-2026-000${n}`, { captured: false });
  w.inquiry("INQ-2026-0001");
  const p = w.project();
  const h = await w.select(["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"]);
  assert.equal(w.cit.cite({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, note: "first reason" }).ok, true);
  return { w, p, h };
}
/* The entries of a document's `references` (each a map); `references` not a list fails the test, as reading it would. */
/** @param {CitationWorld} w @param {string} p */
const references = (w, p) => {
  const refs = w.fm(p)?.references;
  if (!Array.isArray(refs)) assert.fail(`${p}'s references: ${JSON.stringify(refs)}`);
  return refs;
};
/** @param {CitationWorld} w @param {string} p @param {string} t */
const edge = (w, p, t) => references(w, p).flatMap((e) => (e !== null && typeof e === "object" && !Array.isArray(e) ? [e] : [])).find((e) => e.target === t);
/* An act that must refuse: its answer, narrowed to the refusals; one that moved fails the test, as reading its refusal's
   fields would. */
/** @param {MoveAnswer} r */
const refused = (r) => { if (r.ok !== false) assert.fail(`not refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/* An act that must move: its answer, narrowed to the move's; anything else fails the test, as reading its fields would. */
/** @param {MoveAnswer} r */
const moved = (r) => { if (r.ok !== true || !("why" in r)) assert.fail(`not moved: ${JSON.stringify(r).slice(0, 300)}`); return r; };


test("R4: sever moves only the status of each member's cites edge to severed, keeping target and rel, and appends the reason to the note with the act and time", async () => {
  const { w, p, h } = await setup();
  const answer = w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the wrong edition" });
  assert.equal(answer.ok, true, JSON.stringify(answer).slice(0, 300));
  const r = moved(answer);
  for (const t of ["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"])
    assert.deepEqual(edge(w, p, t), { rel: "cites", target: t, status: "severed",
                                       note: `first reason | Severed ${STAMP}: the wrong edition` });
  assert.deepEqual([r.severed, r.why, r.from, r.to, r.weight], [["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"],
    "the wrong edition", ["confirmed", "proposed"], "severed", "refuse"]);
  assert.equal("reason" in r, false, "the member's prose is `why`, never `reason`");
  const head = w.record.head(p);
  if (!head) assert.fail(`${p} is held`);
  assert.deepEqual(Object.keys(r).sort(), ["bundleSha", "drift", "from", "gate", "handle", "moved", "ok", "project", "rowVersion",
    "severed", "to", "weight", "why"].sort());
  assert.deepEqual([r.bundleSha, r.rowVersion, r.moved], [head.bundleSha, head.rowVersion, false]);
  assert.equal(w.fm(p)?.last_updated, STAMP);
  assert.equal(w.md(p).split("## Session Log\n\n")[1]?.split("\n").slice(3, 6).join("\n") + "\n",
    `### Session ${STAMP} | Severed 3 citations | member:ann\nTrigger: selection ${h}\n`
    + `Changes: cites edges to INFO-2026-0001, INFO-2026-0002, INQ-2026-0001 moved to 'severed'. Reason: the wrong edition.\n`);
});

test("R4: reinstate moves severed edges back to confirmed with its own reason; a reinstate of a non-retired target passes", async () => {
  const { w, p, h } = await setup();
  w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" });
  const answer = w.cit.reinstate({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "the edition was right" });
  assert.equal(answer.ok, true);
  const r = moved(answer);
  assert.deepEqual([r.reinstated, r.from, r.to, r.why], [["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"], ["severed"], "confirmed", "the edition was right"]);
  assert.deepEqual(edge(w, p, "INFO-2026-0001"), { rel: "cites", target: "INFO-2026-0001", status: "confirmed",
    note: `first reason | Severed ${STAMP}: cut | Reinstated ${STAMP}: the edition was right` });
  assert.match(w.md(p), /\| Reinstated 3 citations \| member:ann\n/);
});

test("R4: a proposed edge may be severed, an entry with no note line gains one, and the note is bounded at 480 characters, the oldest dropped", async () => {
  const w = world();
  w.info("INFO-2026-0001", { captured: false });
  w.info("INFO-2026-0002", { captured: false });
  const long = "o".repeat(470);
  const p = w.project("Held", "ann", { extra: [] });
  w.revise(p, w.md(p).replace("references: []", `references:\n  - rel: cites\n    target: INFO-2026-0001\n    status: proposed\n    note: "${long}"\n  - rel: cites\n    target: INFO-2026-0002\n    status: confirmed`));
  const h = await w.select(["INFO-2026-0001", "INFO-2026-0002"]);
  const r = w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "no longer relied on" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const full = `${long} | Severed ${STAMP}: no longer relied on`;
  assert.equal(EDGE_NOTE_MAX, 480);
  assert.equal(edge(w, p, "INFO-2026-0001")?.note, full.slice(full.length - EDGE_NOTE_MAX));
  assert.equal(edge(w, p, "INFO-2026-0001")?.status, "severed");
  assert.equal(edge(w, p, "INFO-2026-0002")?.note, `Severed ${STAMP}: no longer relied on`);
});

test("R4, R15: the refusals in order — the selection, NO_SUCH_PROJECT (absent or unseen alike), NOT_A_PROJECT (neither a case nor, since T47, a question), the actor joined, NO_REASON, BAD_REASON", async () => {
  const { w, p, h } = await setup();
  /* D54's negative controls: projects an administrator sees whole, one set discoverable and a hidden one it is invited to. */
  const disc = w.project("Open door", "ann", { visibility: "discoverable" });
  const invited = w.project("Invited", "ann");
  assert.equal(w.membership.projectInvite({ projectId: invited, handle: "adm", by: "ann" }).ok, true);
  /** @type {("sever" | "reinstate")[]} */
  const acts = ["sever", "reinstate"];
  for (const act of acts) {
    assert.equal(refused(w.cit[act]({ project: p, handle: "sel-000000000000000000000000", viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "" })).reason, "NO_SUCH_SELECTION");
    const hv = await w.select(["INFO-2026-0001"], { viewer: V("vera"), owner: "v" });
    const unseen = refused(w.cit[act]({ project: p, handle: hv, viewer: V("vera"), owner: "v", identity: V("vera"), reason: "" }));
    const absent = w.cit[act]({ project: "PROJ-2026-0000-x", handle: hv, viewer: V("vera"), owner: "v", identity: V("vera"), reason: "" });
    /* Each answer but its project: the unseen one and the absent one alike. */
    /** @type {unknown} */
    const unseenElse = { ...unseen, project: 0 };
    /** @type {unknown} */
    const absentElse = { ...absent, project: 0 };
    assert.deepEqual([unseen.reason, unseenElse], ["NO_SUCH_PROJECT", absentElse]);
    assert.deepEqual(unseen, noSuchProject(p), "membership's one answer (its R78)");
    const onInfo = refused(w.cit[act]({ project: "INFO-2026-0003", handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "" }));
    if (!("got" in onInfo)) assert.fail(`${act}: ${JSON.stringify(onInfo)}`);
    assert.deepEqual([onInfo.reason, onInfo.got], ["NOT_A_PROJECT", "information"]);
    /* R15: a question is no longer NOT_A_PROJECT; the call goes on to its reason. */
    assert.equal(refused(w.cit[act]({ project: "INQ-2026-0001", handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "" })).reason, "NO_REASON");
    const ha = await w.select(["INFO-2026-0001"], { viewer: V("adm"), owner: "a" });
    /* D54: an administrator neither invited nor joined to the hidden project sees it at EXISTENCE only: membership's
       existence answer (its R77, with the owners' handles), before position; seen whole, it is refused by position. */
    const snap = w.snapshot();
    const adm = refused(w.cit[act]({ project: p, handle: ha, viewer: V("adm"), owner: "a", identity: V("adm"), reason: "" }));
    assert.deepEqual(adm, w.membership.existenceAct(p, V("adm")), `${act}: membership's one answer`);
    if (!adm) assert.fail(`${act}: membership's existence answer`);
    assert.deepEqual([adm.reason, adm.owners], ["PROJECT_SEEN_NOT_A_PARTICIPANT", ["ann"]]);
    assert.deepEqual(w.snapshot(), snap, `${act} at EXISTENCE writes nothing`);
    for (const at of [disc, invited]) {
      const seen = refused(w.cit[act]({ project: at, handle: ha, viewer: V("adm"), owner: "a", identity: V("adm"), reason: "" }));
      if (!("act" in seen)) assert.fail(`${act}: ${JSON.stringify(seen)}`);
      assert.deepEqual([seen.reason, seen.act], ["PROJECT_ACT_NOT_A_PARTICIPANT", act], at);
    }
    for (const reason of ["", "   ", null, undefined])
      assert.equal(refused(reason === undefined ? w.cit[act]({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity })
                                                : w.cit[act]({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason })).reason, "NO_REASON");
    for (const reason of ["x".repeat(EDGE_REASON_MAX + 1), 'a"b', "a\\b", "a\nb"])
      assert.equal(refused(w.cit[act]({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason })).reason, "BAD_REASON");
  }
  assert.equal(EDGE_REASON_MAX, 160);
  assert.equal(w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "r".repeat(EDGE_REASON_MAX) }).ok, true);
});

test("R4: EMPTY_SELECTION, then NOT_INFORMATION for a member neither information nor an inquiry, the whole call refused", async () => {
  const { w, p } = await setup();
  /* An enumeration of ids that name nothing resolves to no members without moving (a purged member would move it,
     which weight refuse answers first, SET_MOVED). */
  const none = await w.select(["INFO-2026-9999"]);
  const e = refused(w.cit.sever({ project: p, handle: none, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" }));
  if (!("handle" in e) || !("project" in e)) assert.fail(JSON.stringify(e));
  assert.deepEqual([e.reason, e.handle, e.project], ["EMPTY_SELECTION", none, p]);
  assert.equal(refused(w.cit.reinstate({ project: p, handle: none, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" })).reason, "EMPTY_SELECTION");
  const p2 = w.project("Other");
  const mixed = await w.select(["INFO-2026-0001", p2]);
  const r = refused(w.cit.sever({ project: p, handle: mixed, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" }));
  if (!("offenders" in r) || !("citable" in r)) assert.fail(JSON.stringify(r));
  assert.deepEqual([r.reason, r.offenders, r.citable], ["NOT_INFORMATION", [p2], ["information", "inquiry"]]);
  assert.equal(edge(w, p, "INFO-2026-0001")?.status, "confirmed");
});

test("R4, R5, R11: reinstating a member R5 answers true is RETIRED_NOT_CITABLE (C-33.39), naming every retired member; severing it is allowed", async () => {
  const { w, p, h } = await setup();
  assert.equal(w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" }).ok, true);
  w.revise("INFO-2026-0002", w.md("INFO-2026-0002").replace("current_state: collected", "current_state: verified"));
  w.revise("INFO-2026-0002", w.md("INFO-2026-0002").replace("current_state: verified", "current_state: retired"));
  assert.equal(w.cit.retiredNotCitable("INFO-2026-0002"), true);
  const h2 = await w.select(["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"]);
  const r = refused(w.cit.reinstate({ project: p, handle: h2, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "back" }));
  if (!("offenders" in r)) assert.fail(JSON.stringify(r));
  assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.offenders],
    [false, "RETIRED_NOT_CITABLE", "RETIRED_NOT_CITABLE", "C-33.39", CITE_CHECKS.RETIRED_NOT_CITABLE.translation, ["INFO-2026-0002"]]);
  if (typeof r.detail !== "string") assert.fail(JSON.stringify(r));
  assert.match(r.detail, /re-collect the source as a new record and cite that/, "the member reads record (N458)");
  assert.doesNotMatch(r.detail, /\bbundle\b(?!\.md)/);
  assert.equal(edge(w, p, "INFO-2026-0001")?.status, "severed", "the whole call refused");
  /* Withdrawing reliance on a retired item is the direction the rule wants: a confirmed edge to it is severed. */
  const p2 = w.project("Older case");
  w.revise(p2, w.md(p2).replace("references: []", "references:\n  - rel: cites\n    target: INFO-2026-0002\n    status: confirmed\n    note: \"\""));
  const only = await w.select(["INFO-2026-0002"]);
  assert.equal(w.cit.sever({ project: p2, handle: only, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "retired" }).ok, true);
  assert.equal(edge(w, p2, "INFO-2026-0002")?.status, "severed");
});

test("R4: every member's edge must be in the source state — NOT_CITED to sever, NOT_SEVERED to reinstate — naming the offenders, the whole call refused", async () => {
  const { w, p, h } = await setup();
  const withUncited = await w.select(["INFO-2026-0003", "INFO-2026-0001"]);
  const nc = refused(w.cit.sever({ project: p, handle: withUncited, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" }));
  if (!("offenders" in nc)) assert.fail(JSON.stringify(nc));
  assert.deepEqual([nc.reason, nc.offenders], ["NOT_CITED", ["INFO-2026-0003"]]);
  assert.equal(edge(w, p, "INFO-2026-0001")?.status, "confirmed");
  const ns = refused(w.cit.reinstate({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" }));
  if (!("offenders" in ns)) assert.fail(JSON.stringify(ns));
  assert.deepEqual([ns.reason, ns.offenders], ["NOT_SEVERED", ["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"]]);
  w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" });
  const again = refused(w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "again" }));
  if (!("offenders" in again)) assert.fail(JSON.stringify(again));
  assert.deepEqual(again.offenders, ["INFO-2026-0001", "INFO-2026-0002", "INQ-2026-0001"]);
});

test("R4: NO_BUNDLE_MD, UNPARSEABLE_FRONTMATTER and UNSPLICEABLE_REFERENCES", async () => {
  const { w, p, h } = await setup();
  assert.equal(refused(w.withDocument(p, null).sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" })).reason, "NO_BUNDLE_MD");
  assert.equal(refused(w.withDocument(p, "not a document").sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" })).reason, "UNPARSEABLE_FRONTMATTER");
  /* A target the block carries twice: the splice would move two entries for one change, so it declines to guess. */
  const twice = w.md(p).replace("references:\n", "references:\n  - rel: cites\n    target: INFO-2026-0001\n    status: confirmed\n    note: \"\"\n");
  assert.equal(refused(w.withDocument(p, twice).sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" })).reason, "UNSPLICEABLE_REFERENCES");
  assert.equal(references(w, p).every((e) => e !== null && typeof e === "object" && !Array.isArray(e) && e.status === "confirmed"), true);
});

test("R4: CITATION_TOO_LARGE when the appended reasons would pass 1 MiB, nothing written", async () => {
  const w = world();
  w.info("INFO-2026-0001", { captured: false });
  const base = projMd("Big").length;
  const p = w.project("Big", "ann", { body: "\n" + "z".repeat(INLINE_MAX - base - 400) + "\n" });
  const h = await w.select(["INFO-2026-0001"]);
  assert.equal(w.cit.cite({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }).ok, true);
  const before = w.md(p);
  const r = refused(w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "r".repeat(EDGE_REASON_MAX) }));
  if (!("limit" in r) || !("bytes" in r) || typeof r.bytes !== "number") assert.fail(JSON.stringify(r).slice(0, 300));
  assert.deepEqual([r.ok, r.reason, r.limit], [false, "CITATION_TOO_LARGE", INLINE_MAX]);
  assert.ok(r.bytes > INLINE_MAX);
  assert.equal(w.md(p), before);
});

test("R4: the Session Log entry names at most 20 ids and counts the rest", async () => {
  const w = world();
  /** @type {string[]} */
  const ids = [];
  for (let i = 1; i <= 22; i++) { const id = `INFO-2026-${String(i).padStart(4, "0")}`; w.info(id, { captured: false }); ids.push(id); }
  const p = w.project();
  const h = await w.select(ids);
  w.cit.cite({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity });
  w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "all" });
  assert.match(w.md(p), new RegExp(`Changes: cites edges to ${ids.slice(0, CITE_LOG_SAMPLE).join(", ")}, and 2 more moved to 'severed'\\. Reason: all\\.\\n`));
});

test("R7: sever and reinstate are refuse whatever the caller sends: a moved selection is SET_MOVED and nothing moves", async () => {
  const { w, p, h } = await setup();
  w.revise("INFO-2026-0001", w.md("INFO-2026-0001").replace('title: "Document INFO-2026-0001"', 'title: "Moved"'));
  /* The caller's weight, sent beside the act's own fields (no field of the act names it). */
  /** @type {MoveArgs & {weight: string}} */
  const sent = { project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", weight: "report" };
  const r = refused(w.cit.sever(sent));
  assert.deepEqual([r.ok, r.reason], [false, "SET_MOVED"]);
  assert.equal(edge(w, p, "INFO-2026-0001")?.status, "confirmed");
  const r2 = refused(w.cit.reinstate(sent));
  assert.equal(r2.reason, "SET_MOVED");
});
