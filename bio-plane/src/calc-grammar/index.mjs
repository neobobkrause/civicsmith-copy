/* calc-grammar: the pure engine of calculation (requirements: `build/requirements/calc-grammar.md`). Layer 1: no
 * record, no store, no network, no clock, and no user code. */

export { parseFigure } from "./figures.mjs";
export { add, subtract, multiply, divide, round, relate, isFigure, figureFault, MODES, PRECISIONS } from "./decimal.mjs";
export { checkRecipe, isRecipe, evaluate, resultKey, METHOD, OPS, TESTS, FIELD_TYPES, SPAN_UNITS, SUM_RULE, RATIO_DEFAULT }
  from "./recipe.mjs";
export { draw, drawSliced, interval, DRAW_METHOD, DRAW_SLICE, INTERVAL_METHOD } from "./draw.mjs";

/* The kinds the services above take and hand back, named here so a caller reads each from this interface file. */

/* Figures and exact decimals (R1–R5, R10, R20, R21). */
/** @typedef {import("./decimal.mjs").Figure} Figure */
/** @typedef {import("./decimal.mjs").Refusal} Refusal */
/** @typedef {import("./decimal.mjs").Undetermined} Undetermined */
/** @typedef {import("./decimal.mjs").Precision} Precision */
/** @typedef {import("./decimal.mjs").Sign} Sign */
/** @typedef {import("./decimal.mjs").Mode} Mode */
/** @typedef {import("./decimal.mjs").Relation} Relation */
/** @typedef {import("./decimal.mjs").Rounding} Rounding */

/* Tables and the data a caller hands in (R7, R22). */
/** @typedef {import("./tables.mjs").Data} Data */
/** @typedef {import("./tables.mjs").Members} Members */
/** @typedef {import("./tables.mjs").FieldType} FieldType */
/** @typedef {import("./tables.mjs").Field} Field */
/** @typedef {import("./tables.mjs").RowSource} RowSource */
/** @typedef {import("./tables.mjs").StreamedTable} StreamedTable */
/** @typedef {import("./tables.mjs").TableAnswer} TableAnswer */

/* Recipes, their checking and their evaluation (R6–R14). */
/** @typedef {import("./recipe.mjs").Recipe} Recipe */
/** @typedef {import("./recipe.mjs").RecipeInput} RecipeInput */
/** @typedef {import("./recipe.mjs").Step} Step */
/** @typedef {import("./recipe.mjs").Op} Op */
/** @typedef {import("./recipe.mjs").Test} Test */
/** @typedef {import("./recipe.mjs").Literal} Literal */
/** @typedef {import("./recipe.mjs").Condition} Condition */
/** @typedef {import("./recipe.mjs").SpanUnit} SpanUnit */
/** @typedef {import("./recipe.mjs").Measure} Measure */
/** @typedef {import("./recipe.mjs").JoinOn} JoinOn */
/** @typedef {import("./recipe.mjs").Crosswalk} Crosswalk */
/** @typedef {import("./recipe.mjs").SelectStep} SelectStep */
/** @typedef {import("./recipe.mjs").CountStep} CountStep */
/** @typedef {import("./recipe.mjs").SumStep} SumStep */
/** @typedef {import("./recipe.mjs").DifferenceStep} DifferenceStep */
/** @typedef {import("./recipe.mjs").RatioStep} RatioStep */
/** @typedef {import("./recipe.mjs").ShareStep} ShareStep */
/** @typedef {import("./recipe.mjs").GroupStep} GroupStep */
/** @typedef {import("./recipe.mjs").SpanStep} SpanStep */
/** @typedef {import("./recipe.mjs").CompareStep} CompareStep */
/** @typedef {import("./recipe.mjs").RoundStep} RoundStep */
/** @typedef {import("./recipe.mjs").JoinStep} JoinStep */
/** @typedef {import("./recipe.mjs").SortStep} SortStep */
/** @typedef {import("./recipe.mjs").Checked} Checked */
/** @typedef {import("./recipe.mjs").RecipeError} RecipeError */
/** @typedef {import("./recipe.mjs").SetAside} SetAside */
/** @typedef {import("./recipe.mjs").Ratio} Ratio */
/** @typedef {import("./recipe.mjs").Comparison} Comparison */
/** @typedef {import("./recipe.mjs").Summary} Summary */
/** @typedef {import("./recipe.mjs").TraceLine} TraceLine */
/** @typedef {import("./recipe.mjs").Evaluation} Evaluation */
/** @typedef {import("./recipe.mjs").EvalRefusal} EvalRefusal */
/** @typedef {import("./recipe.mjs").EvalOptions} EvalOptions */
/** @typedef {import("./recipe.mjs").BoundTable} BoundTable */

/* Recorded draws and their interval (R16, R17, R23). */
/** @typedef {import("./draw.mjs").DrawArgs} DrawArgs */
/** @typedef {import("./draw.mjs").Draw} Draw */
/** @typedef {import("./draw.mjs").YieldNow} YieldNow */
/** @typedef {import("./draw.mjs").SliceOptions} SliceOptions */
/** @typedef {import("./draw.mjs").IntervalArgs} IntervalArgs */
/** @typedef {import("./draw.mjs").Interval} Interval */
/** @typedef {import("./draw.mjs").Frame} Frame */
