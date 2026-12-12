/* store-assembly R100, R97 (were plane R10, R9; K861 (2)): the assembly's own stats sight, registered as `store-assembly`
   through record-core's R65. It is the one
   source behind `op=stats` and purge's proof: the caller's sight over hidden bundles and hidden runs, the three figures
   no owner reports (`refs`, read from `connections`' export, its R61; `textIndexOk`, `extraction`'s boolean, only on a deep read or purge's proof;
   `observationsNonLead`), and the spread of every module's registered figures (record-core R63). Each owner's figures are
   its own, registered under its name by the composition root (`assemble.mjs`, `registerOwnersCounts`). It writes nothing. */
import { recordOf, RecordCore } from "../record-core/index.mjs";
import { hiddenBundles, membershipOf, Membership } from "../membership/index.mjs";
import { projectRosterOf, ProjectRoster } from "../project-roster/index.mjs";
import { hiddenRuns } from "../ai-runs/index.mjs";
import { extractionOf } from "../extraction/index.mjs";
import { connectionsOf } from "../connections/index.mjs";
import { runProductionsOf, RunProductions } from "../run-productions/index.mjs";
import { inquiryOf, Inquiry } from "../inquiry/index.mjs";
import { basisVersionsOf, BasisVersions } from "../basis-versions/index.mjs";
import { observationLogOf, ObservationLog } from "../observation-log/index.mjs";

/** @import { RecordContext, Hid, RecordCoreOps, Figures, Row } from "../record-core/index.mjs" */
/** @import { InquiryHost } from "../inquiry/index.mjs" */
/** @import { RunProductionsHost } from "../run-productions/index.mjs" */
/** @import { BasisVersionsHost } from "../basis-versions/index.mjs" */
/** The storage's SQL as this module reads it: its one count of the log's rows (`count(*) c`), a row as record-core
 *  states one (so a host that states its SQL as its providers do is taken).
 *  @typedef {{readonly exec: (query: string, ...bindings: unknown[]) => Iterable<Row>}} CountSql */
/** The Durable Object's state the stats sight reads its owners' instances over: each owner's stated host, for every
 *  owner that states one as one kind, and the storage's SQL it counts the log's rows with.
 *  @typedef {{readonly storage: {readonly sql: CountSql}} & RecordContext & InquiryHost & RunProductionsHost & BasisVersionsHost} StatsHost */
/** One owner's figure source: its name, its figure names and its counts on `ctx` through the caller's sight.
 *  @typedef {readonly [string, readonly string[], (ctx: StatsHost, hid: Hid | null) => {readonly [figure: string]: number | null | undefined}]} OwnerCounts */

/** @param v */
const unstated = (v) => v;
/** The count a row of this module's own query (`count(*) c`) holds, read where the query's answer is decoded: SQLite
 *  answers a count as a number. @param {Row} row @returns {number} */
const countOf = (row) => /** @type {number} */ (row.c);

/* The name the stats source is registered under: this module's (it was `plane` while plane held the composition). */
/** @type {string} */
export const STATS_SOURCE = "store-assembly";

/* R100 (K861 (1)): each owner's exported figure source, registered by the assembly under its owner's name, in the order
   `op=stats` has answered its keys since plane held them (K923). Each is asked of
   its owner's instance when the figures are read, never at registration, so no factory is built here before its turn
   in the composition (R2). */
/** @type {readonly OwnerCounts[]} */
const OWNERS = Object.freeze([
  ["record-core", RecordCore.COUNT_KEYS, (ctx, hid) => recordOf(ctx).ownCounts(hid)],
  ["membership", Membership.COUNT_KEYS, (ctx, hid) => membershipOf(ctx).counts(hid)],
  /* N783 (K2270): `projectOwnerVotes`, membership's until the split, project-roster's (its R17). The caller's sight is
     handed on as record-core hands it, its kind left unstated (ARCH, "A conversion leaves unstated what a provider cannot
     yet take"): record-core's `Hid` states its bindings any SQLite value, project-roster's `counts` states fewer; it
     waits on record-core and project-roster. */
  ["project-roster", ProjectRoster.COUNT_KEYS, (ctx, hid) => projectRosterOf(ctx).counts(unstated(hid))],
  ["run-productions", RunProductions.COUNT_KEYS, (ctx, hid) => runProductionsOf(ctx).counts(hid)],
  ["inquiry", Inquiry.COUNT_KEYS, (ctx, hid) => inquiryOf(ctx).counts(hid)],
  ["observation-log", ObservationLog.COUNT_KEYS, (ctx, hid) => observationLogOf(ctx).counts(hid)],
  ["basis-versions", BasisVersions.COUNT_KEYS, (ctx, hid) => basisVersionsOf(ctx).counts(hid)],
]);

