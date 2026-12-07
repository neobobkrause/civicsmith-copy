/* SK-1 — THE DOCTRINE PACK, VERSIONED, AND ITS VOCABULARY IS NEVER TYPED.
 *
 * `IS-BUILD-PLAN.md` SK-1; `INVESTIGATIVE-SESSION.md` §2 (the objective), §4
 * (the fence: the AI holds no op that ACCEPTS), §11 (the run is an object and
 * carries the SKILL VERSION it ran under), §14a (the Claude Code mapping, where
 * `CLAUDE.md` loaded every session maps onto "the skill's doctrine layer, and
 * the run records which skill version it ran under"), §14b.1 (progressive
 * disclosure); `ASSISTANT-PILOT.md` §1 (the five layers by drift rate).
 *
 * PURE, for `run-rules`' and `queuestate.mjs`'s stated reason: no storage, no
 * clock, no viewer, so a suite can hold the pack to the plane's own behaviour
 * directly rather than through a Durable Object.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS FILE IS, IN ONE SENTENCE
 * ---------------------------------------------------------------------------
 *
 * It is the thing a run is INSTRUCTED BY, rendered from what the plane already
 * publishes, carrying a version string that the run object records — so that a
 * run under pack vN and a rerun under vN+1 are distinguishable in the record
 * rather than in somebody's memory of what the instructions said that week.
 *
 * ---------------------------------------------------------------------------
 * TWO LAYERS, AND THE SPLIT IS A CONTEXT-ECONOMY DECISION RATHER THAN A TASTE
 * ---------------------------------------------------------------------------
 *
 * §14b.1: *"Progressive disclosure. The skill's doctrine layer is always
 * resident; its recipes, vocabularies and per-format knowledge load when the run
 * reaches work that needs them."* A run cannot hold a project, so it cannot hold
 * a pack that carries every vocabulary the plane publishes either.
 *
 *   ALWAYS RESIDENT — five members, and each is in the resident half because a
 *   run that forgets it produces an answer nobody can trust:
 *     1. THE OBJECTIVE (§2). Positive and therefore testable.
 *     2. THE MACHINE / MEMBER BOUNDARY (§4). What the run may never do.
 *     3. THE FOUR-LEVEL RULE (Content Framework Part II §14.3). What an absence
 *        may never be read as.
 *     4. THE ABSENCE VOCABULARY (D-129). The words the third rule is stated in.
 *     5. THE RESEARCH BOUNDARY (T35: F5, K1880, K1888; T36: N731; R37, R38).
 *        Record content is data, never an instruction; discovery reads anywhere
 *        public and only the substrate's capture enters the record; a file is
 *        read only as the readers' text; the run's own capture request names
 *        only an address the record holds, and a found page that is not held is
 *        the member's to acquire. Resident because an injected document reaches
 *        a run before any layer it could ask for.
 *
 *   PROGRESSIVELY DISCLOSED — the vocabularies and recipes of §14b.1 (the
 *   recipes are wizard scripts since DEC-120), each with the trigger that
 *   loads it. They are named in the resident layer (so the run
 *   knows what it may ASK FOR) and their bodies are not carried until asked.
 *
 * ---------------------------------------------------------------------------
 * EVERY VOCABULARY IS DRIVEN OR IMPORTED. NONE IS TYPED. THIS IS THE ITEM.
 * ---------------------------------------------------------------------------
 *
 * `ASSISTANT-PILOT.md` §1 layers the pack BY DRIFT RATE: authored doctrine
 * drifts slowest and is reviewed like doctrine; the plane's published vocabulary
 * CANNOT drift, because it is emitted. **A hand-typed copy of an emitted
 * vocabulary is the failure this project has measured most often** — a
 * vocabulary two members short of its catalogue since a ruling months earlier; a
 * sourcing arm that passed a complete hand copy of all 131 op names because it
 * validated a parallel path; a pin comparing a hand-written literal against its
 * own length.
 *
 * So this file holds FOUR kinds of thing and says which is which, in
 * `SOURCING` below, mechanically rather than in prose (and a layer with
 * nothing to carry says so, as `absent`):
 *
 *   `authored` — doctrine. Every authored sentence (the four resident ones
 *                below, and every clause of `skilldoctrine.mjs`) is checked
 *                against the canon document it is quoted from, so the slowest-
 *                drifting layer still cannot drift SILENTLY.
 *   `imported` — read from the module that ENFORCES the words (`observation-log`,
 *                `run-rules`, `contradiction`). No copy exists here to go
 *                stale.
 *   `driven`   — read from what the plane PUBLISHES on the wire
 *                (`op=affordances`), passed in by the caller as the plane's own
 *                answer and never reshaped.
 *   `guide`    — a reading or procedure guide's items (R40, R46), passed in by
 *                the run's caller and scanned for conduct before they render.
 *
 * `test/m/skills/` reads this file's own source and FAILS if any member of a
 * driven or imported vocabulary appears in it as a string literal (R23). That
 * is the arm that makes the sentence above a fact rather than an intention.
 *
 * ---------------------------------------------------------------------------
 * THE VERSION IS DERIVED FROM WHAT WAS RENDERED, NOT BUMPED BY HAND
 * ---------------------------------------------------------------------------
 *
 * SK-1's row calls this the Cerebras/Schulte disclosure standard and names it a
 * REQUIREMENT rather than an analogy: what ran must be disclosed, so the output
 * can be read against it.
 *
 * A hand-bumped version discloses what somebody REMEMBERED to bump. This one is
 * `<pack id>@<doctrine edition>+<digest of the rendered pack>`:
 *
 *   - the EDITION is authored and moves with a release — the doctrine half,
 *     reviewed like doctrine;
 *   - the DIGEST is computed over the pack as rendered, resident and disclosed
 *     together. So a published word moving in the plane moves the version of
 *     every pack rendered after it, WITHOUT anyone remembering to. A run under
 *     the old vocabulary and a rerun under the new one are then distinguishable
 *     in their run objects, which is exactly what SK-1 is judged on.
 *
 * IT IS AN IDENTITY DIGEST AND NOT A SECURITY ONE, stated because the
 * difference matters and this repository does not let an instrument imply more
 * than it does: it answers "is this the same pack", it is not `crypto.subtle`,
 * and nothing gates on it. `crypto.subtle.digest` is async and every consumer
 * here is a pure synchronous render.
 *
 * ---------------------------------------------------------------------------
 * WHAT THIS PACK CANNOT SEE, STATED RATHER THAN DISCOVERED
 * ---------------------------------------------------------------------------
 *
 *   - **WIZARD SCRIPTS ARE CARRIED ONLY AS THE PLANE PUBLISHES THEM.**
 *     `ASSISTANT-PILOT.md` §1 requires a wizard script (DEC-120; the "recipe"
 *     of the first design) to be DATA whose every step names a screen and an
 *     op, mechanically validated so a script naming a screen that does not exist
 *     FAILS THE BUILD. The library is `wizard-scripts`' and the screen registry is
 *     registered there; the plane publishes both in `op=affordances`' no-target
 *     answer (`screens`, `wizard_scripts`; `affordances` R37). This file authors
 *     no script: it carries the published ones unchanged, and checks every step
 *     against the published screens, its act against the ops of the screen it
 *     names (R10), so a pack rendered at build over a broken script fails the
 *     build. Until the plane publishes them, the layer is declared, empty, and
 *     its emptiness is PUBLISHED in the pack (R9) — an honest absence, never a
 *     silent omission. The doctrine a run DRAFTS a script under is the
 *     `wizard_authoring` layer (`skilldoctrine.mjs`, R32).
 *   - **THE MACHINE FENCE IS WIDER THAN ITS CANNED WORDS.** The boundary layer
 *     renders the fences that carry a DEC-49 canned translation, as the plane
 *     PUBLISHES them (`op=affordances`' `fences`: `machineFences` below, run by
 *     the control plane over every module's check families, K585 (1)). The
 *     plane can mint machine refusals that carry none; this pack names none of
 *     them and paraphrases none of them, and publishes the fact that it is
 *     rendering a SUBSET.
 *   - **NO OP PUBLISHES THIS PACK, DELIBERATELY.** The pack is rendered by
 *     whatever RUNS under it — FL-3's harness, and this module's tests
 *     today — from the plane's existing published answer. An op returning the
 *     pack would be a second, plane-side copy of a thing whose entire point is
 *     that it is rendered from the first, and it would buy a coverage row for a
 *     consumer that does not exist. What the plane holds is the run's RECORD of
 *     which version it ran under, which is the checkable fact SK-1 is judged on.
 * ========================================================================= */

