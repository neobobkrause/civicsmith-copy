/* provenance-routes — each document's chain of hops, and the route marker (requirements:
 * `build/requirements/provenance-routes.md`). The chain is reconstructed only from fields the record already holds
 * (R1, R2); a member's assessment of whether an information bundle's route can be shown is recorded as a standing
 * mark beside the bundle's state (R4), read back as a finding (R5), tallied on the audit (R6) and counted for
 * `op=stats` (R10). A hop attests bytes, address and time, never the credibility of the content.
 *
 * Split from `provenance` by N512 (K1193, K1220; `build/plan/draft-T25-splits.md` P-1), with no change of meaning:
 * the chain and route-finding section, `rowUnlessStated` and the methods `provenanceChainRebuild`, `routeOf`,
 * `routeTally`, `provenanceRouteAssess` and `provenanceRoutesMarked` moved here from provenance's `index.mjs`, the
 * table `provenance_route_marks` from its `schema.mjs` (now `./schema.mjs`), C-34 `ROUTE_MARK_CHECKS` from its
 * `checks.mjs` (now `./checks.mjs`) and the three route arms from its `ops.mjs` (now `./ops.mjs`). Their comments
 * moved with them, each requirement id re-pointed to this module's (provenance R19–R23 are R1–R5, R54 is R6, R36 is
 * R7); where one names `Store.x`, the thing it names is now this module's `x`.
 *
 * REACHED as `provenanceRoutesOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on
 * the first call with `deps` and returned to every later caller. At creation it declares its table to record-core's
 * purge (R12), and registers with record-core its audit finding `route` (R6; record-core R68) and its figure
 * `routeMarks` (R10; record-core R63), each under this module's name. Its ops are `./ops.mjs`' `provenanceRouteOps`
 * (R9), for the composition root to spread.
 * `deps`:
 *   record, membership, promotion  the modules it uses, `recordOf(host)`, `membershipOf(host)`, `promotionOf(host)`
 *                                  unless a test passes its own.
 *   now           the module's clock, an ISO instant (default: the wall clock). R2's reconstruction instant and R4's
 *                 mark read it, never a caller's time.
 *   instanceName  the instance's name for a reconstructed hop by this instance (R1), default `unnamed`; the
 *                 composition root hands in the deployment's name, as it did to provenance before N512. */

import { parseFrontmatter, isMachineIdentity, createSha256 } from "../record-grammar/index.mjs";
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { DOORBELL_ORIGIN, UPLOAD_ORIGIN, PROVENANCE_ACT_CHECKS } from "../provenance/index.mjs";
import { migrateProvenanceRoutes } from "./schema.mjs";
import { ROUTE_MARK_CHECKS } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

export { PROVENANCE_ROUTES_SCHEMA } from "./schema.mjs";
export { ROUTE_MARK_CHECKS } from "./checks.mjs";

/** @import { RecordCore, SqlValue, Hid, CountsAnswer, AuditPageBundle, FindingRecord, FindingValue } from '../record-core/index.mjs' */
/** @import { Membership, SqlHandle, SqlRow } from '../membership/index.mjs' */
/** @import { PromoteAnswer, Refusal as PromotionRefusal, StepRefusal } from '../promotion/index.mjs' */

/**
 * A document entry's fields, or any other object's, read member by member (R1: the entry is read only for the fields
 * it already holds).
 * @typedef {{readonly [field: string]: unknown}} Fields
 */
/**
 * R1: what a reconstructed hop names of its own reconstruction.
 * @typedef {Object} Reconstructed
 * @property {string} at the instant of reconstruction, to the second
 * @property {string} by
 * @property {string} basis
 * @property {string[]} from the fields the hop was read from
 */
/**
 * R1: one hop of a chain. A hop attests bytes, address and time, never the credibility of the content.
 * @typedef {Object} Hop
 * @property {string} who
 * @property {string} asserts
 * @property {string} evidence
 * @property {false} bound
 * @property {string} via `doorbell`, `upload`, `direct` or `member`
 * @property {Reconstructed} reconstructed
 */
/**
 * R1: a chain reconstructed, or what is missing for one.
 * @typedef {{ok: true, hops: Hop[]} | {ok: false, missing: string[]}} ChainAnswer
 */
/**
 * R1: the options of a reconstruction.
 * @typedef {Object} ChainOptions
 * @property {string} [instanceName] the name a hop by this instance carries; absent is `unnamed`
 * @property {string | null} [at] the reconstruction instant; absent or null is the wall clock, to the second
 */
/**
 * R4, R5, R8: a route mark as `routeFinding` reads it: a row of `provenance_route_marks`, or any part of one.
 * @typedef {Object} RouteMark
 * @property {SqlValue | undefined} [finding]
 * @property {SqlValue | undefined} [at]
 * @property {SqlValue | undefined} [by]
 * @property {SqlValue | undefined} [state_at]
 * @property {SqlValue | undefined} [seq]
 * @property {SqlValue | undefined} [register_state]
 * @property {SqlValue | undefined} [undetermined]
 * @property {SqlValue | undefined} [documents_n]
 */
/**
 * R5: a finding as a read publishes it. `applies` false for a bundle that is not information (then `finding` and
 * `means` are null); `finding` `NEVER_LOOKED` when no mark stands; otherwise the latest mark's columns beside it.
 * @typedef {Object} RouteFinding
 * @property {boolean} applies
 * @property {boolean} assessed
 * @property {boolean} marked
 * @property {SqlValue | undefined} finding
 * @property {string | null} means
 * @property {SqlValue | undefined} [at]
 * @property {SqlValue | undefined} [by]
 * @property {SqlValue | undefined} [stateAt]
 * @property {SqlValue | undefined} [seq]
 * @property {SqlValue | undefined} [register]
 * @property {SqlValue | undefined} [undetermined]
 * @property {SqlValue | undefined} [documents]
 * @property {string} note
 */
/**
 * R4: a stored row of this module's own table, `provenance_route_marks`, as it is read back.
 * @typedef {Object} RouteMarkRow
 * @property {string} bundle_id
 * @property {number} seq
 * @property {string} at
 * @property {string} by
 * @property {string} finding
 * @property {string} state_at
 * @property {string} register_state
 * @property {number} undetermined
 * @property {number} documents_n
 * @property {string} documents
 */
/**
 * R2, R4: one register document's outcome in a report.
 * @typedef {Object} DocumentOutcome
 * @property {number} index
 * @property {unknown} file the document's own `file`, or null
 * @property {string} outcome `already_recorded`, `reconstructed`, `undetermined` (R2); `recorded`, `derivable`,
 *  `undetermined` (R4)
 * @property {number} [hops]
 * @property {string[]} [who]
 * @property {string[]} [missing]
 */
/**
 * A refusal with a catalogue row: its reason, which is its code, the row's check and translation (DEC-49), and why.
 * @typedef {{ok: false, reason: string, code: string, check: string, translation: string, detail: string}} RowRefusal
 */
/**
 * A refusal with no catalogue row: its reason and why.
 * @typedef {{ok: false, reason: string, detail: string}} PlainRefusal
 */
/**
 * A catalogue row as a refusal reads it.
 * @typedef {{readonly check: string, readonly translation: string}} RefusalRow
 */
/**
 * R2: the rebuild's answer.
 * @typedef {{ok: true, bundleId: string, applied: false, changed: number, documents: DocumentOutcome[],
 *            route: RouteFinding, detail: string}
 *   | {ok: true, bundleId: string, applied: true, changed: number, documents: DocumentOutcome[], sha: unknown}
 *   | {ok: false, reason: "EVIDENCE_INSUFFICIENT", bundleId: string, documents: DocumentOutcome[], route: RouteFinding,
 *      detail: string}
 *   | ((PromotionRefusal | StepRefusal) & {bundleId: string, documents: DocumentOutcome[]})
 *   | {ok: false, reason: "NO_SUCH_BUNDLE", bundleId: string}
 *   | PlainRefusal | RowRefusal} RebuildAnswer
 */
/**
 * R4: the assessment's answer.
 * @typedef {{ok: true, bundleId: string, appended: boolean, route: RouteFinding, documents: DocumentOutcome[],
 *            detail: string} | RowRefusal | (RowRefusal & {bundleId: string})
 *   | (RowRefusal & {bundleId: string, objectType: SqlValue | undefined})} AssessAnswer
 */
/**
 * R15: one bundle's standing route.
 * @typedef {{ok: true, bundleId: string, state: SqlValue | undefined, objectType: SqlValue | undefined,
 *            route: RouteFinding} | {ok: false, reason: "NO_SUCH_BUNDLE", bundleId: string}} RouteOfAnswer
 */
/**
 * R6: the tally over one audit page, by finding.
 * @typedef {Object} RouteTallyCounts
 * @property {number} LOOKED_INDETERMINATE
 * @property {number} PRESENT
 * @property {number} NEVER_LOOKED
 * @property {number} notApplicable
 */
/**
 * R6: a marked bundle as the tally names it: the page's id and state beside its finding.
 * @typedef {RouteFinding & {bundleId: SqlValue, state: SqlValue}} MarkedBundle
 */
/**
 * R6: the audit's `route` finding over one page.
 * @typedef {Object} RouteTally
 * @property {RouteTallyCounts & {[finding: string]: number}} tally every key present, and any other finding a mark
 *  stores counted under its own name
 * @property {MarkedBundle[]} marked the first `ROUTE_TALLY_MARKED_MAX`, in page order
 * @property {number} markedTotal
 * @property {number} markedShown
 * @property {typeof OBSERVATION_MEANS} means
 * @property {string} note
 */
/**
 * R6: the audit page the tally reads (record-core R68's `page`).
 * @typedef {{readonly bundles?: ReadonlyArray<AuditPageBundle>, readonly after?: string | null,
 *            readonly last?: string | null}} TallyPage
 */
