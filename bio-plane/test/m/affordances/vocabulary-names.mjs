/* affordances' tests: the names of VOCABULARIES' vocabularies, written out so a test that reads each vocabulary in turn
   names it by a name the checker reads (S3). Each test that walks them holds this list to VOCABULARIES' own keys first. */
import { VOCABULARIES } from "../../../src/affordances.mjs";

/** @type {Array<keyof typeof VOCABULARIES>} */
export const VOCABULARY_NAMES = ["action_kind", "law_levels", "dispositions", "subject_positions", "basis_roles",
  "entity_kinds", "relation_kinds", "stage_requiredness", "action_basis_kinds", "correspondence_directions",
  "correspondence_stages", "correspondence_outcomes", "resolutions", "risk_tiers", "version_states", "version_edges",
  "version_reason_required", "rung_ladder", "rung_correction_key", "rung_absence_grounds", "rung_consequences",
  "irreversible_weight", "sufficiency_claim_states", "content_mint_states", "contradiction_coordinates",
  "plurality_differences", "resolution_kinds", "norm_canons", "dismissal_reasons", "template_states",
  "template_uses", "template_review_outcomes", "local_fact_acts", "local_fact_statuses", "docket_shelves",
  "docket_entry_kinds", "docket_proposals", "docket_pressure_kinds", "larger_screen_acts", "override_grounds",
  "phrasing_kinds", "assertion_resolutions", "press_record_terms", "found_elsewhere_kinds", "bearings",
  "promise_kinds", "clock_owed_by", "clock_basis_kinds", "plan_states", "matter_states", "addressed_words",
  "project_scopes"];