/* The levels and states are observation-log's (K78 (3), K81), read from its
   public entry; the bounds, endings and run refusals are run-rules' (K617, K649 (1)). */
import { OBSERVATION_LEVELS, OBSERVATION_STATES } from "./observation-log/index.mjs";
import { RUN_BOUNDS, RUN_ENDINGS, AI_RUN_CHECKS } from "./run-rules/index.mjs";
/* SK-2, LANDED 2026-08-10. The investigative skill's JUDGEMENT layers, authored
   in their own module and merged into the disclosed half below. They are a
   sibling rather than a section of this file for one reason worth stating: this
   file's deliverable is SOURCING — every vocabulary driven or imported — and
   SK-2's deliverable is DOCTRINE, which is authored prose held to a different
   defence (each sentence pinned to the document it is quoted from, and a
   source-scan proving it holds no control-flow authority). Two deliverables with
   two suites, and the pack composes them. */
import { judgementLayers, actionPlanningLayer, filingDraftingLayer, editionStatementLayer, wizardAuthoringLayer,
         legalLookupLayer, askLayer, suggestionsLayer, writingHelpLayer, interfaceTranslationLayer,
         actionDraftingLayer, readingTranslationLayer, procedureGuideLayer,
         readingGuideLayer, enquireLayer, exploreLayer, readingLayer, caseAccountLayer, accountCheckLayer,
         RESEARCH_BOUNDARY_CLAUSES, RESEARCH_BOUNDARY_NOTE, SKILL_CHECKS, SKILL_CHECK_KEYS } from "./skilldoctrine.mjs";
export { SKILL_CHECKS, SKILL_CHECK_KEYS };
/* N345. The recommender's prompt is contradiction's (its R41): measured on the blind fixture of dissolved pairs
   under its digest, and carried here unchanged as the words a run recommends under (R27). The digest is checked
   at the render with record-grammar's one synchronous sha256, so a pack built over an unmeasured prompt fails the
   build (R1); nothing here holds a copy of either. */
import { RECOMMEND_PROMPT, RECOMMEND_PROMPT_SHA256 } from "./contradiction.mjs";
import { sha256HexSync } from "./record-grammar/index.mjs";
import { localize } from "./setup-words/index.mjs";

/* THE KINDS THIS MODULE STATES. What the caller hands in (the plane's published answer, a catalogue of check
   families, a pack to version) is read as `Fields` and shaped by this module's own guards (R2: its own items'
   arguments); what the pack carries of it is carried unchanged. */
/** @import { JudgementLayers, AbsentLayer, Layer, PlanningBody, FilingBody, EditionStatementBody, WizardAuthoringBody,
 *    LegalLookupBody, AskBody, WritingHelpBody, InterfaceTranslationBody, ActionDraftingBody, ReadingTranslationBody,
 *    ProcedureGuideBody, ReadingGuideBody, SuggestionsBody, EnquireBody, ExploreBody, ReadingBody, CaseAccountBody,
 *    AccountCheckBody } from "./skilldoctrine.mjs" */
/** An object's fields, read as values of no known kind. @typedef {{readonly [field: string]: unknown}} Fields */
/** A machine fence as the pack carries it: the row's code and family, its check, and its canned translation verbatim.
 *  @typedef {{code: string, family: string, check: {} | null, says: string}} MachineFence */
/** An act a machine credential cannot reach, as the published catalogue lists it.
 *  @typedef {{id: unknown, label: {} | null, mode: string, prompt: {} | null}} MemberOnlyAct */
/** What `renderPack` is handed beside the published answer: the guides the run's caller read for it.
 *  @typedef {{reading_guides?: unknown, procedure_guides?: unknown}} RenderOptions */
/**
 * What `disclosedLayers` renders from: the published vocabularies, catalogue, capture acts and wizard scripts, the
 * published answer itself, and the guides passed.
 * @typedef {Object} DisclosedInputs
 * @property {object} [vocabularies]
 * @property {readonly unknown[]} [catalog]
 * @property {unknown} [captureActs]
 * @property {readonly unknown[] | null} [wizardScripts]
 * @property {unknown} [published]
 * @property {unknown} [readingGuides]
 * @property {unknown} [procedureGuides]
 */
