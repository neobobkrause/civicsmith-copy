/* intent — the project grammar: C-2.9's `closed_reason` arm (R29; K653 BOB-4; rule 2, T19 layer 7; K899 (3), N317).
 * The type arm record-grammar's `checkBundle` runs over a `project` bundle in its `checkProjectExtension` slot
 * (record-grammar R28): a `closed_reason` at `closed`. It leaves the catalogue by REGISTERING with record-core's grammar
 * seam (`registerGrammar`, its R67) once per record, in `intentOf`: record-core's audit and promotion's gate pass the
 * registrations to `checkBundle` as `opts.grammars`, and a grammar claiming the slot's whole id list runs IN THAT SLOT'S
 * PLACE over the same context. Bob retired the project fields `workproduct_state` and `evaluations`, and C-2.9's arms
 * and the C-9.1 readiness ladder over them (K899 (3)): a project's stage and its work products' readiness are computed
 * (`project-stage` R2–R4), so this arm reads neither, and a document carrying them is neither refused nor corrected
 * for them. The slot holds `C-2.9` alone (record-grammar R28; `C-9.1` left it with the project stage's computation,
 * K904, K930), and this grammar claims it so (K935). C-2.9's objective arm is not here: it is R1, this module's
 * promotion check and audit check (`./index.mjs`). Pure: no store, no network, no clock. */

/** @import { Finding, FrontMap } from '../record-grammar/frontmatter.mjs' */

/** What the arm reads of `checkBundle`'s context (record-grammar's `BundleContext`): the document's front matter.
 *  @typedef {{ readonly fm?: FrontMap | null | undefined }} ProjectContext */
/** record-core's answer to a grammar's registration (its R67), as this module reads it.
 *  @typedef {{ ok: true, module: string, ids: string[] } | { ok: false, reason: string, heldBy?: string }} GrammarRegistration */
/** A record with record-core's grammar seam, as `registerProjectGrammar` reads it.
 *  @typedef {{ registerGrammar: (module: string, grammar: { ids: string[], arm: typeof checkProjectExtension }) => GrammarRegistration | null | undefined }} GrammarSeam */

/* The catalogue's finding shape, so a finding from this arm is the one the catalogue's arm made. */
/** @param {string} check @param {'error' | 'warn' | 'info'} severity @param {string} message @returns {Finding} */
const f = (check, severity, message) => ({ check, severity, message });

/** C-2.9: the reasons a project closes for. */
export const CLOSED_REASONS = Object.freeze(['resolved', 'superseded', 'abandoned']);

/** R29: C-2.9's `closed_reason` arm, `arm(ctx, findings)` over `checkBundle`'s context; a document of any other type
 *  gets nothing. */
/** @param {ProjectContext} ctx @param {Finding[]} findings pushed to in place @returns {void} */
export function checkProjectExtension(ctx, findings) {
  if (ctx.fm?.object_type !== 'project') return;
  const reason = ctx.fm.closed_reason;
  if (ctx.fm.current_state === 'closed' && (typeof reason !== 'string' || !CLOSED_REASONS.includes(reason))) {
    findings.push(f('C-2.9', 'error', `closed state requires closed_reason in: ${CLOSED_REASONS.join(', ')}`));
  }
}

/** R29: this module's grammar as record-core's grammar seam takes it (`registerGrammar`, its R67) and as
 *  record-grammar's `checkBundle` takes it from a caller passing grammars itself (its R39): it claims the
 *  `checkProjectExtension` slot (record-grammar R28) whole. */
export const PROJECT_GRAMMAR = Object.freeze({ module: "intent", ids: Object.freeze(["C-2.9"]),
                                               arm: checkProjectExtension });

/** @type {WeakSet<object>} */
const registered = new WeakSet();
/** As `record && typeof record.registerGrammar === "function"` reads it. @param {unknown} v @returns {v is GrammarSeam} */
const hasSeam = (v) => ((typeof v === "object" && v !== null) || typeof v === "function") && "registerGrammar" in v
  && typeof v.registerGrammar === "function";

/** R29: registers `PROJECT_GRAMMAR` with `record` through record-core's grammar seam, as `intent`, once per record, at
 *  start (`intentOf`). A record with no seam (a test's stand-in) is left alone; a refusal is a defect of the wiring
 *  (another module holding one of these ids outside the slot, or a malformed entry) and throws, as capture's,
 *  promotion's and inquiry-grammar's do, rather than leave the grammar silently unrun. Answers record-core's answer, or
 *  `null` when nothing was registered. */
/** @param {unknown} record the record, or a stand-in with no seam
 *  @returns {GrammarRegistration | null | undefined}
 *  @throws {Error} when record-core refuses the registration */
export function registerProjectGrammar(record) {
  if (!hasSeam(record) || registered.has(record)) return null;
  const answer = record.registerGrammar("intent", { ids: [...PROJECT_GRAMMAR.ids], arm: PROJECT_GRAMMAR.arm });
  if (answer && answer.ok === false)
    throw new Error(`intent: record-core refused the project grammar: ${answer.reason}`
                    + `${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
  registered.add(record);
  return answer;
}