/**
 * R5: the census beside the marked page.
 * @typedef {Object} RouteCensus
 * @property {number} documents_visible
 * @property {number} assessed
 * @property {number} never_assessed
 * @property {{[finding: string]: number}} standing
 * @property {number} marked
 */
/**
 * R5: a marked bundle on the page: its id and state beside its finding.
 * @typedef {RouteFinding & {bundleId: string, state: SqlValue | undefined}} MarkedDocument
 */
/**
 * R5: the page of bundles whose standing mark is `LOOKED_INDETERMINATE`.
 * @typedef {Object} MarkedPage
 * @property {true} ok
 * @property {string} finding
 * @property {string} means
 * @property {MarkedDocument[]} documents
 * @property {number} returned
 * @property {number} limit
 * @property {string} after
 * @property {string | null} cursor
 * @property {boolean} truncated
 * @property {RouteCensus} census
 * @property {string | null} cause `no_documents_visible`, `never_assessed`, `none_standing` or `page_exhausted`, when
 *  the page is empty
 * @property {boolean} complete
 * @property {string | undefined} says
 * @property {string} completeness
 */
/**
 * R2: the promotion this module promotes through (promotion R1's `promote`).
 * @typedef {{promote: (pkg: unknown) => PromoteAnswer}} RoutesPromotion
 */
/**
 * The host's storage, as this module reads it: its SQLite handle, and the transaction it hands on to record-core
 * (`recordOf`) where the host has one. Only read here, never written, so each member is `readonly`.
 * @typedef {{readonly sql: SqlHandle, readonly transactionSync?: <T>(fn: () => T) => T}} RoutesStorage
 */
/**
 * The host (the Durable Object's `ctx`), whose storage holds this module's table; `storage` is only read here.
 * @typedef {{readonly storage: RoutesStorage}} RoutesHost
 */
/**
 * What the instance is made with, read on the first call only (see the header).
 * @typedef {Object} RoutesDeps
 * @property {RoutesStorage} [storage] absent: the host's
 * @property {RecordCore} [record] absent: `recordOf(host)`
 * @property {Membership} [membership] absent: `membershipOf(host, {record})`
 * @property {RoutesPromotion} [promotion] absent: `promotionOf(host)`
 * @property {() => string} [now] the module's clock, an ISO instant; absent is the wall clock
 * @property {string} [instanceName] absent or empty is `unnamed`
 */

/** The table this module owns (R12): no other module declares, writes or reshapes it. */
export const PROVENANCE_ROUTES_TABLES = ["provenance_route_marks"];
/** The name this module registers under with record-core (R6, R10) and declares its table by (R12). */
export const PROVENANCE_ROUTES_MODULE = "provenance-routes";

const te = new TextEncoder();
/** @param {number} n @returns {string} */
const rand = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** An object that is not a list. @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** An object, a list among them, read member by member. @param {unknown} v @returns {v is Fields} */
const isRecord = (v) => !!v && typeof v === "object";
/** A list of values read one by one. @typedef {ReadonlyArray<unknown>} Items */
/** A list. @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);
/** @param {string} iso @returns {string} */
const secondOf = (iso) => String(iso).replace(/\.\d+Z$/, "Z");
/** A register entry's own `file`, read as `(d && d.file) ?? null` reads it: a falsy entry is itself, a primitive has
 *  none. @param {unknown} d @returns {unknown} */
const fileOf = (d) => (!d ? d : isRecord(d) ? d.file : undefined) ?? null;

/** D-129's vocabulary, word for word as `observation-log`'s `OBSERVATION_STATES` states it (run-rules re-exports
 *  the same object), and the `means` the audit's route tally publishes beside it (R6, as `op=audit` has always
 *  answered it). That object sits in a later module (layer 5), which this one cannot import (P4), so the five
 *  meanings are held here, unchanged, and the copy is reported (job record, PROVENANCE #9; moved here by N512). Frozen: a reader takes
 *  the words, never a handle to change them. */
export const OBSERVATION_MEANS = Object.freeze({
  NEVER_LOOKED:         localize("provenance-routes.index.nobody_looked_at_this_level", "nobody looked at this level for this subject"),
  LOOKED_ABSENT:        localize("provenance-routes.index.we_looked_and_it_is_positively", "we looked and it is positively not there"),
  LOOKED_INDETERMINATE: localize("provenance-routes.index.we_looked_and_could_not", "we looked and could not tell"),
  PRESENT:              localize("provenance-routes.index.we_looked_and_it_is", "we looked and it is there"),
  partial:              localize("provenance-routes.index.we_looked_and_got_part", "we looked and got part of it (SWH's crawl status; CPDF-5's measured 88% case)"),
});
/** The three meanings a route finding can carry (LOOKED_ABSENT and partial are unreachable for a route, below). Frozen,
 *  as `OBSERVATION_MEANS` is. */
export const FINDING_MEANS = Object.freeze({
  NEVER_LOOKED:         OBSERVATION_MEANS.NEVER_LOOKED,
  LOOKED_INDETERMINATE: OBSERVATION_MEANS.LOOKED_INDETERMINATE,
  PRESENT:              OBSERVATION_MEANS.PRESENT,
});
/** `FINDING_MEANS`' sentence for a stored finding's name (R5), or none. @param {unknown} f @returns {string | null} */
const meansOf = (f) => f === "NEVER_LOOKED" ? FINDING_MEANS.NEVER_LOOKED
  : f === "LOOKED_INDETERMINATE" ? FINDING_MEANS.LOOKED_INDETERMINATE
  : f === "PRESENT" ? FINDING_MEANS.PRESENT : null;

/* ======================================================================= *
 * THE CHAIN (R1) AND THE ROUTE FINDING (R5), both pure.
 * ======================================================================= */

/* REC-54 / D-200: DERIVE a provenance chain from what the capture record
 * ACTUALLY HOLDS, or refuse and say what is missing. Nothing here invents a
 * hop, and the difference between deriving and inventing is the whole item.
 *
 * WHAT MAKES THIS A RECONSTRUCTION RATHER THAN A BACK-DATING. The ten bundles
 * D-200 names were captured 2026-07-19..22; C-18.9's chain requirement was
 * written 2026-07-31. The chain FIELD was never populated because the field
 * did not exist yet — but the FACTS a hop carries were recorded at capture
 * time, in the same register, by the path that fetched the bytes: `locator`
 * (the address asked), `retrieved` (the instant), `capture.method` and
 * `capture.actor_class` (who asked), `capture.sha256` (what came back). This
 * moves those recorded facts into the field that now has to carry them. It
 * asserts NOTHING the register did not already assert, which is exactly the
 * test: if a fact is not already in the record, no hop may claim it.
 *
 * THREE RULES THAT ARE THE POINT, not implementation detail:
 *
 *  1. EVERY HOP IS STAMPED `reconstructed`. A chain derived today must not be
 *     readable as one recorded at capture. Without the stamp the record would
 *     silently claim these routes were witnessed when they were re-derived,
 *     and THAT is the back-dating the gate exists to prevent — the invention
 *     is not in the hop's content, it is in letting it pass as contemporaneous.
 *
 *  2. `co_archive` IS NEVER A HOP. Eight of the ten carry an archive.org
 *     replay URL, and it is tempting to read it as a second hop. It is not: it
 *     records that we ALSO asked an archive to keep a copy, not that the bytes
 *     REACHED US THROUGH one. Writing it as a hop would state the capture was
 *     archive-sourced, which is a WEAKER route than what happened, and would
 *     contradict the `grade: B` the register already carries — B being what a
 *     direct capture by this instance earns (EARNED_CAPTURE_CEILING). The
 *     recorded grade is itself evidence the route was direct and single-hop.
 *
 *  3. REFUSAL IS A REAL OUTCOME AND NAMES WHAT IS MISSING. A document whose
 *     route was never recorded is `undetermined`, and undetermined is
 *     first-class and must be STATED (CLAUDE.md). It is not repaired here.
 */
/**
 * @param {unknown} doc one entry of a register's `documents`
 * @param {ChainOptions} [options]
 * @returns {ChainAnswer} never throws
 */
