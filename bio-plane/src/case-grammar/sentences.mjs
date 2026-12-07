/* R14, R9: the sentences of a case document's rendering that the module's own tests name, held once. They are signed,
   format-pinned text (K1333, K4024): never read from the word table, and a change is a new format. The renderers read
   them from here so a test compares the rendering with the same value instead of copying the text. */
const NO_LEVEL_TAIL = "This edition cannot be signed until its author chooses one, or the finding resting on it leaves the case.";
/**
 * R14, R9: the sentences, by name. A function's arguments are printed as they are handed.
 * @typedef {Object} Sentences
 * @property {string} noMaterials
 * @property {string} notSearched
 * @property {string} noMethod
 * @property {(finding: unknown) => string} noGradingFacts
 * @property {(finding: unknown) => string} alreadyShown
 * @property {string} chainStops
 * @property {string} noAcceptance
 * @property {string} includedWhole
 * @property {string} reliesOn
 * @property {string} onlySupporting
 * @property {(sha: unknown) => string} textFingerprint
 * @property {string} recreating
 * @property {string} noCalculation
 * @property {string} noOutcome
 * @property {string} noAccount
 * @property {string} noReviewComment
 * @property {string} leftOutUnstated
 * @property {(n: unknown) => string} leftOut "1 reviewer's comment was", any other count "s were"
 * @property {string} noApprovalRule
 * @property {string} noApproval
 * @property {string} laneEmpty
 * @property {string} standingUnread
 * @property {string} noBar
 * @property {string} caseOwner
 * @property {(observation: unknown, why: unknown) => string} noLevel
 * @property {(text: unknown) => string} publisherDisclosure
 * @property {string} noLevelTail
 * @property {string} whoElse
 */
/** @type {Readonly<Sentences>} */
export const SENTENCES = Object.freeze({
  noMaterials: "This case document lists no materials.",
  notSearched: "This case document does not state what was searched.",
  noMethod: "This case document does not state the grading method it was graded by.",
  noGradingFacts: (finding) => `This case file carries no grading facts for ${finding}, so its chain is not shown.`,
  alreadyShown: (finding) => `${finding} is already shown above in this chain.`,
  chainStops: "The chain stops here: what that finding rests on is in its own case file.",
  noAcceptance: "This case states no acceptance for it.",
  includedWhole: "Included whole in this case file.",
  reliesOn: "A finding this case relies on rests on it.",
  onlySupporting: "Only supporting findings rest on it.",
  textFingerprint: (sha) => `Extracted text fingerprint: ${sha}`,
  recreating: "Recreating a case shows it is intact and consistent. It does not show that it is true.",
  noCalculation: "No calculation is reached by this case's findings.",
  noOutcome: "No outcome is carried into this edition.",
  noAccount: "This case states no account.",
  noReviewComment: "The publisher included no reviewer's comment.",
  leftOutUnstated: "How many reviewers' comments were left out is not stated.",
  leftOut: (n) => `${n} reviewer's comment${n === 1 ? " was" : "s were"} left out by the publisher.`,
  noApprovalRule: "No approval rule was in force when this case was signed.",
  noApproval: "No approval is recorded.",
  laneEmpty: "Nothing is stated in this lane.",
  standingUnread: "Its standing against this project's bar could not be read",
  noBar: " · this project declared no bar",
  caseOwner: "the case's owner",
  noLevel: (observation, why) => `- **${observation}** — NO LEVEL IS CHOSEN: ${why}. ${NO_LEVEL_TAIL}`,
  publisherDisclosure: (text) => `The publisher's disclosure: ${text}`,
  noLevelTail: NO_LEVEL_TAIL,
  whoElse: "**Who else read this statement.**",
});
