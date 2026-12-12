/* store-assembly R99 (K5046 (a); K5052 (5), (9)): WHAT THIS MODULE EXPORTS, AND TO WHOM. `plane` (its `Store` class and its
   Worker's hooks) imports these names from here and no file of this module by path; `storeWorld` (R90) is published from the
   tests (`bio-plane/test/m/store-assembly/world.mjs`), not from here. The class's `alarm` and `onAlarm` call `scheduler`
   directly, so the assembled store exports neither. */
export { assembleStore, namespaceOf, STEP_ORDER, stepOrderFrom, FIRST_LAYER_11 } from "./assemble.mjs";
export { askOp, actionDraftOp, ACTION_DRAFT_OPS, askOnObject, draftOnObject } from "./ask.mjs";
export { traceStamped } from "./acquire-timings.mjs";

/* R99 (the coding standard, S4): the kinds the names above take and hand back, stated in `assemble.mjs` beside the code
   they describe and named here, so a module that takes the assembled store names each from this interface file. */
/** R1, R90: the Durable Object's state the assembly takes. @typedef {import("./assemble.mjs").AssemblyHost} AssemblyHost */
/** R1: the Worker's bindings the assembly reads. @typedef {import("./assemble.mjs").AssemblyEnv} AssemblyEnv */
/** R1: `assembleStore`'s options. @typedef {import("./assemble.mjs").AssemblyOptions} AssemblyOptions */
/** R1: what `deliver` is handed for one owed row. @typedef {import("./assemble.mjs").OwedRender} OwedRender */
/** R1: the assembled store. @typedef {import("./assemble.mjs").AssembledStore} AssembledStore */
/** R8: a read's parameters. @typedef {import("./assemble.mjs").ReadParams} ReadParams */
/** R6: the one route map. @typedef {import("./assemble.mjs").RouteMap} RouteMap */
/** R4: the part of a Durable Object's state its logical name is read from.
 *  @template Id @typedef {import("./assemble.mjs").NamespaceHost<Id>} NamespaceHost */
/** R4: the bindings the logical name is read from. @template Id @typedef {import("./assemble.mjs").NamespaceEnv<Id>} NamespaceEnv */