export function chainFromEvidence(doc, { instanceName = "unnamed", at = null } = {}) {
  if (!isRecord(doc))
    return { ok: false, missing: [localize("provenance-routes.index.the_document_entry_is_not", "the document entry is not an object")] };
  /** @param {unknown} v @returns {string | null} */
  const str = (v) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);
  /** @type {Fields} */
  const cap = isRecord(doc.capture) ? doc.capture : {};
  const method = str(cap.method);
  const sha = str(cap.sha256);
  const retrieved = str(doc.retrieved);
  const locator = str(doc.locator);
  const custody = isRecord(doc.custody) ? doc.custody : null;
  const holder = custody ? str(custody.holder) : null;
  const obtained = custody ? str(custody.obtained) : null;
  const tsr = isRecord(doc.timestamp) ? doc.timestamp : null;
  const tsrAuth = tsr ? str(tsr.authority) : null;
  const tsrFile = tsr ? str(tsr.token_file) : null;
  /* The timestamp token binds THE BYTES TO AN INSTANT and says nothing about
     where they came from, so it is cited as evidence and never as the hop's
     attestor, and it never flips `bound` to true: what is unbound here is the
     locator-to-bytes link, which is precisely what a TSR does not cover. */
  const tsrNote = tsrAuth && tsrFile
    ? word("provenance-routes.text.rfc_token_binds", { tsr_file: String(tsrFile), tsr_auth: String(tsrAuth) })
    : "";
  /** @param {string[]} from @returns {Reconstructed} */
  const stamp = (from) => ({
    at: at || secondOf(new Date().toISOString()),
    by: "op=provenancechain (REC-54)",
    basis: word("provenance-routes.basis.derived_fields_capture"),
    from,
  });

  /* ARM D — RECEIVED THROUGH THE DOORBELL (R1; provenance R51; K581). The bytes were handed in and never fetched, so the
     document is never a fetched route, whatever its `locator` (`knock:<id>`) looks like: reading it as one would
     state that this instance was served the bytes at an address, which is the fetch provenance R51 says did not happen. Its one
     hop is read from the knock's receipt the document states: the digest taken as the bytes arrived, and the instant.
     With no receipt, the route is undetermined, and the answer says the receipt is what is missing. */
  if (isRecord(doc.origin) && doc.origin.kind === DOORBELL_ORIGIN) {
    const receipt = isRecord(doc.source) && isRecord(doc.source.receipt)
      ? doc.source.receipt : null;
    const knockId = receipt ? str(receipt.knock_id) : null;
    const received = receipt ? str(receipt.received) : null;
    if (!knockId || !received)
      return { ok: false, missing: [localize("provenance-routes.index.the_knocks_receipt_it_was", "the knock's receipt it was received under (`source.receipt`, with `knock_id` and `received`)")] };
    const rsha = str(receipt?.sha256) || sha;
    return { ok: true, hops: [{
      who: `instance ${instanceName} (doorbell)`,
      asserts: localize("provenance-routes.index.these_bytes_were_received_for", "these bytes were received for knock:{knockId} at {received}", { knockId: String(knockId), received: String(received) }),
      evidence: localize("provenance-routes.index.the_knocks_receipt_sha256_v1", "the knock's receipt, sha256 {v1} taken as the bytes arrived{tsrNote}", { v1: String(rsha || "not recorded"), tsrNote: String(tsrNote) }),
      bound: false,
      via: DOORBELL_ORIGIN,
      reconstructed: stamp(["origin.kind", "source.receipt.knock_id", "source.receipt.received", "source.receipt.sha256"]),
    }] };
  }

  /* ARM U — BROUGHT IN BY AN UPLOAD (R1; provenance R63; capture R86; K2457). A member held the file and brought it
     in; nobody fetched it, so, as at the doorbell, the document is never a fetched route, whatever its `locator`
     (`upload:<sha256>`) looks like. Its one hop is read from the upload's receipt the document states: the digest
     taken as the bytes arrived, and the instant. The member who brought it in (`capture.actor`) is named as who
     brought it, never as its source, and her `origin_statement` is her words, never evidence: no hop reads it. With
     no receipt, the route is undetermined, and the answer says the receipt is what is missing. */
  if (isRecord(doc.origin) && doc.origin.kind === UPLOAD_ORIGIN) {
    const receipt = isRecord(doc.source) && isRecord(doc.source.receipt)
      ? doc.source.receipt : null;
    const rsha = receipt ? str(receipt.sha256) : null;
    const received = receipt ? str(receipt.received) : null;
    if (!rsha || !received)
      return { ok: false, missing: [localize("provenance-routes.index.the_uploads_receipt_it_was", "the upload's receipt it was received under (`source.receipt`, with `sha256` and `received`)")] };
    const actor = str(cap.actor);
    return { ok: true, hops: [{
      who: `instance ${instanceName} (upload${actor ? ` by ${actor}` : ""})`,
      asserts: localize("provenance-routes.index.these_bytes_were_received_for_2", "these bytes were received for upload:{rsha} at {received}", { rsha: String(rsha), received: String(received) }),
      evidence: localize("provenance-routes.index.the_uploads_receipt_sha256_rsha", "the upload's receipt, sha256 {rsha} taken as the bytes arrived{tsrNote}", { rsha: String(rsha), tsrNote: String(tsrNote) }),
      bound: false,
      via: UPLOAD_ORIGIN,
      reconstructed: stamp(["origin.kind", "source.receipt.sha256", "source.receipt.received", "capture.actor"]),
    }] };
  }

  /* ARM A — A ROUTE THAT WAS FETCHED. The register names an address, an
     instant and a method, so our own leg is reconstructible: we know what we
     asked for and when, which is the one leg C-18.9's doctrine says we always
     know. `bound: false` because the assertion is STATED, exactly as
     op=acquire's own direct hop states it. */
  if (method && retrieved && locator && locator !== "in hand") {
    const actor = str(cap.actor_class);
    return { ok: true, hops: [{
      who: word("provenance-routes.who.instance_capture_method", { instance_name: String(instanceName), actor: String(actor ? `${actor} ` : ""), method: String(method) }),
      asserts: localize("provenance-routes.index.these_bytes_were_served_for", "these bytes were served for {locator} at {retrieved}", { locator: String(locator), retrieved: String(retrieved) }),
      evidence: localize("provenance-routes.index.method_sha256_sha_recorded", "{method}, sha256 {sha} recorded at receipt{tsrNote}", { method: String(method), sha: String(sha || localize("provenance-routes.index.not_recorded", "not recorded")), tsrNote: String(tsrNote) }),
      bound: false,
      via: "direct",
      reconstructed: stamp(["locator", "retrieved", "capture.method", "capture.actor_class", "capture.sha256"]),
    }] };
  }

  /* ARM B — A MEMBER ORIGINAL. There is no fetch to describe: the bytes were
     handed to the record by a person, and the custody block is the record of
     who held them and in what setting. That IS the chain, and the attestor is
     the member rather than the instance. */
  if (holder && obtained) {
    return { ok: true, hops: [{
      who: `member ${holder}`,
      asserts: localize("provenance-routes.index.this_member_held_these_bytes", "this member held these bytes and supplied them to the record at {obtained}", { obtained: String(obtained) }),
      evidence: localize("provenance-routes.index.setting_attestation_sha256_sha", "{setting}{attestation}; sha256 {sha} recorded at receipt{tsrNote}", {
                  setting: String(str(custody?.setting) || localize("provenance-routes.index.setting_not_recorded", "setting not recorded")),
                  attestation: str(custody?.attestation) ? `; ${str(custody?.attestation)}` : "",
                  sha: String(sha || localize("provenance-routes.index.not_recorded", "not recorded")), tsrNote: String(tsrNote) }),
      bound: false,
      via: "member",
      reconstructed: stamp(["custody.holder", "custody.obtained", "custody.setting", "custody.attestation", "capture.sha256"]),
    }] };
  }

  /* NEITHER ARM. Say what is absent rather than guessing between them. */
  /** @type {string[]} */
  const missing = [];
  if (!locator || locator === "in hand") missing.push(localize("provenance-routes.index.a_fetched_address_locator", "a fetched address (`locator`)"));
  if (!retrieved) missing.push(localize("provenance-routes.index.the_instant_it_was", "the instant it was retrieved (`retrieved`)"));
  if (!method) missing.push(localize("provenance-routes.index.how_it_was_captured", "how it was captured (`capture.method`)"));
  if (!holder) missing.push(localize("provenance-routes.index.a_named_custodian_custody", "a named custodian (`custody.holder`)"));
  if (!obtained) missing.push(localize("provenance-routes.index.when_the_custodian_obtained", "when the custodian obtained it (`custody.obtained`)"));
  return { ok: false, missing };
}

/* ==================================================================== *
 * REC-63 / DEC-56 / D-204 — THE STANDING MARKER, AND ITS PUBLICATION.
 *
 * Bob ruled the principle across DEC-56/57/58 together, 2026-08-06: ACT, AND
 * SAY WHAT YOU COULD NOT ESTABLISH. Applied to a provenance chain that cannot
 * be reconstructed it settles a shape rather than a mechanism: NOT a
 * `verified -> collected` retraction edge, and NOT silence — a standing MARKER
 * at `verified` stating that the route cannot be shown.
 *
 * WHY NOT THE RETRACTION EDGE, so nobody re-opens it here. Retracting a
 * verification RESTATES A GROUP'S OWN PAST ACT, and this project's posture is
 * that correction moves FORWARD (DEC-19): a record adds, and every correction
 * is itself a dated, attributed act. A marker is also what is actually TRUE —
 * the bytes may be exactly what was captured, and what cannot be shown is the
 * ROUTE, which is a statement about OUR EVIDENCE rather than about the
 * document. `STATES.information.edges` is untouched by this item (record-grammar's
 * to hold; the legacy suite that pinned it, `provenance-marker.test.mjs`, was
 * deleted at T20).
 *
 * ------------------------------------------------------------------------
 * THE PART THAT IS ACTUALLY HARD, AND IT IS A PUBLICATION QUESTION:
 * A MARKER NOBODY CAN SEE IS NOT A MARKER.
 *
 * REC-74 is running on exactly this failure one field over — a run condition
 * WRITTEN by one op and PUBLISHED by none, so a condition recorded and never
 * published is not recorded for anybody who was not there. So the finding is
 * driven out through the reads a member actually uses:
 *
 *   op=list             every row carries `route`, read through `routeFinding` in
 *                       retrieval's own statement (R8).
 *   op=audit            a `route` block: the tally over the page, the marked
 *                       bundles named with their STATE beside the finding, and
 *                       the standing sentence that says the two disagree ON
 *                       PURPOSE. `ok`, `clean` and `tally` do not move — a
 *                       marker is a stated doubt, NOT a conformance error, or
 *                       a store carrying one could never be "audit clean"
 *                       again and CLAUDE.md's own ladder would break.
 *   op=provenanceroute  the act's own answer.
 *   op=provenancechain  both arms, so the op that MEETS the underivable chain
 *                       also shows whether the doubt was ever recorded.
 *
 * AND THE THING A CONSUMER MUST BE ABLE TO DO: TELL THE TWO ABSENCES APART.
 * "The route cannot be shown" and "nobody looked" are different facts and they
 * read alike if the field is simply absent when there is no marker. So `route`
 * is NEVER ABSENT and never null on these reads, and its `finding` is D-129's
 * vocabulary (observation-log's `OBSERVATION_STATES`, `airun.mjs`'s then) rather than a fifth private spelling
 * of absence:
 *
 *   NEVER_LOOKED          no assessment has ever run. NOBODY LOOKED.
 *   LOOKED_INDETERMINATE  THE MARKER. We looked and the route cannot be shown.
 *   PRESENT               we looked and every document's route can be shown.
 *
 * LOOKED_ABSENT is deliberately unreachable and the reason is doctrinal: it
 * would assert the bytes have NO route, and every captured byte came from
 * somewhere. What is absent is our EVIDENCE, which is the LOOKED_INDETERMINATE
 * case exactly. `partial` is unreachable for the same reason one level up: a
 * register where three of five documents can be shown is one whose route
 * CANNOT be shown, and the per-document array says which three.
 * ==================================================================== */

