/* doctypes — the content types, split from docprofile by copy (T33-13; K617); eight since
 * T35-12 added `policy`.
 *
 * What kind of document a capture is, what is in it, and whether a change between two
 * readings of it is meaningful. Each type recognises a document by the vocabulary the
 * active jurisdiction profiles supply (`ctx.view`), through docprofile's shared helpers,
 * and holds no place's vocabulary itself (R3, R20).
 *
 * THE ORDER IS LOAD-BEARING (R1). docprofile's `doctypeFor` takes the first type that
 * matches at CERTAIN, so registration order decides a certain/certain tie. Minutes come
 * before the agenda (an agenda packet can be both; the rarer reading is offered first),
 * the substance types before the directory (a report carrying a contact block is a
 * report first), `policy` after `regulation` (an ordinance or code section is read as law and
 * a staff report citing a policy as a report, before either is read as a policy), and
 * `generic`, the one fallback, last. The reasons are recorded at each
 * type's own header and at docprofile's registry, where this order was first measured.
 *
 * This module does not register itself anywhere: `registerDoctypes(register)` is how a
 * composition root (the plane) wires the types into docprofile's registry (R2). */
/** @import { EntityFacts } from "../docprofile/doctypes/index.mjs" */
/**
 * Where in the document a reference was read (R7): docprofile's `ReadingSource` (what `ctx.locate` answered, IC-1's
 * element reference). This module only hands it on, unread, and never composes one (R7), so it names docprofile's own
 * kind rather than restating it.
 * @typedef {import("../docprofile/doctypes/index.mjs").ReadingSource} Source
 */
/**
 * The locator a reader is handed: docprofile's `Locate`, the source of the container part an offset into `ctx.text`
 * falls in, or null.
 * @typedef {import("../docprofile/doctypes/index.mjs").Locate} Locate
 */
/**
 * The work counter docprofile hands `detect` and `parse` (R40): a type adds the characters it examines.
 * @typedef {Object} WorkCount
 * @property {number} chars
 */
/**
 * What a type is handed (R3, R7, R8, R40): docprofile's reading context, named as docprofile's own `DoctypeContext` so
 * the two state it alike — the registry seam hands each type the whole `DoctypeContext`, and this module reads of it only
 * `text`, `view` (through docprofile's reader view), `locate`, `at`, `now`, `work` and `alsoSatisfies` (and `pages`,
 * `window` where it reads a large text by windows, R37, R40).
 * @typedef {import("../docprofile/doctypes/index.mjs").DoctypeContext} DoctypeCtx
 */
/**
 * An entity a type read in a document (docprofile's `entity`): a stable `key`, the `facts` whose change might mean
 * something (`F`, each type's own, a shape of `EntityFacts`; `EntityFacts` itself when the type reads no typed facts),
 * and where it was read (R7). A refinement of docprofile's own `Entity` (its `facts` are `EntityFacts`), so docprofile's
 * `entity`, `readAgain` and `diffEntities` take and hand back these.
 * @template {EntityFacts} [F=EntityFacts]
 * @typedef {Object} Entity
 * @property {string} key
 * @property {string} kind
 * @property {string} label
 * @property {F} facts
 * @property {Source} [source]
 * @property {Array<Source | null>} [occurrences]
 */
/**
 * One content type (R3, R4): `D` is what its `detect` answers, `P` what its `parse` reads, `A` what its `assess` of two
 * parses answers.
 * @template D, P, A
 * @typedef {Object} Doctype
 * @property {string} key
 * @property {string} label
 * @property {number} version
 * @property {boolean} [fallback]
 * @property {string} contract
 * @property {(ctx: DoctypeCtx) => D} detect
 * @property {(ctx: DoctypeCtx) => P} parse
 * @property {(before: P, after: P, ctx?: DoctypeCtx) => A} assess
 */
import meetingCalendar from "./meeting-calendar.mjs";
import meetingMinutes from "./meeting-minutes.mjs";
import meetingAgenda from "./meeting-agenda.mjs";
import staffReport from "./staff-report.mjs";
import regulation from "./regulation.mjs";
import policy from "./policy.mjs";
import staffDirectory from "./staff-directory.mjs";
import generic from "./generic.mjs";

/** @typedef {typeof meetingCalendar | typeof meetingMinutes | typeof meetingAgenda | typeof staffReport | typeof regulation | typeof policy | typeof staffDirectory | typeof generic} AnyDoctype */
/**
 * A registry's `register` function (R2).
 * @typedef {(type: AnyDoctype) => void} RegisterFn
 */
/**
 * A registry passed whole (`makeRegistry()`'s): its `register`, and `all`, the types it already holds, where it has one.
 * @typedef {Object} RegistryLike
 * @property {RegisterFn} register
 * @property {() => Array<{key: string} | null | undefined>} [all]
 */
/**
 * What `registerDoctypes` did: how many types it added, and why none, when none.
 * @typedef {Object} Registered
 * @property {number} registered
 * @property {string | null} why
 */

/** The eight types in their registration order (R1). Frozen: the order is a fact other
 *  modules rest on, not a list a caller may edit. */
/** @type {ReadonlyArray<AnyDoctype>} */
export const DOCTYPES = Object.freeze([meetingCalendar, meetingMinutes, meetingAgenda, staffReport, regulation, policy,
                                       staffDirectory, generic]);

/* Which registrations have already received the types. A `register` function is
   remembered by identity; a registry object (`makeRegistry()`'s, passed whole) also by
   the members it already holds, so a second call, through either, adds nothing. */
/** @type {WeakSet<object>} */
const REGISTERED = new WeakSet();

/** Register every type, once each, in R1's order (R2). `register` is a registry's
 *  `register` function, or the registry itself (anything with a `register` method).
 *  Called again on the same registry it registers nothing, and says how many it added.
 *  @param {RegisterFn | RegistryLike} register
 *  @returns {Registered}
 *  @throws {TypeError} when `register` is neither a function nor anything with a `register` method */
export function registerDoctypes(register) {
  const target = register && typeof register === "object" && typeof register.register === "function" ? register : null;
  const fn = target ? /** @param {AnyDoctype} m */ (m) => target.register(m) : register;
  if (typeof fn !== "function")
    throw new TypeError("registerDoctypes needs a registry's register function, or the registry itself");
  const key = target || register;
  if (REGISTERED.has(key)) return { registered: 0, why: "the types are already registered here" };
  /** @type {Set<string | null | undefined>} */
  const held = target && typeof target.all === "function" ? new Set(target.all().map((m) => m && m.key)) : new Set();
  let n = 0;
  for (const t of DOCTYPES) {
    if (held.has(t.key)) continue;
    fn(t);
    n++;
  }
  REGISTERED.add(key);
  if (target && typeof target.register === "function") REGISTERED.add(target.register);
  return { registered: n, why: n ? null : "every type was already held by this registry" };
}

export { meetingCalendar, meetingMinutes, meetingAgenda, staffReport, regulation, policy, staffDirectory, generic };
