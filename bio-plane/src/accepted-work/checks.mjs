/* accepted-work — THE ROWS (requirements: `build/requirements/accepted-work.md` R6; N522, DEC-96 items 1, 4).
 *
 * Each row is `{check, where, translation}`. Both are new at T28 and minted here, by `acceptedLegRefusals` (R3), whose
 * findings `promotion` carries inside `BASIS_REFUSED` (R4); each `where` names that site. `promotion` stamps them, and a
 * change moves `CATALOG_VERSION`. This file imports nothing. */

import { word } from '../setup-words/index.mjs';

/**
 * One row: its check, the site that mints it, and its translation.
 * @typedef {{check: string, where: string, translation: string}} AcceptedWorkCheckRow
 */
/**
 * R6: the module's two rows, by code.
 * @typedef {{IMPORTED_NOT_ACCEPTED: AcceptedWorkCheckRow, ACCEPTED_WORK_UNREADABLE: AcceptedWorkCheckRow}} AcceptedWorkChecks
 */

/** @type {AcceptedWorkChecks} */
export const ACCEPTED_WORK_CHECKS = {
  IMPORTED_NOT_ACCEPTED: {
    check: 'C-21.4',
    where: 'src/accepted-work/index.mjs acceptedLegRefusals > is-imported-accepted',
    translation: word('refusal.IMPORTED_NOT_ACCEPTED'),
  },
  ACCEPTED_WORK_UNREADABLE: {
    check: 'C-21.5',
    where: 'src/accepted-work/index.mjs acceptedLegRefusals > is-accepted-work-readable',
    translation: word('refusal.ACCEPTED_WORK_UNREADABLE'),
  },
};