/** The standing sentence that makes the disagreement LEGIBLE rather than
 *  readable as a bug. Composed once, published by every read that carries a
 *  marker, because the whole risk of this shape is a member meeting a
 *  `verified` document with a doubt on it and concluding the record is broken. */
export const ROUTE_MARK_NOTE =
  localize("provenance-routes.index.this_document_stays_where_the", "this document stays where the team put it: a verification was an attested act by people, and this record corrects FORWARD rather than un-saying one (DEC-19). What is recorded here is that its ROUTE cannot be shown from the evidence held — a statement about our evidence, not about the bytes. The state and this finding disagree deliberately, and neither is a defect in the other.");

/** THE ONE COMPOSITION POINT for what a read publishes, so `op=list`,
 *  `op=audit` and both provenance ops cannot answer this question in three
 *  slightly different shapes. A hand copy agrees with its author at zero cost
 *  and this repository has measured that five times.
 *
 *  `applies` is the FOURTH state and it is not a fudge: a route is a fact
 *  about a CAPTURED document, and a question or a project was written into the
 *  record rather than fetched from anywhere. Publishing `NEVER_LOOKED` for an
 *  inquiry would be true and useless — it would say nobody looked for a thing
 *  there was never anything to look for. Publishing NOTHING would re-create
 *  the conflation this whole item exists to remove, so it is stated. */
/**
 * @param {unknown} objectType the bundle's type
 * @param {RouteMark | null | undefined} mark the bundle's latest mark, or none
 * @returns {RouteFinding}
 */
export function routeFinding(objectType, mark) {
  if (objectType !== "information")
    return { applies: false, assessed: false, marked: false, finding: null, means: null,
             note: word("provenance-routes.note.route_fact_captured") };
  if (!mark)
    return { applies: true, assessed: false, marked: false,
             finding: "NEVER_LOOKED", means: FINDING_MEANS.NEVER_LOOKED,
             note: word("provenance-routes.note.assessment_document_route") };
  const marked = mark.finding === "LOOKED_INDETERMINATE";
  return {
    applies: true, assessed: true, marked,
    finding: mark.finding, means: meansOf(mark.finding),
    at: mark.at, by: mark.by, stateAt: mark.state_at, seq: mark.seq,
    register: mark.register_state, undetermined: mark.undetermined, documents: mark.documents_n,
    note: marked ? ROUTE_MARK_NOTE
                 : word("provenance-routes.note.document_route_assessed"),
  };
}

/* ==================================================================== *
 * REC-63 / DEC-56 — THE MARKER, ON THE SWEEP (R6; record-core R68). Moved from the legacy store's `auditPass`
 * (T19 layer 3; that store is retired): record-core's audit (its R68) answers this module's registered finding under
 * `route`.
 *
 * DEC-56's acceptance is that a document sits at `verified` while the audit REPORTS it, and that the disagreement
 * is LEGIBLE rather than reading as a bug. Three decisions make that true and each is here rather than in a doc:
 *
 *  1. `ok`, `clean`, `withErrors` and `tally` DO NOT MOVE. A marker is a STATED DOUBT, not a conformance error.
 *     If it were an error, a store that honestly recorded one could never be "audit clean" again, and the honest
 *     act would have broken the gate that rewards honesty. (A missing chain at `verified` is STILL a C-18.9 error
 *     and still tallies; the marker explains that finding, it does not cancel it.) Record-core keeps a finding
 *     beside those fields, never inside them (its R68).
 *  2. THE TALLY IS OVER THE WHOLE PAGE AND IS ALWAYS PRESENT, including its `NEVER_LOOKED` count. That count is the
 *     answer to "nobody looked", and an operator who cannot see it cannot tell a clean corpus from an unexamined
 *     one. An absent tally would say nothing, and "nothing to report" and "this build does not report it" would
 *     read alike, which is the conflation the marker exists to end, one level up.
 *  3. THE NAMED LIST IS BOUNDED at 20, like `offenders` beside it, and `markedTotal` publishes how many there were.
 *     A bound applied and not published is REC-57's defect and it is not being re-created here.
 *
 * The marks are read over the PAGE'S OWN ID RANGE and then kept only for the page's ids, so an invisible bundle's
 * marker cannot ride out on this answer and the read cannot become an unbounded scan of the marks table.
 * ==================================================================== */

/** The audit answer's key this module's finding is registered under (record-core R68): the one spelling, read by
 *  the composition root that relays the audit's answer. */
export const ROUTE_FINDING_KEY = "route";
/** The most marked bundles one page's finding names (R6); `markedTotal` says how many the page holds. */
export const ROUTE_TALLY_MARKED_MAX = 20;
/** The fixed sentence the finding carries (R6), word for word as `op=audit` has always answered it. */
export const ROUTE_TALLY_NOTE =
  localize("provenance-routes.index.these_are_stated_doubts_not", "these are STATED DOUBTS, not conformance errors, and they are deliberately not counted in `tally` or `withErrors`: each names a document whose route cannot be shown, standing where the team put it (DEC-56/DEC-19). `NEVER_LOOKED` is a different fact again — it means no assessment has run, not that anything is wrong.");

/** R6: the tally as the audit finding carries it (record-core R68 wants a `FindingValue`). A marked bundle's columns
 *  are always present — they are read from `provenance_route_marks` for a bundle that has a mark (`routeFinding`) — so a
 *  value `RouteFinding` states as possibly absent is read here as the column it is, by this module's own data, leaving
 *  `RouteFinding`'s stated type as broad as it is (a decision of ARCH's, 27 Nov 2026). No value changes.
 *  @param {RouteTally} t @returns {FindingRecord} */
const routeFindingValue = (t) => ({
  tally: t.tally,
  marked: t.marked.map(/** @param {MarkedBundle} m @returns {FindingValue} */ (m) => ({
    applies: m.applies, assessed: m.assessed, marked: m.marked, means: m.means, note: m.note,
    bundleId: m.bundleId, state: m.state,
    finding: m.finding ?? null, at: m.at ?? null, by: m.by ?? null, stateAt: m.stateAt ?? null,
    seq: m.seq ?? null, register: m.register ?? null, undetermined: m.undetermined ?? null, documents: m.documents ?? null,
  })),
  markedTotal: t.markedTotal,
  markedShown: t.markedShown,
  means: {
    NEVER_LOOKED: t.means.NEVER_LOOKED, LOOKED_ABSENT: t.means.LOOKED_ABSENT,
    LOOKED_INDETERMINATE: t.means.LOOKED_INDETERMINATE, PRESENT: t.means.PRESENT, partial: t.means.partial,
  },
  note: t.note,
});

/* The route-mark read's constants (R5). In the legacy store they were declared after the method that used them, so
   that the suites walking `store.mjs` by method segment read them as that method's; here they are module constants. */
/** The one finding this op asks about. Bound as a PARAMETER rather than
 *  inlined, so the statement below reads `m.finding = ?` and the planner sees
 *  the leading-column equality `provenance_route_marks_finding` was declared
 *  for (M-41, M-49). */
export const ROUTE_MARKED_FINDING = "LOOKED_INDETERMINATE";
export const ROUTE_MARKED_LIMIT_DEFAULT = 50;
export const ROUTE_MARKED_LIMIT_MAX = 200;

/** REC-116 / IC-120: which documents in this instance carry a STANDING
 *  `LOOKED_INDETERMINATE` marker. Bounded, gated, and an empty answer always
 *  says WHY it is empty. See the block above for every decision in here. */

/** The canned sentence per cause, held beside the ladder rather than typed at
 *  the site, so the four answers cannot drift apart. */
export const ROUTE_MARKED_CAUSES = {
  no_documents_visible: word("provenance-routes.no_documents_visible"),
  never_assessed:       word("provenance-routes.never_assessed"),
  none_standing:        word("provenance-routes.none_standing"),
  page_exhausted:       word("provenance-routes.page_exhausted"),
};

/* D-563: an internal relabel's fallback — each row value is sent only when the carried `bundle.md` states no such
   key, so the plane never labels its own write against the document it is carrying. */
/**
 * @param {ReadonlyArray<{path: string, text?: string}>} files the files carried
 * @param {{[column: string]: unknown}} row the row's values
 * @returns {{[column: string]: unknown}}
 */
function rowUnlessStated(files, row) {
  const md = files.find((f) => f && f.path === "bundle.md");
  const fm = md && typeof md.text === "string" ? parseFrontmatter(md.text).data : null;
  /** @type {{[column: string]: unknown}} */
  const out = {};
  for (const [k, v] of Object.entries(row))
    if (!(fm && typeof fm === "object" && Object.prototype.hasOwnProperty.call(fm, k))) out[k] = v;
  return out;
}

/* A refusal carrying its catalogue row (K72 (5)). The code is a literal at each site, so DEC-49's guard reads which
   code a region mints. */
/**
 * @param {RefusalRow} row the code's catalogue row
 * @param {string} code
 * @param {string} detail
 * @returns {RowRefusal}
 */
const rowRefusal = (row, code, detail) =>
  ({ ok: false, reason: code, code, check: row.check, translation: row.translation, detail });
/**
 * The same, naming the bundle, and its type where given.
 * @param {RefusalRow} row @param {string} code @param {string} detail @param {string} bundleId
 * @returns {RowRefusal & {bundleId: string}}
 */
const rowRefusalOn = (row, code, detail, bundleId) =>
  ({ ok: false, reason: code, code, check: row.check, translation: row.translation, detail, bundleId });