/** R100: every owner's figure source registered through record-core R63 under the owner's own name. Answers each
 *  registration's answer, in order. @param {StatsHost} ctx */
export function registerOwnersCounts(ctx) {
  const record = recordOf(ctx);
  return OWNERS.map(([module, keys, counts]) => record.registerCounts(module, [...keys], (hid) => counts(ctx, hid)));
}

/* A-01 (walk T51 alpha): `textIndexOk` is FTS5's integrity check at rank 1, which re-reads and re-tokenises every row of the
   text index (5.7 s live), and the object answers one request at a time. So the wire's default answer does not run it: it
   runs only while the `stats` route arm serves a read that named `deep=1` and carries the control plane's `capacity`
   stamp (the administrator class). The arm is synchronous, so the flag is set and cleared inside one call. Purge's proof
   (`proof`) is a deliberate read and keeps the check. */
let deepRead = false;

/** R100: the route map with its `stats` arm wrapped, so `deep=1` with `capacity=1` (the control plane's stamp, never the
 *  body's) makes that one read carry `textIndexOk`. Every other key of the map is untouched.
 *  @param {RecordCoreOps} ops @param {URL} url @returns {RecordCoreOps} */
export function withDeepStats(ops, url) {
  const stats = ops.stats;
  return { ...ops, stats: () => {
    deepRead = url.searchParams.get("deep") === "1" && url.searchParams.get("capacity") === "1";
    try { return stats(); } finally { deepRead = false; }
  } };
}

/** R100: the assembly's own stats sight, registered as the instance's stats source (record-core R65). @param {StatsHost} ctx */
export function registerStats(ctx) {
  return recordOf(ctx).registerStatsSource(STATS_SOURCE, ({ viewer, proof }) => figures(ctx, { proof, viewer }));
}

/** The one body behind both answers, so the wire's counts and purge's proof cannot drift apart on any key but the ones
 *  the ruling names. `proof` is PRIVATE: only `purge` passes it (D-113: its before/after are its proof), and that proof
 *  stays WHOLE (§5: *the purge proof's own count stays whole*): record-core keeps its `observations` and `leads`
 *  (observation-log's figures) and drops `observationsNonLead` (its R64, R65). No route reaches it.
 *  @param {StatsHost} ctx @param {{readonly proof: boolean, readonly viewer: string | null | undefined}} read
 *  @returns {Figures} */
function figures(ctx, { proof, viewer }) {
  /* D-464 — A COUNT IS TAKEN THROUGH THE CALLER'S OWN SIGHT (Membership v2 §7.9, *"Not its existence"*): a count over
   * rows the caller could not all read discloses that they exist. The fix is subtraction, never a second rule: `hid` is
   * every bundle the caller's `viewerPredicate` does NOT pass (membership's `hiddenBundles`, its R88, N352), and every
   * counter whose rows name a bundle drops the rows naming one in `hid`. Who is filtered is the gate's word: a credential
   * the gate does not filter gets `hid` = nothing, an enrolled administrator's session passes every project, and a
   * viewer SENT but not recognised (an empty stamp included) is DENY, so `hid` is every bundle — fails closed. A viewer
   * NEVER SENT (`undefined`) is a direct INTERNAL call (purge's proof, and suites reading the store's own counters) and
   * stays WHOLE, so it is not asked; the stamp is load-bearing at the control plane, whose every door sets it. D-486's
   * run subtraction (`observationsNonLead`) is ai-runs' R42 (N191), with the same reading of the never-sent stamp. */
  const hid = viewer === undefined ? null : hiddenBundles(viewer);
  const runTail = viewer === undefined ? { sql: "", args: [] } : hiddenRuns(viewer);
  return {
    /* K877, K882 (N454): `refs` is connections' table, counted by its export (its R61) through this sight. */
    ...connectionsOf(ctx).refsCounts(hid),
    ...(proof || deepRead ? { textIndexOk: extractionOf(ctx).textIndexOk() } : {}),
    /* REC-131 / IC-148 — ONE KEY NEVER CARRIES TWO MEANINGS. The wire's log count excludes lead looks, so it is
       published as `observationsNonLead`, a name that states its predicate (`authority_kind <> 'lead'`); purge's
       `observations` (observation-log's figure) keeps the whole log, and the wire carries no `observations` key.
       D-486 / BOB #32: it also subtracts a hidden project's RUN rows, the caller's sight, which moves with the viewer;
       the two predicates are deliberately not folded. Purge's proof does not carry it (record-core R65). */
    ...(proof ? {} : { observationsNonLead: countOf([...ctx.storage.sql.exec(
      `SELECT count(*) c FROM observation_log WHERE authority_kind <> 'lead'${runTail.sql}`, ...runTail.args)][0]) }),
    /* N342 (K445): every module's registered figures (record-core R63), after the plane's own. */
    ...recordOf(ctx).counts(hid),
  };
}