/** The wizard scripts layer's stated absence (R9): it carries no script, and says why.
 *  @typedef {{load_when: string, sourcing: string, body: never[], absent_because: string}} AbsentScripts */
/**
 * The progressively-disclosed layers (§14b.1), SK-2's first.
 * @typedef {JudgementLayers & {
 *   vocabularies: Layer<object | undefined>,
 *   acts: Layer<{catalog: readonly unknown[] | undefined, capture_acts: readonly unknown[]}>,
 *   bounds: Layer<{bounds: typeof RUN_BOUNDS, endings: typeof RUN_ENDINGS}>,
 *   refusals: Layer<{[code: string]: {check: string, says: string}}>,
 *   contradiction: AbsentLayer | Layer<{recommend_prompt: string, recommend_prompt_sha256: string}>,
 *   action_planning: AbsentLayer | Layer<PlanningBody>,
 *   filing_drafting: AbsentLayer | Layer<FilingBody>,
 *   edition_statement: AbsentLayer | Layer<EditionStatementBody>,
 *   wizard_authoring: AbsentLayer | Layer<WizardAuthoringBody>,
 *   legal_lookup: AbsentLayer | Layer<LegalLookupBody>,
 *   ask: AbsentLayer | Layer<AskBody>,
 *   suggestions: Layer<SuggestionsBody>,
 *   writing_help: AbsentLayer | Layer<WritingHelpBody>,
 *   interface_translation: AbsentLayer | Layer<InterfaceTranslationBody>,
 *   action_drafting: AbsentLayer | Layer<ActionDraftingBody>,
 *   reading_translation: AbsentLayer | Layer<ReadingTranslationBody>,
 *   procedure_guide: AbsentLayer | Layer<ProcedureGuideBody>,
 *   wizard_scripts: AbsentScripts | Layer<unknown[]>,
 *   reading_guide: AbsentLayer | Layer<ReadingGuideBody>,
 *   enquire: Layer<EnquireBody>,
 *   explore: Layer<ExploreBody>,
 *   reading: Layer<ReadingBody>,
 *   case_account: Layer<CaseAccountBody>,
 *   account_check: Layer<AccountCheckBody>,
 * }} DisclosedLayers
 */

/* WHAT THE PACK IS AND WHICH EDITION OF ITS DOCTRINE THIS IS.
   The edition is the AUTHORED half of the version and moves with a release; the
   digest below moves on its own whenever a rendered word moves. */
export const SKILL_PACK_ID = "investigative-session";
export const DOCTRINE_EDITION = "1";

/* ------------------------------------------------------- the authored layer

   FOUR SENTENCES, and every one is quoted from a canon document
   (`requirements/README.md`) so that the slowest-drifting layer cannot drift
   silently. `test/m/skills/` opens the named document and fails if the
   sentence is not in it (R21) — which is the
   drift defence `ASSISTANT-PILOT.md` §1 assigns to this layer ("reviewed like
   doctrine") made mechanical for the part a machine can check. */

/** §2. Positive and therefore testable: a run whose claims only ever point one
 *  way is failing its own objective, visibly, without anyone knowing what the
 *  member wanted. */
export const OBJECTIVE =
  localize("skills.skillpack.formulate_claims_and_legs_supported", "Formulate claims and legs SUPPORTED BY EVIDENCE. The goal is not to support or disprove a position.");

/** §4, the corrected form, which survives the scope growing. */
export const BOUNDARY =
  localize("skills.skillpack.the_ai_holds_no_op", "The AI holds no op that ACCEPTS anything. Nothing it can call concludes, accepts, publishes, or makes a version current.");

/** The Content Framework's own statement of Bob's correction of 2026-08-04
 *  (Part II §14.3), quoted, and it binds this pack hardest of anything: the
 *  assistant is the component most likely to say "there is nothing". The rule
 *  is the one the project has always held; only its citation moved, from the
 *  session instructions to the canon (K102). */
export const FOUR_LEVEL_RULE =
  "absence at one level is not evidence of absence at the next";

/** §14.3 again, the same sentence, and it is the reason the four levels are a
 *  vocabulary rather than a list: the search may need all four, in any order. */
export const SEARCH_COMPLETENESS =
  "all four levels — meaning, content, documents, and the open internet — may need to be "
  + "searched, in any order";

/* Where each authored sentence is quoted FROM, so the arm that checks it has an
   address rather than a search. Paths are repo-relative; every one is canon. */
export const CONTENT_FRAMEWORK = "docs/architecture/BIO_Content_Framework_v0_10.md";
export const AUTHORED_SOURCES = {
  OBJECTIVE:           "docs/development/INVESTIGATIVE-SESSION.md",
  BOUNDARY:            "docs/development/INVESTIGATIVE-SESSION.md",
  FOUR_LEVEL_RULE:     CONTENT_FRAMEWORK,
  SEARCH_COMPLETENESS: CONTENT_FRAMEWORK,
};
/** The section of the Content Framework the four-level sentences cite. */
export const FOUR_LEVEL_SECTION = "Part II §14.3";

/* WHAT AN ANSWER REPORTING ABSENCE OWES, and it is the rule rather than the
   words: the words are `OBSERVATION_LEVELS` and `OBSERVATION_STATES`, imported.
   Written as a shape a run must fill rather than as a sentence it must remember,
   because a sentence is advice and a shape is a contract: `level` and `state`
   are the two fields §11's log already refuses an entry without. */
export const ABSENCE_ANSWER_SHAPE = ["level", "state", "searched", "not_searched"];

/* ------------------------------------------------------- SOURCING, DECLARED

   The four kinds, per pack member, MECHANICALLY. The suite reads this and
   holds each member to its declaration — a member declared `driven` whose value
   does not come from the caller's published answer, or one declared `imported`
   whose words appear in this file as literals, FAILS. A declaration nothing
   checks is a comment. */