/**
 * @param {RefusalRow} row @param {string} code @param {string} detail @param {string} bundleId
 * @param {SqlValue | undefined} objectType
 * @returns {RowRefusal & {bundleId: string, objectType: SqlValue | undefined}}
 */
const rowRefusalOnType = (row, code, detail, bundleId, objectType) =>
  ({ ok: false, reason: code, code, check: row.check, translation: row.translation, detail, bundleId, objectType });
/* The C-103 row this module answers through (R2: `NO_BUNDLE`, C-103.3), provenance's `PROVENANCE_ACT_CHECKS` (its R58),
   imported rather than moved, so one family stays in one file; its sentence is true at both sites. */
/** @param {"NO_BUNDLE"} code @param {string} detail @returns {RowRefusal} */
const actRefusal = (code, detail) => {
  const row = PROVENANCE_ACT_CHECKS[code];
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
};

/* ======================================================================= *
 * THE MODULE
 * ======================================================================= */

/** A host's provenance-routes instance (`provenanceRoutesOf`): the services R2, R4, R5, R6, R10 and R15 name. */
export class ProvenanceRoutes {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /** @type {RoutesPromotion} */ #promotion;
  /** @type {() => string} */ #now;
  /** @type {string} */ #instanceName;

  /**
   * @param {{storage: RoutesStorage, record: RecordCore, membership: Membership, promotion: RoutesPromotion,
   *          now?: (() => string) | undefined, instanceName?: string | undefined}} parts
   */
  constructor({ storage, record, membership, promotion, now, instanceName }) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    this.#promotion = promotion;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#instanceName = typeof instanceName === "string" && instanceName ? instanceName : "unnamed";
  }

  /** @param {string} q @param {...unknown} a @returns {SqlRow[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {SqlRow | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r[0] ?? null; }
  /** The one row an aggregate statement answers (`COUNT`, `MAX`), which it always answers.
   *  @param {string} q @param {...unknown} a @returns {SqlRow} */
  #aggregate(q, ...a) {
    const r = this.#one(q, ...a);
    if (!r) throw new TypeError("an aggregate statement answered no row");
    return r;
  }
  /** A row of this module's own table, decoded where it is read back (R4's columns).
   *  @param {SqlRow} r @returns {RouteMarkRow} */
  #markOf(r) { return /** @type {RouteMarkRow} */ (r); }

  /** This module's table (R12), created or brought up to shape. Called by the host at every boot; idempotent.
   *  @returns {{ok: true}} */
  migrate() {
    migrateProvenanceRoutes(this.#sql);
    return { ok: true };
  }

  /** REC-54 / D-200: rebuild the provenance chains of ONE bundle from the
   *  evidence its own capture record holds, through the plane's own write path.
   *
   *  Reports before it writes and writes nothing unless `apply` is set, because
   *  the dispositions this exists for are corrections to the REAL record and
   *  each one is a decision that wants its evidence read first.
   *
   *  A document that ALREADY has a chain is never touched — overwriting a
   *  recorded route with a derived one would destroy the better evidence and
   *  replace a witnessed chain with a reconstructed one.
   *
   *  The bundle is refused WHOLE when any document cannot be derived, on
   *  release()'s precedent: a register half-reconstructed is a record where the
   *  reader cannot tell which documents were established and which were skipped.
   */
  /**
   * @param {{bundleId?: string | null, apply?: boolean, author?: string | null, viewer?: string | null}} [args]
   * @returns {RebuildAnswer} never throws
   */
  provenanceChainRebuild({ bundleId = "", apply = false, author = null, viewer = null } = {}) {
    const who = String(author ?? "").trim();
    /* R3 · REC-158: a named MEMBER's act. A machine identity (a bearer's `token:<class>` stamp is nobody's name) is
       refused by the same name as no author, before anything is read. */
    if (!who || isMachineIdentity(who))
      return { ok: false, reason: "NO_AUTHOR",
               detail: who
                 ? localize("provenance-routes.index.who_is_a_machine_credential", "'{who}' is a machine credential. Reconstructing a provenance chain is a named member's act: the record must show which person decided that the evidence supported this route", { who: String(who.slice(0, 60)) })
                 : localize("provenance-routes.index.reconstructing_a_provenance_chain", "reconstructing a provenance chain is a named act: the record must show who decided that the evidence supported this route") };
    if (!bundleId)
      return actRefusal("NO_BUNDLE", localize("provenance-routes.index.pass_bundleid_id", "pass bundleId=<id>"));
    /* The bundle the viewer may see (membership R43; absent and unseen answer alike), and the row values a relabel
       falls back on where the carried document states none (record-core R41 and its `bundles` read contract, R37). */
    const head = this.#record.head(bundleId);
    const visible = !!head && this.#membership.inSight(bundleId, viewer);
    const dated = visible ? this.#one(`SELECT created, last_updated, criticality FROM bundles WHERE bundle_id=?`, bundleId) : null;
    const seen = head && visible
      ? { bundle_sha: head.bundleSha, object_type: head.type, group_id: head.groupId, title: head.title,
          current_state: head.currentState, prior_state: head.priorState,
          ...(dated || {}) }
      : null;
    if (!seen)
      return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId };
    const img = this.#record.readImage(bundleId);
    const raw = img ? img["data/provenance.json"] : undefined;
    if (typeof raw !== "string")
      return { ok: false, reason: "NO_REGISTER",
               detail: localize("provenance-routes.index.this_record_carries_no", "this record carries no readable data/provenance.json, so there is no capture record to derive from") };
    /** @type {unknown} */
    let reg;
    try { reg = JSON.parse(raw); } catch {
      return { ok: false, reason: "UNPARSABLE_REGISTER", detail: localize("provenance-routes.index.data_provenance_json_is_not", "data/provenance.json is not valid JSON") };
    }
    /** @type {ReadonlyArray<unknown> | null} */
    const docs = isRecord(reg) && isList(reg.documents) ? reg.documents : null;
    if (!docs)
      return { ok: false, reason: "NO_DOCUMENTS", detail: localize("provenance-routes.index.data_provenance_json_must_be", 'data/provenance.json must be {"documents": [...]}') };

    const at = secondOf(this.#now());
    const instanceName = this.#instanceName;
    /** @type {DocumentOutcome[]} */
    const report = [];
    /** @type {number[]} */
    const refused = [];
    let changed = 0;
    const next = docs.map((d, i) => {
      const existing = isRecord(d) ? d.provenance_chain : undefined;
      if (isRecord(d) && isList(existing) && existing.length) {
        report.push({ index: i, file: d.file ?? null, outcome: "already_recorded", hops: existing.length });
        return d;
      }
      const built = chainFromEvidence(d, { instanceName, at });
      if (!built.ok) {
        report.push({ index: i, file: fileOf(d), outcome: "undetermined", missing: built.missing });
        refused.push(i);
        return d;
      }
      changed++;
      report.push({ index: i, file: fileOf(d), outcome: "reconstructed",
                    hops: built.hops.length, who: built.hops.map((h) => h.who) });
      return { ...(isRecord(d) ? d : {}), provenance_chain: built.hops };
    });

    if (refused.length)
      return { ok: false, reason: "EVIDENCE_INSUFFICIENT", bundleId, documents: report,
               /* REC-63 / D-204: the honest route, named in the refusal that
                  needs it. Until now a bundle whose chain could not be
                  reconstructed had nowhere to go but `retire`, which asserts
                  something quite different — that the document is withdrawn.
                  It has somewhere to go now: the doubt is RECORDED at the state
                  the document already sits in, which is what DEC-56 settles. */
               route: routeFinding("information", this.#latestRouteMark(bundleId)),
               detail: localize("provenance-routes.index.the_capture_record_does_not", "the capture record does not hold a route for every document in this register, and a chain that cannot be reconstructed is UNDETERMINED rather than assumed. Nothing was written. Stating the route these bytes took would be an invention, which is the one thing this path exists to refuse. What CAN be done is to say so in the record: op=provenanceroute records a standing marker on this document that its route cannot be shown, leaving the document where it is (DEC-56, DEC-19).") };
    if (!apply || !changed)
      return { ok: true, bundleId, applied: false, changed, documents: report,
               /* REC-63: the marker travels with the report too, so an operator
                  deciding whether to rebuild sees whether this document already
                  carries a standing statement that its route cannot be shown. */
               route: routeFinding("information", this.#latestRouteMark(bundleId)),
               detail: changed ? localize("provenance-routes.index.pass_apply_1_to_write", "pass apply=1 to write these chains into the register")
                               : localize("provenance-routes.index.every_document_already_records", "every document already records a chain") };

    /* Through promote, the plane's own write path, carrying every other file
       BYTE-FOR-BYTE. bundle.md is NOT touched: this corrects the register, and
       inventing a state transition or a new last_updated to describe that would
       be a second claim nobody made. */
    const text = JSON.stringify({ ...(isRecord(reg) ? reg : {}), documents: next }, null, 2);
    const bytes = new TextEncoder().encode(text);
    /** @type {Array<{path: string, text: string, bytes: number, sha256: string}
     *              | {path: string, blobSha: string | null | undefined, sha256: string, bytes: number | undefined}>} */
    const carried = [];
    for (const path of this.#record.livePaths(bundleId) || []) {
      if (path === "data/provenance.json") continue;
      const f = this.#record.readFile(bundleId, path);
      if (!f) continue;
      const blob = "blobSha" in f ? f : null;
      carried.push("text" in f && typeof f.text === "string"
        ? { path, text: f.text, bytes: te.encode(f.text).length, sha256: f.sha256 }
        : { path, blobSha: blob ? blob.blobSha : undefined, sha256: f.sha256, bytes: blob ? blob.bytes : undefined });
    }
    /* `meta` is rebuilt from THE ROW THIS BUNDLE ALREADY HAS, not from the
       frontmatter, and the difference is not cosmetic: bundle.md is deliberately
       not touched here, so every one of these values must come back UNCHANGED,
       and reading them from the projection is what guarantees that. Deriving
       them from frontmatter instead made a bundle whose document omits `created`
       fail promote's NOT NULL — a correction to the register destroying the
       bundle's identity over a field this operation has no business touching. */
    const promoted = this.#promotion.promote({
      bundleId, base: seen.bundle_sha, snapKey: `${at.replace(/[-:]/g, "")}_${rand(4)}`,
      author: who,
      files: [{ path: "data/provenance.json", text, bytes: bytes.length,
                sha256: createSha256().update(bytes).hex() }, ...carried],
      /* D-563: the row's title and state are sent ONLY where the held document states none. `promote` now derives
         them from the document and refuses a label that contradicts it; relabelling from the ROW would refuse this
         correction on every bundle whose row an envelope once wrote apart from its bytes — M-172 counted 11 in `bio`
         (row `prior_state` null, document `collected`). Where the document states them the projection takes the
         document's value, which is the value the bundle's own bytes have always carried. */
      meta: { object_type: seen.object_type, group: seen.group_id,
              ...rowUnlessStated(carried, { title: seen.title, current_state: seen.current_state,
                                                   prior_state: seen.prior_state ?? null }),
              created: dated?.created, last_updated: dated?.last_updated,
              criticality: dated?.criticality ?? null },
    });
    if (!promoted.ok) return { ...promoted, bundleId, documents: report };
    /* `sha` is the promoted bundle's digest (promotion R1's `bundleSha`). Until N512 it read `promoted.sha`, a key
       `promote` never answers, so it was always null (PROVENANCE-ROUTES #1). */
    return { ok: true, bundleId, applied: true, changed, documents: report, sha: promoted.bundleSha ?? null };
  }
  /** The current finding for one bundle, or null when no assessment ever ran.
   *  Append-only: the highest `seq` is the current one and the ones before it
   *  stay readable, which is how correction moves forward here. */
  /** @param {string} bundleId @returns {RouteMarkRow | null} */
  #latestRouteMark(bundleId) {
    const r = this.#one(
      `SELECT * FROM provenance_route_marks WHERE bundle_id=? ORDER BY seq DESC LIMIT 1`, bundleId);
    return r ? this.#markOf(r) : null;
  }

  /** R5's read for one bundle: the latest mark read through `routeFinding`, for the reads that publish `route`
   *  beside a bundle (`op=list`, `op=audit`; once the retired legacy store's `#withRoute`). `objectType` is the bundle's. */
  /** @param {string} bundleId @param {unknown} objectType @returns {RouteFinding} */
  routeOf(bundleId, objectType) {
    return routeFinding(objectType, this.#latestRouteMark(bundleId));
  }

  /** R6 — the route-marker tally over one audit page (record-core R68's `page`: `{bundles: [{bundleId, type, state}],
   *  after, last}`), registered as the audit's `route` finding (see the block above `ROUTE_FINDING_KEY`). Reads the
   *  standing mark of each bundle the page names, over the page's own id range, kept for the page's ids only. */
  /** @param {TallyPage} [page] @returns {RouteTally} */
  routeTally({ bundles = [], after = "", last = null } = {}) {
    const page = isList(bundles) ? bundles.filter((b) => isObj(b)) : [];
    const ids = new Set(page.map((b) => b.bundleId));
    const top = last ?? (page.length ? page[page.length - 1]?.bundleId : null);
    /** @type {Map<SqlValue, RouteMarkRow>} */
    const marks = new Map(/** @type {Array<[SqlValue, RouteMarkRow]>} */ ([]));
    if (page.length)
      for (const m of this.#rows(
        `SELECT m.* FROM provenance_route_marks m
          WHERE m.bundle_id > ? AND m.bundle_id <= ?
            AND m.seq = (SELECT MAX(x.seq) FROM provenance_route_marks x WHERE x.bundle_id = m.bundle_id)`,
        String(after ?? ""), String(top))) {
        const mark = this.#markOf(m);
        if (ids.has(mark.bundle_id)) marks.set(mark.bundle_id, mark);
      }
    /** @type {RouteTallyCounts & {[finding: string]: number}} */
    const tally = { LOOKED_INDETERMINATE: 0, PRESENT: 0, NEVER_LOOKED: 0, notApplicable: 0 };
    /** @type {MarkedBundle[]} */
    const marked = [];
    let markedTotal = 0;
    for (const b of page) {
      const found = routeFinding(b.type, marks.get(b.bundleId) || null);
      if (!found.applies) { tally.notApplicable++; continue; }
      tally[String(found.finding)] = (tally[String(found.finding)] || 0) + 1;
      if (!found.marked) continue;
      markedTotal++;
      if (marked.length < ROUTE_TALLY_MARKED_MAX) marked.push({ bundleId: b.bundleId, state: b.state, ...found });
    }
    return { tally, marked, markedTotal, markedShown: marked.length, means: OBSERVATION_MEANS, note: ROUTE_TALLY_NOTE };
  }

  /** R15 (T51; K4259) — one document's standing route, for the screen that shows a document: the latest mark read
   *  through `routeFinding` (R5), so `NEVER_LOOKED` (nobody asked) and `PRESENT` (asked, and showable) read apart. The
   *  bundle is resolved through the viewer gate (membership R43); absent and unseen answer alike, by the reason
   *  `provenanceChainRebuild` gives them. A bundle that is not information answers `routeFinding`'s not-applicable
   *  statement, so `route` is never absent. A read: it appends nothing and moves nothing. */
  /** @param {{bundleId?: string | null, viewer?: string | null}} [args] @returns {RouteOfAnswer} */
  provenanceRouteOf({ bundleId = "", viewer = null } = {}) {
    const id = String(bundleId ?? "");
    const gate = viewerPredicate(viewer);
    const seen = id ? this.#one(
      `SELECT bundle_id, object_type, current_state FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
      id, ...gate.args) : null;
    if (!seen) return { ok: false, reason: "NO_SUCH_BUNDLE", bundleId: id };
    return { ok: true, bundleId: id, state: seen.current_state, objectType: seen.object_type,
             route: routeFinding(seen.object_type, this.#latestRouteMark(id)) };
  }

  /** R10 — this module's figure for `op=stats` and purge's proof (record-core R63), as the retired legacy store's
   *  `#counts` took it: `routeMarks`, keyed on `bundle_id`. `hid` (`{sql, args}`, the bundles the caller may not see,
   *  or null for a whole count) drops the rows naming a hidden bundle; a row whose column is null names none and is
   *  counted (`NULL NOT IN (…)` is NULL, so the column is read through COALESCE). Writes nothing. */
  /** @param {Hid | null} [hid] @returns {CountsAnswer} */
  counts(hid = null) {
    const hidden = isObj(hid) && typeof hid.sql === "string";
    const n = this.#aggregate(
      `SELECT count(*) AS c FROM provenance_route_marks${hidden && hid ? ` WHERE COALESCE(bundle_id, '') NOT IN ${hid.sql}` : ""}`,
      ...(hidden && hid && isList(hid.args) ? hid.args : [])).c;
    return { routeMarks: Number(n) };
  }

  /** REC-63 / DEC-56: ASSESS one document's provenance route and record what was
   *  found — the act DEC-56's ruling licenses and D-204 said had nowhere to go.
   *
   *  IT RUNS THE SAME DERIVATION `op=provenancechain` RUNS, through the same
   *  `Store.chainFromEvidence`, and that is the point rather than a convenience:
   *  the marker must say the route cannot be shown for exactly the registers the
   *  reconstruction path refuses to invent a chain for, or the two would disagree
   *  about one fact and a member would have to know which to believe.
   *
   *  IT WRITES NOTHING INTO THE BUNDLE. No state moves, no file changes, no sha
   *  changes — the whole shape of DEC-56(b) is that the document stays where the
   *  group put it. `test/m/provenance-routes/chain-route.test.mjs` (R4) asserts the
   *  head (bundle_sha, current_state) is identical across a marking.
   *
   *  A REPEAT THAT FOUND THE SAME THING APPENDS NOTHING. The record adds when
   *  something changed; a second identical row would be the record repeating
   *  itself rather than saying anything, and it would let a caller grow the log
   *  without limit. */
  /** @param {{bundleId?: string | null, author?: string | null, viewer?: string | null}} [args] @returns {AssessAnswer} */
  provenanceRouteAssess({ bundleId = "", author = null, viewer = null } = {}) {
    /* The helper sits ABOVE the region marker so its own variable-coded return is
       not inside the governed span — PL-15's and PL-14's convention, and the
       reason arm C of the DEC-49 guard (deleted at T20) could COMPARE every code below rather than read past it. */
    /** @param {keyof typeof ROUTE_MARK_CHECKS} code @param {string} detail */
    const refusal = (code, detail) => rowRefusal(ROUTE_MARK_CHECKS[code], code, detail);
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-route-mark
     *
     * THE SPAN `ROUTE_MARK_CHECKS`' four rows name (REC-71): the DOOR, and only
     * the door — is there a named member, and is there a captured document to
     * assess. Everything below this region is the assessment itself, which
     * REFUSES NOTHING BY DESIGN: an unreadable register is the marker's own
     * subject and not a complaint, so conscripting the rest of this method into
     * the family with a whole-function `where` would claim a span whose set
     * grows with the method and whose refusals are not this family's. */
    /* REC-158 (R4, as R3): a MACHINE principal is refused too, by the same row. The act is a named member's, and
       a bearer credential's `token:<class>` stamp is nobody's name (Membership v2 §4.10's provenance pair). */
    if (!who || isMachineIdentity(who))
      return refusal("ROUTE_MARK_NO_AUTHOR",
        who ? localize("provenance-routes.index.who_is_a_machine_credential_2", "'{who}' is a machine credential. Recording that a route cannot be shown is a named member's act: the record must show which person assessed the evidence and found it did not support a route, and a credential's class is nobody's name.", { who: String(who.slice(0, 60)) })
            : localize("provenance-routes.index.recording_that_a_route_cannot", "recording that a route cannot be shown is a named act: the record must show who assessed the evidence and found it did not support a route. A standing statement with nobody's name on it is not a statement."));
    if (!bundleId)
      return refusal("ROUTE_MARK_NO_BUNDLE", localize("provenance-routes.index.pass_bundleid_id", "pass bundleId=<id>"));
    const gate = viewerPredicate(viewer);
    const seen = this.#one(
      `SELECT bundle_id, object_type, current_state FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
      bundleId, ...gate.args);
    if (!seen)
      return rowRefusalOn(ROUTE_MARK_CHECKS.ROUTE_MARK_NO_SUCH_BUNDLE, "ROUTE_MARK_NO_SUCH_BUNDLE",
        localize("provenance-routes.index.no_document_of_that_name", "no document of that name is in the record, or none this viewer may see — the two answer identically here, as they do on every read addressed to a record (REC-25/D-15)."),
        bundleId);
    if (seen.object_type !== "information")
      return rowRefusalOnType(ROUTE_MARK_CHECKS.ROUTE_MARK_NOT_A_DOCUMENT, "ROUTE_MARK_NOT_A_DOCUMENT",
        localize("provenance-routes.index.this_record_is_a_string", "this record is a {String}, and only a captured document travelled a route to get into the record. Marking one would put a doubt on every question in the store, which says nothing about any of them.", { String: String(String(seen.object_type).slice(0, 40)) }),
        bundleId, seen.object_type);
    /* END DEC-49 REGION is-route-mark */

    /* THE REGISTER IS READ, AND EVERY WAY IT CAN FAIL TO READ IS A FINDING
       RATHER THAN A REFUSAL. This is the ruling applied literally: a register we
       cannot read is precisely a route we cannot show, so the honest act is to
       record that, not to decline to answer. `op=provenancechain` refuses these
       same three conditions and is right to — it is being asked to WRITE a
       chain. The two ops meet one fact and carry opposite obligations. */
    const img = this.#record.readImage(bundleId);
    const raw = img ? img["data/provenance.json"] : undefined;
    let registerState = "readable";
    /** @type {ReadonlyArray<unknown>} */
    let docs = [];
    if (typeof raw !== "string") registerState = "absent";
    else {
      /** @type {unknown} */
      let reg = null;
      try { reg = JSON.parse(raw); } catch { reg = undefined; }
      if (reg === undefined) registerState = "unparsable";
      else if (!isRecord(reg) || !isList(reg.documents)) registerState = "no_documents";
      else if (!reg.documents.length) registerState = "empty";
      else docs = reg.documents;
    }

    /** @type {DocumentOutcome[]} */
    const documents = [];
    let undetermined = 0;
    for (let i = 0; i < docs.length; i++) {
      const d = docs[i];
      const existing = isRecord(d) ? d.provenance_chain : undefined;
      if (isList(existing) && existing.length) {
        documents.push({ index: i, file: fileOf(d), outcome: "recorded", hops: existing.length });
        continue;
      }
      const built = chainFromEvidence(d, { instanceName: "unassessed", at: "1970-01-01T00:00:00Z" });
      if (built.ok) {
        documents.push({ index: i, file: fileOf(d), outcome: "derivable" });
        continue;
      }
      undetermined++;
      documents.push({ index: i, file: fileOf(d), outcome: "undetermined", missing: built.missing });
    }

    /* THE BUNDLE-LEVEL FINDING. Any document whose route cannot be shown makes
       the BUNDLE's route unshowable — the same whole-register posture
       `provenanceChainRebuild` takes, and for the same reason: a register half
       established is one where the reader cannot tell which half. */
    const finding = (registerState !== "readable" || undetermined > 0)
      ? "LOOKED_INDETERMINATE" : "PRESENT";
    const at = secondOf(this.#now());
    const docsJson = JSON.stringify(documents);

    const prev = this.#latestRouteMark(bundleId);
    const same = prev && prev.finding === finding && prev.register_state === registerState
      && prev.undetermined === undetermined && prev.documents_n === docs.length
      && prev.documents === docsJson;
    if (!same) {
      const seq = Number(this.#aggregate(
        `SELECT COALESCE(MAX(seq), 0) AS m FROM provenance_route_marks WHERE bundle_id=?`, bundleId).m || 0) + 1;
      this.#sql.exec(
        `INSERT INTO provenance_route_marks
           (bundle_id, seq, at, by, finding, state_at, register_state, undetermined, documents_n, documents)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        bundleId, seq, at, who, finding, seen.current_state, registerState, undetermined, docs.length, docsJson);
    }
    return {
      ok: true, bundleId, appended: !same,
      route: routeFinding("information", this.#latestRouteMark(bundleId)),
      documents,
      detail: same ? localize("provenance-routes.index.this_assessment_found_exactly", "this assessment found exactly what the last one found, so nothing was appended: the record adds when something changed rather than repeating itself")
                   : finding === "LOOKED_INDETERMINATE"
                     ? localize("provenance-routes.index.recorded_this_documents_route", "recorded: this document's route cannot be shown from the evidence held. Its state has NOT moved and no byte of it was touched")
                     : localize("provenance-routes.index.recorded_every_document_in", "recorded: every document in this register can show its route"),
    };
  }

  /* ===================================================================== *
   * REC-116 / IC-120 — THE READ THE MARKER NEVER HAD.
   * ===================================================================== *
   *
   * REC-69's DELEGATION of 2026-08-09 asked one question — *which documents in
   * this instance carry a standing `LOOKED_INDETERMINATE` marker* — and the
   * INDEX for it landed 2026-08-08, one day before the sweep that would have
   * caught it. The reader never did. For 39 days `op=provenanceroute` was
   * `mutating: true`, a WRITE, `query.mjs` named this table ZERO times, and a
   * group wanting to know where its own record's provenance was doubted had to
   * page the whole store and count for itself. This is that reader.
   *
   * IT ANSWERS THE DELEGATED QUESTION AND NOT A WIDER ONE, AND THAT IS A
   * DECISION RATHER THAN AN OMISSION. `finding` is NOT a caller parameter: it is
   * bound from the constant below. A caller-chosen finding would have needed a
   * refusal for a value outside the stored vocabulary, and therefore a fifth
   * DEC-49 code minted for a READ — but the stronger reason is the row's own
   * warning. The cheapest wrong answer here is *an op that returns every
   * document with any route row at all*: non-empty, plausible, and not the
   * question. An op that cannot be ASKED for that cannot drift into it.
   *
   * ============ WHY THIS IS NOT `WHERE finding = 'LOOKED_INDETERMINATE'` =====
   *
   * THE TABLE IS APPEND-ONLY AND CORRECTION MOVES FORWARD (DEC-19, and the
   * schema comment says so). A document marked at `seq` 1 and re-assessed
   * showable at `seq` 2 has NO STANDING MARKER — the doubt was raised and then
   * answered. A bare `finding = ?` returns every document that EVER carried the
   * marker, which would publish a standing doubt over documents whose route the
   * record can now show. That is the record claiming more than it can support,
   * which `CLAUDE.md` ranks worse than a missing feature. So the predicate
   * carries the same `MAX(seq)` clause `routeTally` and `#latestRouteMark`
   * already use — three readers, one rule about what "current" means.
   *
   * ============ THE TWO FACTS THIS CONSTRUCT EXISTS TO SEPARATE =============
   *
   * *The op returned nothing* and *no document carries a marker* are DIFFERENT
   * FACTS, and an empty list that cannot say which is the unearned absence this
   * whole design was written against — D-129's vocabulary, `OBSERVATION-LOG-
   * DESIGN.md` §5.1's three causes, and `Store.routeFinding`'s own NEVER_LOOKED
   * branch are all the same rule. An empty page therefore always carries a
   * CAUSE, taken in order, and each one is a different statement about the
   * world:
   *
   *   `no_documents_visible`  this viewer can see no captured document at all,
   *                           so the question is not askable of them. Covers a
   *                           DENY stamp and an empty store, and those two are
   *                           deliberately indistinguishable — REC-25/D-15.
   *   `never_assessed`        documents exist and NOT ONE has ever been
   *                           assessed. NEVER_LOOKED, at the level of the whole
   *                           instance. This is the cause that is NOT "no
   *                           document carries a marker".
   *   `none_standing`         assessments exist and every one of them found the
   *                           route showable. THIS, and only this, is the
   *                           earned statement that no document carries a
   *                           marker — earned because somebody looked.
   *   `page_exhausted`        the caller paged past the last marked document.
   *                           An artefact of the cursor, not a fact about the
   *                           record, and saying so stops a reader banking it.
   *
   * AND `never_assessed` IS PUBLISHED EVEN WHEN THE PAGE IS FULL, because a
   * roster of marked documents drawn over a corpus half of which nobody ever
   * assessed is an answer whose COMPLETENESS is undetermined. `complete` says
   * which of those two the caller is holding. Sparse is the normal condition at
   * every level and absence at one level is not evidence of absence at the next.
   *
   * ============ THE FENCE =================================================
   *
   * A route mark names a DOCUMENT the group holds, so the page is resolved
   * through the viewer gate and a row naming a bundle this viewer cannot see —
   * or one that no longer exists — is WITHHELD WHOLE and counted nowhere. That
   * is REC-103's row-whole withholding at the document level and `op=airuns`'
   * rule for a collection read: absent, byte-identically to a row that never
   * existed. Nothing here publishes how many rows were withheld, because that
   * count is itself the disclosure.
   *
   * WHAT THIS FENCE WITHHOLDS. A route mark can only ever name an `information`
   * bundle (the write refuses every other type with ROUTE_MARK_NOT_A_DOCUMENT),
   * and `viewerPredicate` (membership R43) withholds such a bundle when it
   * belongs to a project the viewer may not see whole (record-core R34's
   * `project`; N426): from a member outside it, and since D54 (K2408) from the
   * founder and every administrator neither invited nor joined to a HIDDEN
   * project. An unrecognised viewer gets `0=1` and the read fails closed. The
   * gate is the only place that rule lives, so this read asks it and never
   * restates it. */

  /** @param {{after?: string | null, limit?: unknown, viewer?: string | null}} [args] @returns {MarkedPage} */
  provenanceRoutesMarked({ after = "", limit = null, viewer = null } = {}) {
    const gate = viewerPredicate(viewer);
    const asked = ROUTE_MARKED_FINDING;
    const after0 = String(after ?? "");
    /* THE BOUND IS APPLIED AND PUBLISHED. A bound applied and not published is
       REC-57's defect and it is not being re-created here. */
    const want = Number(limit);
    const n = Number.isFinite(want) && want > 0
      ? Math.min(Math.floor(want), ROUTE_MARKED_LIMIT_MAX)
      : ROUTE_MARKED_LIMIT_DEFAULT;

    /* One row over the bound, so `more` is MEASURED rather than inferred from a
       full page — a page that happens to be exactly `n` long is not evidence
       that there is another one. */
    /* THE PAGE STATEMENT IS WRITTEN INLINE, AND IT WAS A CONSTANT UNTIL AN
       INSTRUMENT SAID OTHERWISE. Holding it in `Store.ROUTE_MARKED_PAGE_SQL` read
       well and let the query-plan driver extract it — but `derivation-bounds`'
       D-365 arm grades every published `truncated` against the SQL OF THE ROW
       SOURCE IT WAS MEASURED OVER, and it read that SQL at the `#rows(` call
       (that legacy suite, `derivation-bounds.test.mjs`, was deleted at T20).
       With the statement behind a constant the arm reported
       `provenanceRoutesMarked:raw (no SQL LIMIT)` — a TRUE reading of what it
       could see, over a source that has carried `LIMIT ?` all along. The bound
       was real and invisible, which is the same defect as an unbounded read for
       every purpose that instrument serves. Inlining is this file's house shape
       for every other `#rows` call, so the deviation was mine; the driver still
       extracts these exact bytes (M-49), just from the call rather than from a
       constant. */
    const raw = this.#rows(
      `SELECT m.* FROM provenance_route_marks m
        WHERE m.finding = ?
          AND m.bundle_id > ?
          AND m.seq = (SELECT MAX(x.seq) FROM provenance_route_marks x WHERE x.bundle_id = m.bundle_id)
        ORDER BY m.bundle_id
        LIMIT ?`, asked, after0, n + 1).map((r) => this.#markOf(r));
    const truncated = raw.length > n;
    const page = truncated ? raw.slice(0, n) : raw;

    /* The gate, over the PAGE'S OWN ID RANGE so this cannot become an unbounded
       scan of the bundles table — `routeTally`'s shape, and for the same reason. */
    /** @type {Map<unknown, SqlRow>} */
    const seen = new Map(/** @type {Array<[unknown, SqlRow]>} */ ([]));
    if (page.length)
      for (const b of this.#rows(
        `SELECT b.bundle_id, b.current_state, b.object_type FROM bundles b
          WHERE b.bundle_id > ? AND b.bundle_id <= ? AND (${gate.sql})`,
        after0, page[page.length - 1]?.bundle_id, ...gate.args))
        seen.set(b.bundle_id, b);

    /** @type {MarkedDocument[]} */
    const documents = [];
    for (const m of page) {
      const b = seen.get(m.bundle_id);
      if (!b) continue;                      /* withheld whole, counted nowhere */
      documents.push({
        bundleId: m.bundle_id, state: b.current_state,
        ...routeFinding(b.object_type, m),
      });
    }

    /* THE CURSOR ADVANCES OVER WHAT WAS EXAMINED, NOT OVER WHAT WAS RETURNED.
       If it advanced over the returned rows, a withheld row would be re-read on
       every page and a caller whose whole page was withheld would loop forever
       on the same cursor.

       THE KEYS ARE `limit` / `truncated` / `cursor` AND NOT A NEW SPELLING, AND
       THAT WAS A CORRECTION RATHER THAN A CHOICE. This op's first draft published
       `more` and `nextAfter`, which read perfectly well and are used nowhere else
       in this plane. `meaning-bounds.test.mjs` (a legacy suite, deleted at T20) judged the op BARE — *a collection
       off an unbounded row source with no bound published* — and it was RIGHT by
       its own vocabulary: `MORE_KEY` knows `truncated`, `cursor`, `hasMore` and
       five more, and knows neither of the two this method had invented. The
       ratchet was not widened to admit them. REC-57's whole point is that every
       capped op settles its two questions IN ONE SHAPE, so a new read inventing a
       second spelling is the hand-copy defect arriving in a key name — and the
       instrument caught it the first time it ran. */
    const cursor = truncated && page.length ? page[page.length - 1]?.bundle_id ?? null : null;

    /* ============ THE CENSUS, ALL OF IT THROUGH THE SAME GATE ==============
       It is a GROUP BY over the standing rows rather than a count of the asked
       finding, and that is deliberate: a `finding = ?` count can only report
       what it was told to look for, so a third finding arriving in this table
       would be invisible to it and would silently shrink `assessed`. Inverting
       the question — report every finding that is actually standing — is the
       *invert, do not lengthen a list* rule, and it costs this one statement the
       use of the index. That is stated rather than hidden: the INDEX serves the
       PAGE above, which is the read the delegation asked for. */
    /** @type {{[finding: string]: number}} */
    const standing = {};
    for (const r of this.#rows(
      `SELECT m.finding AS f, COUNT(*) AS n FROM provenance_route_marks m
         JOIN bundles b ON b.bundle_id = m.bundle_id
        WHERE m.seq = (SELECT MAX(x.seq) FROM provenance_route_marks x WHERE x.bundle_id = m.bundle_id)
          AND b.object_type = 'information'
          AND (${gate.sql})
        GROUP BY m.finding`, ...gate.args))
      standing[String(r.f)] = Number(r.n);

    const documentsVisible = Number(this.#aggregate(
      `SELECT COUNT(*) AS n FROM bundles b WHERE b.object_type = 'information' AND (${gate.sql})`,
      ...gate.args).n);
    const assessed = Object.values(standing).reduce((a, b) => a + b, 0);
    const marked = standing[asked] || 0;
    const neverAssessed = Math.max(0, documentsVisible - assessed);

    /* The cause ladder. Order matters and each rung is a different statement. */
    /** @type {keyof typeof ROUTE_MARKED_CAUSES | null} */
    let cause = null;
    if (!documents.length) {
      cause = documentsVisible === 0 ? "no_documents_visible"
            : assessed === 0         ? "never_assessed"
            : marked === 0           ? "none_standing"
            :                          "page_exhausted";
    }

    return {
      ok: true,
      finding: asked, means: FINDING_MEANS.LOOKED_INDETERMINATE,
      documents, returned: documents.length,
      limit: n, after: after0, cursor, truncated,
      /* `marked` is the TOTAL standing at this finding, beside a page bounded at
         `limit` — the two are different numbers and publishing only the page's
         would be REC-57's defect. */
      census: {
        documents_visible: documentsVisible,
        assessed, never_assessed: neverAssessed,
        standing, marked,
      },
      /* WHY THE ANSWER LOOKS THE WAY IT DOES, IN WORDS, ALWAYS. */
      cause,
      complete: neverAssessed === 0,
      says: !documents.length
        ? (cause ? ROUTE_MARKED_CAUSES[cause] : undefined)
        : word("provenance-routes.says.document_record_carry", { marked: String(marked), s: String(marked === 1 ? "" : "s") }),
      completeness: neverAssessed === 0
        ? word("provenance-routes.completeness.captured_document_viewer")
        : localize("provenance-routes.index.neverassessed_of_documentsvisible_captured_documents", "{neverAssessed} of {documentsVisible} captured documents have NEVER been assessed — NEVER_LOOKED, which is the ABSENCE OF THE QUESTION HAVING BEEN ASKED and not a finding that their routes can be shown. This roster is complete over what was assessed and says nothing about the rest", { neverAssessed: String(neverAssessed), documentsVisible: String(documentsVisible) }),
    };
  }
}

