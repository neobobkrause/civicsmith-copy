/* The three regions a document is separated into (index.mjs' header gives the model).
   A leaf of its own so the handlers can name a region without importing index.mjs,
   which imports and registers them: the module registers its own handlers with no
   import cycle. */

/** One of the three region labels a rule or a boundary reports under (R8).
 *  @typedef {"evidentiary" | "presentational" | "mechanical"} Region */

/** The three region labels, by name (R8).
 *  @type {{ EVIDENTIARY: "evidentiary", PRESENTATIONAL: "presentational", MECHANICAL: "mechanical" }} */
export const REGION = { EVIDENTIARY: "evidentiary", PRESENTATIONAL: "presentational", MECHANICAL: "mechanical" };