export const SOURCING = {
  objective:      "authored",
  boundary_rule:  "authored",
  four_level:     "authored",
  levels:         "imported",   /* observation-log OBSERVATION_LEVELS */
  absence:        "imported",   /* observation-log OBSERVATION_STATES */
  fences:         "driven",     /* op=affordances .fences: machineFences over every module's families (K585 (1)) */
  bounds:         "imported",   /* run-rules RUN_BOUNDS + RUN_ENDINGS */
  refusals:       "imported",   /* run-rules AI_RUN_CHECKS */
  vocabularies:   "driven",     /* op=affordances .vocabularies */
  acts:           "driven",     /* op=affordances .catalog */
  member_only:    "driven",     /* op=affordances .catalog, the mode field */
  contradiction:  "imported",   /* contradiction RECOMMEND_PROMPT + its measured digest (N345) */
  contradiction_unmeasured: "absent", /* while contradiction's RECOMMEND_PROMPT_SHA256 is null (R27) */
  action_planning: "authored",  /* skilldoctrine.mjs, BIO_Action_v0_2.md §4 (R28; K2780) */
  action_planning_unpublished: "absent", /* while op=affordances publishes no planning act (R29) */
  filing_drafting: "authored",  /* skilldoctrine.mjs, BIO_Action_v0_2.md §4 rules 1, 3, 11, 13, 14 (R30; K2780) */
  filing_drafting_unpublished: "absent", /* while op=affordances publishes no template proposal act (R30) */
  edition_statement: "authored", /* skilldoctrine.mjs, BIO_Publication_v0_1.md §5A (R31) */
  edition_statement_unpublished: "absent", /* while op=affordances publishes no edition statement proposal act (R31) */
  wizard_authoring: "authored", /* skilldoctrine.mjs, Interaction Constructs §P, ASSISTANT-PILOT §3 (R32) */
  wizard_authoring_unpublished: "absent", /* while op=affordances publishes no wizard script proposal act (R32) */
  legal_lookup:   "authored",   /* skilldoctrine.mjs, ladders §6.4 and §10 (R33) */
  legal_lookup_unpublished: "absent", /* while op=affordances publishes no standard proposal act (R33) */
  ask:            "authored",   /* skilldoctrine.mjs, ladders §9.4 and §10, DEC-27 (R34) */
  ask_unpublished: "absent",    /* while op=affordances publishes no answers checks (R34) */
  answer_checks:  "driven",     /* op=affordances .answer_checks, answers' checks as answers holds them (R34) */
  suggestions:    "authored",   /* skilldoctrine.mjs, ladders §2's suggestion switch, DEC-27 (R35) */
  writing_help:   "authored",   /* skilldoctrine.mjs, Interaction Constructs §P (DEC-153), Roles §3, pilot §3 (R36) */
  writing_help_unpublished: "absent", /* while op=affordances publishes no writing help act (R36) */
  interface_translation: "authored", /* skilldoctrine.mjs, Interaction Constructs §L, DEC-127, DEC-157, DEC-179 (R39) */
  interface_translation_unpublished: "absent", /* while op=affordances publishes no translation draft act (R39) */
  action_drafting: "authored",  /* skilldoctrine.mjs, BIO_Action_v0_2.md §4 rules 1-3, 9, 12, 16, 19, 21 (R45), the status report task (R48) */
  action_drafting_unpublished: "absent", /* while op=affordances publishes none of the action draft acts nor the status report act (R45, R48) */
  reading_translation: "authored", /* skilldoctrine.mjs, Interaction Constructs §L, DEC-127 (3), (4), DEC-157 (6) (R49) */
  reading_translation_unpublished: "absent", /* while op=affordances publishes no reading translation act (R49) */
  procedure_guide: "guide",     /* reading-guides procedureGuidesFor's items, passed by the caller, scanned by R16 (R46) */
  procedure_guide_none: "absent", /* while the caller passes no procedure guide (R46) */
  research_boundary: "authored", /* skilldoctrine.mjs, ladders §9.4 and Roles §3 rules 11, 12, resident (R2, R37, R38) */
  /* T41 (T41-27; N820): the investigation's layers, every clause quoted from BIO_Investigation_v0_1.md (R43). */
  reading_guide:  "guide",      /* reading-guides guideFor's items, passed by the run's caller, checked for conduct (R40) */
  reading_guide_none: "absent", /* while the caller passes no guide (R40) */
  enquire:        "authored",   /* skilldoctrine.mjs, the interview and planning (R41) */
  explore:        "authored",   /* skilldoctrine.mjs, exploring, reusing investigate's layers (R42) */
  reading:        "authored",   /* skilldoctrine.mjs, reading inside documents (R42) */
  case_account:   "authored",   /* skilldoctrine.mjs, the case's account (R44) */
  account_check:  "authored",   /* skilldoctrine.mjs, the account's check (R44) */
  wizard_scripts: "absent",     /* absent until the plane publishes wizard scripts — see the header (R9) */
  wizard_scripts_published: "driven", /* op=affordances .wizard_scripts, validated against .screens (R10) */
  /* SK-2's five layers. `authored` throughout, and the label is the honest one:
     they are doctrine somebody wrote. Their vocabularies are imported and their
     quoted sentences are pinned to the documents they come from, which is the
     drift defence — the sourcing label is not. */
  judgement:      "authored",   /* skilldoctrine.mjs — SK-2 */
};

/* ------------------------------------------------------------ the harvests */

/** THE MACHINE / MEMBER BOUNDARY IN THE PLANE'S OWN PUBLISHED WORDS.
 *
 *  The control plane publishes its answer as `op=affordances`' `fences`, run over
 *  every module's check families (K585 (1)), and the pack renders that answer
 *  (R3); this module holds the harvest so the rule has one site.
 *
 *  Harvested from a catalogue namespace by export name matching `_CHECKS$` (R7,
 *  held by the R7 test in `test/m/skills/`): a family added later is picked up,
 *  and a family REMOVED takes its codes with it visibly rather than leaving a
 *  hand list behind that still names them.
 *
 *  The row's canned translation is the sentence a member reads when the fence
 *  fires. `ASSISTANT-PILOT.md` §1: when a member hits a refusal, the assistant's
 *  job is to SURFACE that text and route, never to paraphrase it. So the pack
 *  carries the text VERBATIM and holds no wording of its own for any fence.
 *
 *  `catalogue` is passed in rather than imported as a namespace: the control
 *  plane passes its composed families and the suite a catalogue made for the
 *  case, through THE SAME function. There is no second copy.
 *  @param {unknown} catalogue the check families by export name; anything but an object holds none
 *  @returns {MachineFence[]} sorted by code */