/** @type {WeakMap<object, ProvenanceRoutes>} */
const instances = new WeakMap();

/** The one provenance-routes instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on
 *  the first call only. At creation it declares its table to purge (R12; record-core R21), and registers the
 *  route-marker tally as the audit's `route` finding (R6; record-core R68) and its figure (R10; record-core R63), each
 *  under this module's name. The composition root builds it after `provenance`, so `routeMarks` follows `register`
 *  in `op=stats` (R10). */
/**
 * @param {RoutesHost} host
 * @param {RoutesDeps} [deps]
 * @returns {ProvenanceRoutes}
 */
export function provenanceRoutesOf(host, deps) {
  let p = instances.get(host);
  if (!p) {
    /** @type {RoutesDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host);
    const made = new ProvenanceRoutes({ ...d, storage: d.storage || host.storage, record, membership, promotion });
    p = made;
    instances.set(host, made);
    record.declarePurge(PROVENANCE_ROUTES_MODULE, [...PROVENANCE_ROUTES_TABLES]);
    /* R6, record-core R68: the route-marker tally beside every audit page, under `route`. */
    record.registerAuditFinding(PROVENANCE_ROUTES_MODULE, ROUTE_FINDING_KEY, (page) => routeFindingValue(made.routeTally(page)));
    /* R10, record-core R63: this module's figure for `op=stats` and purge's proof. */
    record.registerCounts(PROVENANCE_ROUTES_MODULE, ["routeMarks"], (hid) => made.counts(hid));
  }
  return p;
}

export { provenanceRouteOps } from "./ops.mjs";
