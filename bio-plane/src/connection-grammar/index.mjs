// @ts-check
/* connection-grammar (layer 1; T33-5, K1470, K1486, K1487): the one shape every relationship the record holds is
   presented in, the registry of who owns each kind and what members call it, and the bounds and rules of walking
   them. It holds no relationship and walks nothing (R16). This is the module's one entry; the default registry is
   the one the plane wires (R5), and each part is in its own file. */
import { createRegistry } from './registry.mjs';

export { CLASSES, DECLARED_LABEL, HUNCH_LABEL, LOWEST_GRADE, derivedId, isRecordId } from './shape.mjs';
export { FORBIDDEN_WORDS, createRegistry } from './registry.mjs';
export { BOUNDS, depthOf, exhausted, EXHAUSTION_REASONS, hubBoundOf } from './bounds.mjs';
export { chainGrade, chainLabel, orderPaths } from './walk.mjs';
export { ownerConformance } from './conformance.mjs';

/** @import { Connection, KindEntry, Refusal } from './shape.mjs' */
/** @typedef {{readonly [member: string]: unknown}} Members a value read member by member */
/**
 * A kind an owner registers: its name, the members' word for it and its class (R2).
 * @typedef {Object} KindDecl
 * @property {string} kind
 * @property {string} word
 * @property {string} class one of `CLASSES`
 */
/**
 * What an owner's read is handed (R6–R8): the node, the kinds asked, the date, the page, the member reading and the
 * working inquiry the walk runs in, or null. `at` is `civil-time`'s date-time; `page` is the owner's own `next`. A read
 * through a registry hands on whatever its caller gave, a host among it, unchanged (R19), so `scope` may be absent.
 * @typedef {Object} NeighboursArgs
 * @property {string} node
 * @property {string[] | undefined} [kinds]
 * @property {unknown} at
 * @property {unknown} [page]
 * @property {unknown} [viewer] the member reading; the battery also asks with none (R7)
 * @property {unknown} [scope]
 */
/**
 * An owner's read. Its answer is judged at the interface, never trusted: a registry refuses one that breaks the
 * contract whole (R19), and the battery reports it (R9).
 * @typedef {(args: NeighboursArgs) => unknown} NeighboursRead
 */
/**
 * What an owner registers (R2).
 * @typedef {Object} OwnerRegistration
 * @property {string} owner
 * @property {KindDecl[]} kinds
 * @property {NeighboursRead} neighbours
 */
/**
 * A read through the registry: the owner to ask, and what that owner's read is handed, unchanged (R19): the host the
 * owner answers for among it, when the caller names one.
 * @typedef {Object} NeighboursCall
 * @property {string} owner
 * @property {string} node
 * @property {string[] | undefined} [kinds]
 * @property {unknown} at
 * @property {unknown} [page]
 * @property {unknown} [viewer] the member reading; a read with none is refused (R7)
 * @property {unknown} [scope]
 * @property {unknown} [host] the host the owner answers for, handed on unchanged
 */
/**
 * An answer that keeps the neighbours contract (R6, R20): its items, or a hub named by its set size with none.
 * @typedef {Object} NeighboursAnswer
 * @property {Connection[]} items
 * @property {unknown} [next] the owner's own page, handed back to it as `page`
 * @property {unknown} [truncated]
 * @property {{set_size: number, why: string}} [hub]
 * @property {{what: string, why: string}[]} [unread]
 */
/**
 * One way an answer breaks the contract: the check it fails, and why.
 * @typedef {Object} Failure
 * @property {string} check
 * @property {string} why
 */
/**
 * An owner's answer refused whole, naming the failed checks (R19).
 * @typedef {Object} Nonconforming
 * @property {'OWNER_NONCONFORMING'} refused
 * @property {string} why
 * @property {Failure[]} failures
 */
/**
 * One connection checked against the shape and the registry (R1).
 * @typedef {{ok: true} | {ok: false, errors: {field: string, why: string}[]}} Checked
 */
/**
 * A registry of owners (R2–R5, R19).
 * @typedef {Object} Registry
 * @property {(arg: unknown) => ({ok: true, owner: string} | Refusal)} registerOwner
 * @property {() => {owner: string, kinds: KindDecl[]}[]} owners
 * @property {(kind: unknown) => (KindEntry | null)} kindOf
 * @property {(c: unknown) => Checked} checkConnection
 * @property {(arg: NeighboursCall) => (NeighboursAnswer | Refusal | Nonconforming)} neighbours
 */
/**
 * An owner's fixture (R9): metadata over its own data, each id one of its connections at `node`.
 * @typedef {Object} Fixture
 * @property {string} node
 * @property {unknown} at `civil-time`'s date-time
 * @property {string[]} [kinds] the kinds asked; all the owner's when absent
 * @property {string} [in] in at the date
 * @property {string} [out] out at the date
 * @property {string} [undetermined] undetermined at the date
 * @property {{sees: unknown, blind?: unknown}} viewers one who may see the fenced item, one who may not
 * @property {string} [fenced]
 * @property {string[]} expected the complete set of ids `sees` gets
 * @property {string | null} [scope] the working inquiry
 * @property {string} [hunch] a hunch held in that inquiry
 * @property {{node: string, at?: unknown}} [hub] a node answered as a hub
 */
/**
 * What an owner may declare its kinds cannot show (R9, N560).
 * @typedef {Object} Declares
 * @property {boolean} [undated]
 * @property {boolean} [group_wide]
 */
/**
 * What the battery is handed: the owner, its read and kinds, its fixture, and what it declares. Each is judged: a
 * missing or malformed one is a failure, never a throw (R9).
 * @typedef {Object} ConformanceArg
 * @property {string} owner
 * @property {NeighboursRead | undefined} [neighbours]
 * @property {KindDecl[]} kinds
 * @property {Fixture | null | undefined} [fixture]
 * @property {unknown} [declares] a `Declares`
 */
/**
 * The battery's answer (R9): `inapplicable` is stated only when a declaration made a check so (K1733).
 * @typedef {{ok: boolean, failures: Failure[]} | {ok: boolean, failures: Failure[], inapplicable: Failure[]}} Conformance
 */
/**
 * What a walk that stopped at a bound answers (R15).
 * @typedef {Object} Exhausted
 * @property {true} truncated
 * @property {true} undetermined
 * @property {string} why
 * @property {number} visited
 */
/**
 * The grade of a chain (R12): the weakest assertion and end letters over its hops.
 * @typedef {Object} ChainGrade
 * @property {string | undefined} assertion
 * @property {string | undefined} end
 */
/**
 * A chain with a hunch hop, which carries no grade (R1, R12).
 * @typedef {Object} UngradedChain
 * @property {null} assertion
 * @property {null} end
 * @property {string} why
 */
/** @typedef {Members} Hop one connection of a path, read member by member */
/** @typedef {readonly Hop[] | Hop} Path a path as `orderPaths` takes it: a list of connections, or `{hops, quantities}` */

/** The default registry, which the plane wires and every owner registers into at load (R5). */
export const defaultRegistry = createRegistry();
export const { registerOwner, owners, kindOf, checkConnection, neighbours } = defaultRegistry;
