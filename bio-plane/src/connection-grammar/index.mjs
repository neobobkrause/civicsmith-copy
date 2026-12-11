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

/**
 * The kinds the module's items take and hand back, declared in `shape.mjs` and named here so that owners and walkers
 * state them from the entry.
 * @typedef {import('./shape.mjs').Connection} Connection
 * @typedef {import('./shape.mjs').Grade} Grade
 * @typedef {import('./shape.mjs').Derived} Derived
 * @typedef {import('./shape.mjs').KindEntry} KindEntry
 * @typedef {import('./shape.mjs').Refusal} Refusal
 * @typedef {import('./shape.mjs').Members} Members
 * @typedef {import('./shape.mjs').KindDecl} KindDecl
 * @typedef {import('./shape.mjs').NeighboursArgs} NeighboursArgs
 * @typedef {import('./shape.mjs').NeighboursRead} NeighboursRead
 * @typedef {import('./shape.mjs').OwnerRegistration} OwnerRegistration
 * @typedef {import('./shape.mjs').NeighboursCall} NeighboursCall
 * @typedef {import('./shape.mjs').NeighboursAnswer} NeighboursAnswer
 * @typedef {import('./shape.mjs').Nonconforming} Nonconforming
 * @typedef {import('./shape.mjs').Checked} Checked
 * @typedef {import('./shape.mjs').Registry} Registry
 * @typedef {import('./shape.mjs').Failure} Failure
 * @typedef {import('./shape.mjs').Fixture} Fixture
 * @typedef {import('./shape.mjs').Declares} Declares
 * @typedef {import('./shape.mjs').ConformanceArg} ConformanceArg
 * @typedef {import('./shape.mjs').Conformance} Conformance
 * @typedef {import('./shape.mjs').Exhausted} Exhausted
 * @typedef {import('./shape.mjs').ChainGrade} ChainGrade
 * @typedef {import('./shape.mjs').UngradedChain} UngradedChain
 * @typedef {import('./shape.mjs').Hop} Hop
 * @typedef {import('./shape.mjs').Path} Path
 */

/** The default registry, which the plane wires and every owner registers into at load (R5). */
export const defaultRegistry = createRegistry();
export const { registerOwner, owners, kindOf, checkConnection, neighbours } = defaultRegistry;