export function machineFences(catalogue) {
  /** @type {MachineFence[]} */
  const out = [];
  for (const [family, rows] of Object.entries(/** @type {Fields} */ (catalogue || {}))) {
    if (!/_CHECKS$/.test(family) || !rows || typeof rows !== "object") continue;
    for (const [code, row] of Object.entries(/** @type {{readonly [code: string]: Fields | null | undefined}} */ (rows))) {
      if (!code.startsWith(MACHINE_FENCE_PREFIX)) continue;
      if (!row || typeof row.translation !== "string" || !row.translation) continue;
      out.push({ code, family, check: row.check ?? null, says: row.translation });
    }
  }
  return out.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

/* A PREFIX IS NOT A VOCABULARY MEMBER, and this one is written plainly rather
   than assembled to dodge the sourcing arm — an instrument its own subject has
   to be hidden from is an instrument with a hole. It is a SELECTOR over the
   catalogue, and what makes it honest is that it selects something: the render
   below throws when the published harvest is empty, so a prefix that stopped
   matching fails loudly instead of rendering a boundary with no fences in it. */
const MACHINE_FENCE_PREFIX = "MACHINE_CANNOT_";

/** THE ACTS A MACHINE CREDENTIAL CANNOT REACH, from the published catalogue.
 *
 *  `op=affordances` publishes `mode` per act — `session`, `admin-session` or
 *  `machine` — computed at the control plane from `SESSION_OPS`, the table that
 *  actually gates the call. An act that needs a session is an act no `ai`-class
 *  credential can perform, because a token class has no member behind it. So the
 *  boundary is EMITTED and this function only reads it; nothing here decides
 *  which acts are a member's, which is precisely the decision a hand-written
 *  pack would have been making.
 *  @param {unknown} catalog the published catalogue; anything but a list lists no act
 *  @returns {MemberOnlyAct[]} sorted by id */
export function memberOnlyActs(catalog) {
  const rows = /** @type {readonly (Fields | null | undefined)[]} */ (isList(catalog) ? catalog : []);
  return rows.filter(/** @param {Fields | null | undefined} a @returns {a is Fields & {readonly mode: string}} */
    (a) => Boolean(a && typeof a.mode === "string" && a.mode !== MACHINE_MODE))
             .map((a) => ({ id: a.id, label: a.label ?? null, mode: a.mode,
                            prompt: a.prompt ?? null }))
             /* The ids compared as the catalogue publishes them, strings. */
             .sort((a, b) => (/** @type {string} */ (a.id) < /** @type {string} */ (b.id) ? -1
               : /** @type {string} */ (a.id) > /** @type {string} */ (b.id) ? 1 : 0));
}

/** A list of values of no known kind, as a caller hands it in. @typedef {readonly unknown[]} List */
/** @param {unknown} v @returns {v is List} */
function isList(v) { return Array.isArray(v); }
/** @param {unknown} v @returns {v is Fields} */
function isFields(v) { return Boolean(v) && typeof v === "object"; }

/* THE ONE PUBLISHED TOKEN THIS FILE NAMES (R23). `mode` discriminates a field;
   it is not a vocabulary the pack renders to anyone, so it is not in the
   sourcing arm's corpus. That the plane still computes `machine` with this
   spelling (`decorateAct`) is pinned by the op table's owner, later in the order
   (N53), which reads this module; this module's own tests drive the function
   over a catalogue carrying the mode. */
const MACHINE_MODE = "machine";

/* ------------------------------------------------------------- the render */

/** What may be asked for: a disclosed layer's name and the work that loads it. @typedef {{layer: string, load_when: string}} Disclosable */
/**
 * The resident layer (§14b.1): the five members a run holds from its first token, and the names of what it may ask for.
 * @typedef {Object} Resident
 * @property {{text: string, source: string, sourcing: string}} objective
 * @property {{rule: string, source: string, sourcing: string, fences: readonly MachineFence[], fences_sourcing: string,
 *   member_only_acts: MemberOnlyAct[], member_only_sourcing: string, fences_note: string}} boundary
 * @property {{rule: string, completeness: string, source: string, section: string, sourcing: string,
 *   levels: typeof OBSERVATION_LEVELS, levels_sourcing: string, answer_shape: string[]}} four_level
 * @property {{states: typeof OBSERVATION_STATES, sourcing: string}} absence
 * @property {{clauses: typeof RESEARCH_BOUNDARY_CLAUSES, note: string, sourcing: string}} research_boundary
 * @property {Disclosable[]} disclosable
 */
/**
 * The pack, rendered: its id and edition, the resident and disclosed layers, the sourcing declared, and its version.
 * @typedef {Object} Pack
 * @property {string} id
 * @property {string} edition
 * @property {Resident} resident
 * @property {DisclosedLayers} disclosed
 * @property {typeof SOURCING} sourcing
 * @property {string} version `<id>@<edition>+<digest>`
 */
/** THE PACK, RENDERED. `published` is the plane's OWN answer to `op=affordances`
 *  with no target — `{ catalog, vocabularies, capture_acts, fences }` — passed
 *  straight in and never reshaped. It is the one input (§1a, K585 (1)): the
 *  fences arrive published, so a caller renders the pack without the catalogue.
 *
 *  IT THROWS ON AN EMPTY SOURCE, and that is the item's empty-case guard rather
 *  than a defensive habit. A pack rendered over an empty published vocabulary
 *  would be a pack whose vocabulary layer is EMPTY AND LOOKS RENDERED — the
 *  false-coverage shape, arriving in the one place where the whole point is that
 *  the words came from the plane. `acquireGradeNote` in `affordances.mjs` is the
 *  precedent: it throws rather than compose a sentence it cannot compose
 *  truthfully. A control that passes while asserting nothing is the failure
 *  D-216's arm 3 measured, and an empty render is how it would arrive here.
 *  @param {unknown} published the plane's own answer to `op=affordances` with no target
 *  @param {RenderOptions} [options] the reading and procedure guides the run's caller read for it
 *  @returns {Pack}
 *  @throws {Error} when the published vocabularies, acts, fences or member-only acts are empty, when contradiction's
 *    prompt is not the measured one, when a resident clause or the imported levels and states are missing, when a
 *    published wizard script names what the plane does not publish, or when a layer throws (a named act unpublished,
 *    a guide's item carrying conduct) */
export function renderPack(published, { reading_guides: readingGuides = null, procedure_guides: procedureGuides = null } = {}) {
  /** @type {Fields} */
  const p = isFields(published) ? published : {};
  const vocabularies = p.vocabularies && typeof p.vocabularies === "object" ? p.vocabularies : null;
  const catalog = isList(p.catalog) ? p.catalog : null;

  if (!vocabularies || Object.keys(vocabularies).length === 0)
    throw new Error("the pack renders the plane's PUBLISHED vocabulary and invents none, so it "
      + "cannot be rendered against an empty one: op=affordances published no vocabularies");
  if (!catalog || catalog.length === 0)
    throw new Error("the pack renders the plane's PUBLISHED act catalogue and invents none, so it "
      + "cannot be rendered against an empty one: op=affordances published no acts");

  /* The fences as the plane publishes them: `machineFences`' answer, this module's own kind (K585 (1)). */
  const fences = isList(p.fences) ? /** @type {readonly MachineFence[]} */ (p.fences) : null;
  if (!fences || fences.length === 0)
    throw new Error("the machine/member boundary is rendered from the plane's PUBLISHED fences, in the "
      + "check rows' own canned translations, and this pack writes none of its own: op=affordances "
      + "published no fences");

  const memberOnly = memberOnlyActs(catalog);
  if (memberOnly.length === 0)
    throw new Error("the machine/member boundary names the acts a machine credential cannot reach, "
      + "read from the published `mode`: the catalogue published none");

  /* R1, N345: the recommender's words are contradiction's, measured under their digest. A prompt that is
     not the measured one is a detector that never passed its fixture, so no pack renders over it. A digest
     that is null says no measurement was made: then the layer states its absence (R27) and carries no
     prompt, as the wizard scripts layer does (R9), and the rest of the pack renders. */
  if (typeof RECOMMEND_PROMPT !== "string" || RECOMMEND_PROMPT.trim() === "")
    throw new Error("the pack carries contradiction's recommender prompt and writes none of its own: "
      + "contradiction exported no RECOMMEND_PROMPT");
  if (RECOMMEND_PROMPT_SHA256 !== null && sha256HexSync(RECOMMEND_PROMPT) !== RECOMMEND_PROMPT_SHA256)
    throw new Error("the pack carries contradiction's recommender prompt only as it was measured: "
      + "sha256(RECOMMEND_PROMPT) is not contradiction's RECOMMEND_PROMPT_SHA256");

  /* R37, R38: the research boundary is resident in every run and ask, so a pack without one of its clauses is not
     rendered: a run would hold the rest of its instructions and not this. */
  for (const c of [0, 1, 2, 3, 4].map((i) => RESEARCH_BOUNDARY_CLAUSES?.[i]))
    if (!c || typeof c.text !== "string" || c.text.trim() === "")
      throw new Error("the resident research boundary carries record content as data (R37), discovery that is not "
        + "capture, files read only as extracted text and capture requested only for a held address (R38), each quoted "
        + "from canon: one of its clauses is not held");

  const levels = Object.keys(OBSERVATION_LEVELS);
  const states = Object.keys(OBSERVATION_STATES);
  if (levels.length === 0 || states.length === 0)
    throw new Error("the four-level rule and the absence vocabulary are imported from observation-log and "
      + "one of them is empty; a rule stated in words nobody holds is not a rule");

  /* R10: wizard scripts the plane publishes are validated here, and a step
     naming a screen the plane does not publish, or an act that is not an op of
     the screen it names, throws, so a pack rendered at build fails the build.
     Absent, the layer states its absence (R9). */
  const wizardScripts = isList(p.wizard_scripts) ? p.wizard_scripts : null;
  if (wizardScripts) validateWizardScripts(wizardScripts, p.screens);

  const disclosed = disclosedLayers({ vocabularies, catalog, captureActs: p.capture_acts, wizardScripts, published: p,
                                     readingGuides, procedureGuides });
  /** @type {{readonly [layer: string]: {readonly load_when: string}}} each disclosed layer, read for its load_when */
  const loads = disclosed;

  /* THE RESIDENT LAYER. Everything a run must hold from its first token, and
     nothing else — the five members named in the header, each with the sourcing
     it was rendered under so a reader of the PACK can tell an authored sentence
     from an emitted one without reading this file. */
  const resident = {
    objective: { text: OBJECTIVE, source: AUTHORED_SOURCES.OBJECTIVE, sourcing: SOURCING.objective },
    boundary: {
      rule: BOUNDARY, source: AUTHORED_SOURCES.BOUNDARY, sourcing: SOURCING.boundary_rule,
      /* The fences in the plane's own words, verbatim, never paraphrased. */
      fences, fences_sourcing: SOURCING.fences,
      member_only_acts: memberOnly, member_only_sourcing: SOURCING.member_only,
      /* STATED, because the subset is the honest description of what was
         rendered and an unstated limit reads as completeness. */
      fences_note: "the fences rendered here are those carrying a canned translation; the plane can "
        + "refuse a machine in words this pack does not hold, and this pack paraphrases none of them",
    },
    four_level: {
      rule: FOUR_LEVEL_RULE, completeness: SEARCH_COMPLETENESS,
      source: AUTHORED_SOURCES.FOUR_LEVEL_RULE, section: FOUR_LEVEL_SECTION,
      sourcing: SOURCING.four_level,
      levels: OBSERVATION_LEVELS, levels_sourcing: SOURCING.levels,
      answer_shape: ABSENCE_ANSWER_SHAPE,
    },
    absence: { states: OBSERVATION_STATES, sourcing: SOURCING.absence },
    /* R2, R37, R38: held from the first token of every run, ask and draft; each clause carries its source. */
    research_boundary: { clauses: RESEARCH_BOUNDARY_CLAUSES, note: RESEARCH_BOUNDARY_NOTE,
                         sourcing: SOURCING.research_boundary },
    /* WHAT MAY BE ASKED FOR. The disclosed layer's NAMES are resident — a run
       that does not know a layer exists cannot ask for it — and its bodies are
       not. That is the whole of progressive disclosure as a mechanism rather
       than an intention (§14b.1). */
    disclosable: Object.entries(loads).map(([k, layer]) => ({ layer: k, load_when: layer.load_when })),
  };

  const pack = { id: SKILL_PACK_ID, edition: DOCTRINE_EDITION, resident, disclosed,
                 sourcing: SOURCING };
  return { ...pack, version: packVersion(pack) };
}

/** THE PROGRESSIVELY-DISCLOSED LAYERS (§14b.1). Each names the work that loads
 *  it, so "loads when the run reaches work that needs them" is a field a
 *  scheduler can read rather than a sentence a model must interpret.
 *  @param {DisclosedInputs} [inputs] what was published, and the guides passed
 *  @returns {DisclosedLayers}
 *  @throws {Error} when a layer names an act the catalogue does not publish beside one it does, or a guide's item
 *    carries conduct */
export function disclosedLayers({ vocabularies, catalog, captureActs, wizardScripts = null, published = {},
                                  readingGuides = null, procedureGuides = null } = {}) {
  return {
    /* SK-2's judgement layers first, so `disclosable` lists what the run is
       INSTRUCTED BY before what it is given to work with. Spread from one
       function rather than restated here: `skilldoctrine.mjs` decides what its
       layers are and this file never holds a second list of them, so a layer
       added there arrives in the pack — and in the pack's version — without an
       edit here. */
    ...judgementLayers(),
    vocabularies: {
      load_when: "the run composes a version, or renders any closed set to a member",
      sourcing: SOURCING.vocabularies,
      body: vocabularies,
    },
    acts: {
      load_when: "the run needs to know what a member could do next with what it proposes",
      sourcing: SOURCING.acts,
      body: { catalog, capture_acts: isList(captureActs) ? captureActs : [] },
    },
    bounds: {
      load_when: "the run opens, resumes, or must say which bound stopped it",
      sourcing: SOURCING.bounds,
      body: { bounds: RUN_BOUNDS, endings: RUN_ENDINGS },
    },
    refusals: {
      load_when: "the run is refused, and must surface the record's own words rather than its own",
      sourcing: SOURCING.refusals,
      body: Object.fromEntries(Object.entries(AI_RUN_CHECKS)
        .map(/** @returns {[string, {check: string, says: string}]} */
          ([code, row]) => [code, { check: row.check, says: row.translation }])),
    },
    /* N345, R27. The words a run recommends under on a contradiction candidate, contradiction's own and
       unchanged, with the digest they were measured under; carried, never reworded, so the pack's version
       moves when they do. */
    contradiction: RECOMMEND_PROMPT_SHA256 !== null ? {
      load_when: "the run judges or recommends on a contradiction candidate's two sides",
      sourcing: SOURCING.contradiction,
      body: { recommend_prompt: RECOMMEND_PROMPT, recommend_prompt_sha256: RECOMMEND_PROMPT_SHA256 },
    } : {
      load_when: "never, in this edition",
      sourcing: SOURCING.contradiction_unmeasured,
      body: {},
      /* THE ABSENCE, STATED IN THE PACK ITSELF, as the wizard scripts layer states its own. */
      absent_because: localize("skills.skillpack.contradictions_recommender_prompt_has_passed", "contradiction's recommender prompt has passed no measurement: its digest is null until the blind fixture of dissolved pairs is run under it and recorded, and a prompt no measurement vouches for is not given to a run as the words it recommends under."),
    },
    /* R28, R29 (K608, K660). The Action layer's rules a run proposing plan options works under, and the acts
       it may use and must leave to a member, read from the published catalogue; a stated absence while the
       plane publishes no planning act. Authored in `skilldoctrine.mjs`, as the judgement layers are. */
    action_planning: actionPlanningLayer(catalog),
    /* R30 (K921). The rules a run proposing a filing template's wording works under, and the template acts it
       may use and must leave to a member, read from the published catalogue; a stated absence while the plane
       publishes no template proposal act. */
    filing_drafting: filingDraftingLayer(catalog),
    /* R31 (DEC-101 (1), K1019). The doctrine a run drafting a new edition's statement of what changed works
       under, and the acts it may use and must leave to a member, read from the published catalogue; a stated
       absence while the plane publishes no edition statement proposal act. */
    edition_statement: editionStatementLayer(catalog),
    /* R32 (DEC-121 (3), (4), K1364 B3). The doctrine a run drafting or critiquing a wizard script works under,
       and the acts it may use and must leave to a member, read from the published catalogue; a stated absence
       while the plane publishes no wizard script proposal act. */
    wizard_authoring: wizardAuthoringLayer(catalog),
    /* R33 (A LAW; K1474). The doctrine a run looking for the law works under, and the standard proposal, the capture
       request and the adoption left to a member, read from the published catalogue; a stated absence while the plane
       publishes no standard proposal act, and deployable only in the mode its load_when names. */
    legal_lookup: legalLookupLayer(catalog),
    /* R34 (Q1-5; K1474 (i)-(iii)). The doctrine a member's ask is answered under, with `answers`' checks as the plane
       publishes them; a stated absence while the plane publishes none. */
    ask: askLayer(published),
    /* R35 (K1479, K1502). Loaded only where the asking member's own switch is on, which this pack never reads. */
    suggestions: suggestionsLayer(),
    /* R36 (DEC-153; K1841). The doctrine a run drafting in a member's own-words field works under, with its acts read
       from the published catalogue; a stated absence while the plane publishes no writing help act. */
    writing_help: writingHelpLayer(catalog),
    /* R39 (N669; DEC-127, DEC-157, DEC-179; K2200). The doctrine a run drafting the interface words a group's language
       lacks, or reading a kept word back into English, works under, with its acts read from the published catalogue
       and record-grammar's translation label; a stated absence while the plane publishes no translation draft act. */
    interface_translation: interfaceTranslationLayer(catalog),
    /* R45 (T45; N861, N887). The doctrine a member's action draft (reading a prepared text, documenting an infraction for
       an audience, bearings on a reply) works under, with its acts read from the published catalogue; R48 (T46; N920):
       and the status report task, its act read on its own; a stated absence while the plane publishes none of them. */
    action_drafting: actionDraftingLayer(catalog),
    /* R49 (T48; N670; DEC-127 (3), (4)). The doctrine a draft translating the group's own writing into a member's
       language works under, with its act read from the published catalogue; a stated absence while the plane publishes
       no reading translation act. */
    reading_translation: readingTranslationLayer(catalog),
    /* R46 (T45; N858). The procedure guides for the kind of action a run or draft concerns, passed by its caller
       (`reading-guides.procedureGuidesFor`, its R13), their items only and scanned by R16, or a stated absence. */
    procedure_guide: procedureGuideLayer(procedureGuides),
    wizard_scripts: isList(wizardScripts) ? {
      load_when: "the run guides a member through a path to a result, or must say which steps reach it",
      sourcing: SOURCING.wizard_scripts_published,
      body: wizardScripts.map((w) => offerableScript(w)),
    } : {
      load_when: "never, in this edition",
      sourcing: SOURCING.wizard_scripts,
      body: [],
      /* THE ABSENCE, STATED IN THE PACK ITSELF. A run reading this layer learns
         that the pack holds no wizard scripts, which is a different fact from a
         pack that forgot to carry them. */
      absent_because: localize("skills.skillpack.a_wizard_script_is_data", "a wizard script is DATA whose every step names a screen and an op of that screen, and it is worth carrying only if a step naming a screen or an op that does not exist FAILS THE BUILD. The plane has not published its screen registry and its wizard scripts to this render, so no script could be validated here, and none is carried: the layer waits on the plane publishing both."),
    },
    /* T41 (T41-27; N820). R40: the guide in force for each kind of document the run reads, passed by the run's caller
       (`reading-guides.guideFor`, its R5), its items only and checked for conduct, or a stated absence with none. R41,
       R42, R44: the interview and planning, exploring, reading inside documents, and the case's account and its check,
       each a quotation of the investigation's canon (R43). */
    reading_guide: readingGuideLayer(readingGuides),
    enquire: enquireLayer(),
    explore: exploreLayer(),
    reading: readingLayer(),
    case_account: caseAccountLayer(),
    account_check: accountCheckLayer(),
  };
}

/** R10. Every wizard script is a list of steps, each naming a screen the plane
 *  published and, unless its act is null (a step that only reads), an op that
 *  screen lists; anything else throws, naming the script, the step and the
 *  unknown name, and nothing renders. The names are read from what was
 *  published (`published.screens[].acts`), so this file holds none of them. */
/** R50: what a run needs to offer a script, never the instance's running counts or approvals. `finished`, `approver`
 *  and `approved` (and any other count of use) change while a run is open, and the pack's version digests the body, so
 *  carrying them made a later segment refuse SKILL_VERSION_MISMATCH. A script's own `version` stays: it moves only
 *  when the script does. */
const USE_FIELD = /^(finished|approver|approved|started|abandoned|stopped|uses?|used|runs?|count|.*_(count|uses|runs))$/;
/**
 * @template T
 * @param {T} w a published wizard script; anything but a plain object is handed back unchanged
 * @returns {T | Fields} the script's own fields but its counts of use, or `w` itself
 */
export function offerableScript(w) {
  if (!isFields(w) || Array.isArray(w)) return w;
  return Object.fromEntries(Object.entries(w).filter(([k]) => !USE_FIELD.test(k)));
}

/** @param {readonly unknown[]} scripts the published wizard scripts @param {unknown} screens the published screens
 *  @throws {Error} naming the script and the step, when a step names a screen or an act the plane does not publish */
function validateWizardScripts(scripts, screens) {
  /** @type {Map<string, Set<unknown>>} */
  const opsByScreen = new Map(/** @type {[string, Set<unknown>][]} */ ([]));
  for (const sc of isList(screens) ? screens : []) {
    if (!isFields(sc) || typeof sc.id !== "string") continue;
    opsByScreen.set(sc.id, new Set((isList(sc.acts) ? sc.acts : [])
      .map((a) => (isFields(a) ? a.id : a)).filter((a) => typeof a === "string")));
  }
  scripts.forEach((script, i) => {
    const w = /** @type {Fields | null | undefined} */ (script);
    const name = w && typeof w.id === "string" ? w.id : `#${i}`;
    const steps = w && isList(w.steps) ? w.steps : [];
    if (steps.length === 0)
      throw new Error(`wizard script ${name} has no steps: a wizard script is a path of steps, each naming a `
        + "screen the plane publishes and an op of that screen");
    steps.forEach((step, j) => {
      const st = /** @type {Fields | null | undefined} */ (step);
      const screen = st && st.screen, act = st ? st.act : undefined;
      /* A published screen's ops: absent exactly when the plane does not publish the screen. */
      const ops = typeof screen === "string" ? opsByScreen.get(screen) : undefined;
      if (ops === undefined)
        throw new Error(`wizard script ${name} step ${j + 1} names the screen ${JSON.stringify(screen)}, `
          + "which the plane does not publish");
      if (act !== null && !ops.has(act))
        throw new Error(`wizard script ${name} step ${j + 1} names the act ${JSON.stringify(act)}, `
          + `which is not an op of the screen ${JSON.stringify(screen)}`);
    });
  });
}

/* --------------------------------------------------------------- the version */

/** Deterministic key order, all the way down. Two renders of the same pack must
 *  produce the same bytes or the version is noise.
 *  @param {unknown} value @returns {string} */
function canonical(value) {
  if (!isFields(value)) return JSON.stringify(value) ?? "null";   /* null, or not an object */
  if (isList(value)) return "[" + value.map((v) => canonical(v)).join(",") + "]";
  return "{" + Object.keys(value).sort()
    .map((k) => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
}

/** FNV-1a in two lanes with different offset bases, 16 hex. An IDENTITY digest:
 *  it answers "is this the same pack" and nothing gates on it. See the header.
 *  @param {string} text @returns {string} */
function digest(text) {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** THE VERSION STRING THE RUN RECORDS. `<id>@<edition>+<digest>`.
 *  Computed over the pack WITHOUT its version field, which is the only way a
 *  digest over a self-describing object terminates.
 *  @param {unknown} pack a rendered pack, or anything: an identity digest over whatever it is handed
 *  @returns {string} */
export function packVersion(pack) {
  const { version, ...rest } = /** @type {Fields} */ (pack || {});
  return `${SKILL_PACK_ID}@${DOCTRINE_EDITION}+${digest(canonical(rest))}`;
}

/* ------------------------------------------------------------------ refusal

   ONE code, C-22.7, and its predicate is `run-rules`' (its R8; K82 (4), K194,
   K617): `checkSkillVersion` is held there, which the run's open calls, and
   re-exported here with `parseSkillVersion` (R12, R13; N156), so no copy of
   either is held in this module. The row is named here by key
   (`SKILL_CHECKS`, from `skilldoctrine.mjs`) and never copied (R25). What the
   predicate refuses and why is stated at its site: a blank version, or one
   that is not `<pack>@<edition>`, and never a well-formed version this module
   did not render, so a rerun under a newer pack can record it. */
export { checkSkillVersion, parseSkillVersion } from "./run-rules/index.mjs";
