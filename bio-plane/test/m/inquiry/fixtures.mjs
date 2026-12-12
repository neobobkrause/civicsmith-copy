/* inquiry's published fixtures (fix round 10; K4990, K4993, K4995, K5044): what the module answers, made by its real code
   over the real record, promotion, retrieval and membership each time a test calls one, never stored. A module that reads
   inquiry takes its answer from here and never builds one by hand. Each export returns the real answers together with the
   ids the real code was given. */
import { world, inquiryMd, V, MACHINE, present } from "./fixture.mjs";
/** @import { Inquiry, ActRefusal, Disposed, DisposeArgs, DatedWaits, MigratedSurfacing, Partition, ReadRefusal, QuestionWaits,
 *    Divided, DivideArgs, Grounded, GroundArgs } from "../../../src/inquiry/index.mjs" */
/** @import { BasisAnswer } from "../../../src/leg-earning/index.mjs" */
/** @import { CapturedForQuery } from "../../../src/capture/index.mjs" */
/** @import { FrontList } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { World, Promoted } from "./fixture.mjs" */
/** A promotion's answer that refused, as promotion gave it: `ok` false and every member it carries.
 *  @typedef {Promoted & {ok: false}} PromotionRefused */
/** `basisForUnread`'s answers: the real inquiry, its basis read for no question (`noId`) and for an id it does not hold
 *  (`unheld`, that id `unheldId`).
 *  @typedef {{inquiry: Inquiry, noId: BasisAnswer, unheld: BasisAnswer, unheldId: string}} BasisForUnreadFixture */
/** `basisRefusals`' answers: the two worlds, the questions named, and the four refusals of a promotion of a bad basis.
 *  @typedef {{world: World, machineWorld: World, question: string, cycleQuestion: string, basisRefused: PromotionRefused,
 *             selfBasis: PromotionRefused, basisCycle: PromotionRefused, machinePassageUnchecked: PromotionRefused}} BasisRefusalsFixture */
/** `disposeAct`'s answers: the world, the real inquiry, the selection's ids and handle, the state, reason and author
 *  disposed with, the three answers of the act, and the act itself to ask again.
 *  @typedef {{world: World, inquiry: Inquiry, ids: string[], handle: string, to: string, reason: string, author: string,
 *             done: Disposed | ActRefusal, unknownSelection: Disposed | ActRefusal, notYours: Disposed | ActRefusal,
 *             dispose: (args?: DisposeArgs) => Disposed | ActRefusal}} DisposeActFixture */
/** `datedWaitOf`'s answers: the real inquiry, the question, the viewer, the day and the instant, and the three reads.
 *  @typedef {{inquiry: Inquiry, question: string, viewer: string, date: string, asOf: string, answer: DatedWaits,
 *             before: DatedWaits, none: DatedWaits}} DatedWaitFixture */
/** `migratedSurfacing`'s answers: the real inquiry, the two questions and the surfacing read of each.
 *  @typedef {{inquiry: Inquiry, migrated: string, plain: string, migratedAnswer: MigratedSurfacing | null,
 *             plainAnswer: MigratedSurfacing | null}} MigratedSurfacingFixture */
/** `readRefusals`' answers: the real inquiry, the ids read, the viewer kept out, and the four partition reads.
 *  @typedef {{inquiry: Inquiry, question: string, visibleQuestion: string, document: string, absentId: string, outsider: string,
 *             notAnInquiry: Partition | ReadRefusal, absent: Partition | ReadRefusal, hiddenFromViewer: Partition | ReadRefusal,
 *             visible: Partition | ReadRefusal}} ReadRefusalsFixture */
/** `questionWaitsSetAside`'s answers: the real inquiry, the question and the document, the two members, the two reasons,
 *  and the three reads.
 *  @typedef {{inquiry: Inquiry, question: string, document: string, asker: string, setter: string, reason: string,
 *             restoreReason: string, answer: QuestionWaits, hiddenFrom: QuestionWaits, restored: QuestionWaits}} QuestionWaitsSetAsideFixture */
/** `divideAnswers`' answers: the world, the question divided, its two children's ids, the record a child's id collides
 *  with, the document, and the act's answers.
 *  @typedef {{world: World, parent: string, children: [string, string], existing: string, document: string,
 *             childExists: Divided | ActRefusal, noHome: Divided | ActRefusal, noReason: Divided | ActRefusal,
 *             notAnInquiry: Divided | ActRefusal, absent: Divided | ActRefusal, machine: Divided | ActRefusal,
 *             divided: Divided | ActRefusal}} DivideAnswersFixture */
/** `groundAnswers`' answers: the world, the question and the document, the act's answers, and the question's bytes after
 *  the authored act and after the refusals.
 *  @typedef {{world: World, question: string, document: string, noPartition: Grounded | ActRefusal,
 *             notAnInquiry: Grounded | ActRefusal, absent: Grounded | ActRefusal, cutsAgainst: Grounded | ActRefusal,
 *             authored: Grounded | ActRefusal, noReason: Grounded | ActRefusal, restructured: Grounded | ActRefusal,
 *             heldAfterAuthored: string | null, heldAfterRefusals: string | null}} GroundAnswersFixture */
/** `questionWaitsNone`'s answers: the real inquiry, the question and its read.
 *  @typedef {{inquiry: Inquiry, question: string, answer: QuestionWaits}} QuestionWaitsNoneFixture */

const A = "INFO-2026-9001-a", B = "INFO-2026-9002-b";
const Q = "INQ-2026-9001-q", R = "INQ-2026-9002-r", S = "INQ-2026-9003-s", MIGRATED = "INQ-2026-9004-m";
const P = "INQ-2026-9010-p", C1 = "INQ-2026-9011-a", C2 = "INQ-2026-9012-b", E = "INQ-2026-9013-e", G = "INQ-2026-9014-g";
/** A fixture's own act that must be accepted; a refusal stops the fixture here, naming it.
 *  @template {{ok?: unknown}} T @param {T} r @param {string} what @returns {T} */
const must = (r, what) => {
  if (!r || r.ok !== true) throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A fixture's own act that must be refused; an acceptance stops the fixture here, naming it. The refusal is answered
 *  member for member as promotion gave it.
 *  @param {Promoted} r @param {string} what @returns {PromotionRefused} */
const refused = (r, what) => {
  if (r.ok !== false) throw new Error(`fixture ${what} accepted: ${JSON.stringify(r).slice(0, 300)}`);
  return { ...r, ok: false };
};

/** R16 (leg-earning R4): `basisFor` asked for no question at all, which it cannot read (`NO_ID`), and for one the record
 *  does not hold, which it reads as a question resting on nothing.
 *  @returns {BasisForUnreadFixture} */
export function basisForUnread() {
  const w = world();
  return { inquiry: w.k, noId: w.k.basisFor(""), unheld: w.k.basisFor("INQ-2026-9099-x"), unheldId: "INQ-2026-9099-x" };
}

/** R11, R62: the refusals a promotion of an inquiry's basis is answered with, each from a real promote of a bad basis:
 *  `basisRefused` (a leg whose role is no role, with its `findings`), `selfBasis` (a leg resting on the
 *  question itself), `basisCycle` (a leg closing a cycle, with the whole `path`) and `machinePassageUnchecked` (the read
 *  that says whether a member may cite a machine's passage fails). `question` is the id the first, second and fourth name,
 *  `cycleQuestion` the one the third does. Nothing is written by any of them.
 *  @returns {BasisRefusalsFixture} */
export function basisRefusals() {
  const w = world(); w.member("alice"); w.doc(A); w.doc(B);
  const basisRefused = refused(w.promote(Q, inquiryMd(Q, { legs: [{ target: A, role: "maybe" }] }), null, { author: V("alice") }), "basisRefused");
  const selfBasis = refused(w.promote(Q, inquiryMd(Q, { legs: [{ target: Q }] }), null, { author: V("alice") }), "selfBasis");
  must(w.promote(R, inquiryMd(R, { legs: [{ target: A }] }), null, { author: V("alice") }), "question R");
  must(w.promote(S, inquiryMd(S, { legs: [{ target: R }] }), null, { author: V("alice") }), "question S");
  const basisCycle = refused(w.promote(R, inquiryMd(R, { legs: [{ target: A }, { target: S }] }), undefined, { author: V("alice") }), "basisCycle");
  const m = world(); m.member("alice"); m.doc(A);
  m.k.onMachinePassage("run-productions", () => { throw new Error("the read is down"); });
  const machinePassageUnchecked = refused(m.promote(Q, inquiryMd(Q, { legs: [{ target: A }] }), null, { author: V("alice") }), "machinePassageUnchecked");
  return { world: w, machineWorld: m, question: Q, cycleQuestion: R, basisRefused, selfBasis, basisCycle, machinePassageUnchecked };
}

/** R20–R22 (`dispose`): the real act over a real selection and the real promotion. `done` is the answer of deferring two
 *  questions at once; `unknownSelection` and `notYours` the answers for a handle nothing holds and for a selection another
 *  owner made; `dispose(args)` makes the same act again over `handle` with the viewer, owner and author given.
 *  @param {{to?: string, reason?: string, author?: string}} [options] the state disposed to, its reason and its author
 *  @returns {DisposeActFixture} */
export function disposeAct({ to = "deferred", reason = "later", author = V("alice") } = {}) {
  const w = world(); w.member("alice");
  w.inquiry(Q); w.inquiry(R);
  w.select("pair", [Q, R]);
  /** @param {DisposeArgs} [args] the members that replace the act's own @returns {Disposed | ActRefusal} */
  const act = (args = {}) => w.k.dispose({ handle: "pair", to, reason, viewer: "admin", owner: "o", author, ...args });
  const notYours = act({ owner: "someone-else" });
  const unknownSelection = act({ handle: "sel-none" });
  const done = act();
  return { world: w, inquiry: w.k, ids: [Q, R], handle: "pair", to, reason, author, done, unknownSelection, notYours,
           dispose: act };
}

/** R55 (the dated waits notice-producers reads, K2480): one dated wait, `viewer`'s own, stated on a question by that viewer's
 *  promotion, and the real `datedWaits` answer to that viewer at `asOf` (its local midnight of `date`, 07:00Z in October,
 *  Los Angeles time: `due`), and at one second before it (`before`, `waiting`). `viewer` is a member stamp (`member:<id>`),
 *  `date` a day (`YYYY-MM-DD`). `answer` is the real answer as `datedWaits` gives it: its zone, its waits, each with its
 *  text, description, date, state and `set_by`. `admin` reads none of it.
 *  @param {{viewer?: string, date?: string, asOf?: string}} [options] the member stamp, the day and the instant read at
 *  @returns {DatedWaitFixture} */
export function datedWaitOf({ viewer = V("alice"), date = "2026-10-10", asOf = `${date}T07:00:00Z` } = {}) {
  const w = world({ view: () => ({ time_zone: { value: "America/Los_Angeles" } }) });
  const member = viewer.slice("member:".length);
  w.member(member);
  const question = "INQ-2026-9005-w";
  must(w.promote(question, inquiryMd(question, { extra: ["recheck_triggers:", `  - text: "the auditor's reply"`,
    `    description: "from the City"`, `    date: "${date}"`] }), null, { author: viewer }), "dated-wait question");
  return { inquiry: w.k, question, viewer, date, asOf,
           answer: w.k.datedWaits({ member: viewer, asOf, viewer }),
           before: w.k.datedWaits({ member: viewer, asOf: `${date}T06:59:59Z`, viewer }),
           none: w.k.datedWaits({ member: viewer, asOf, viewer: "admin" }) };
}

/** R49 (`migratedSurfacing`): the surfacing a migration replay recorded for `migrated`, and null for `plain`, a question
 *  made on this plane.
 *  @returns {MigratedSurfacingFixture} */
export function migratedSurfacing() {
  const w = world();
  must(w.promote(MIGRATED, inquiryMd(MIGRATED), null, { migrationReplay: { capture: "c".repeat(64), promotion: "P-1" } }), "migrated question");
  w.inquiry(Q);
  return { inquiry: w.k, migrated: MIGRATED, plain: Q, migratedAnswer: w.k.migratedSurfacing(MIGRATED),
           plainAnswer: w.k.migratedSurfacing(Q) };
}

/** R33, R65: the real refusals of a read of a question (`partitionOf`, `op=inquirypartition`): `NOT_AN_INQUIRY` for a
 *  bundle that is no question, and `NO_SUCH_BUNDLE`, one answer, for an id the record does not hold and for a question the
 *  viewer may not see (`hidden`, read by `outsider`, who is not in the project that holds it).
 *  @returns {ReadRefusalsFixture} */
export function readRefusals() {
  const w = world(); w.member("alice"); w.member("bob");
  w.doc(A); w.inquiry(Q); w.inquiry(R);
  const hidden = w.project("Bob's own", "bob");
  w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, hidden, Q);
  return { inquiry: w.k, question: Q, visibleQuestion: R, document: A, absentId: "INQ-2026-9099-x", outsider: V("alice"),
           notAnInquiry: w.k.partitionOf({ id: A, viewer: "admin" }),
           absent: w.k.partitionOf({ id: "INQ-2026-9099-x", viewer: "admin" }),
           hiddenFromViewer: w.k.partitionOf({ id: Q, viewer: V("alice") }),
           visible: w.k.partitionOf({ id: R, viewer: V("alice") }) };
}

/** R55, R58 (K5130; the question's own screen reads it through `op=questionwaits`): the real `questionWaits` answer for a
 *  question with one document cited to it that another member sets aside with a reason, as the asker reads it
 *  (`answer`: `waits` the dated waits, none; `document_waits` that one wait `{document, by, reason, at}`; `history` its
 *  set-aside), then after a restore by the asker (`restored`: `document_waits` empty, `history` holding the set-aside and
 *  the restore), and as a viewer who may not see the document reads it (`hiddenFrom`: neither). `asker` and `setter` are
 *  member stamps (`member:<id>`). Made by the real capture module's set-aside and restore.
 *  @param {{asker?: string, setter?: string, reason?: string, restoreReason?: string}} [options] the two member stamps and the
 *  set-aside's and the restore's reasons
 *  @returns {QuestionWaitsSetAsideFixture} */
export function questionWaitsSetAside({ asker = V("alice"), setter = V("bob"), reason = "Not needed yet.",
                                        restoreReason = "The question needs it after all." } = {}) {
  const w = world({ capture: true });
  const askerId = asker.slice("member:".length), setterId = setter.slice("member:".length);
  w.member(askerId); w.member(setterId);
  w.inquiry(Q); w.doc(A);
  present(w.held, "registerReader").registerReader("captured-for", "capture-requests",
    /** @param {string | CapturedForQuery} ask capture's ask: always the document's, never a bare id, here */
    (ask) => ({ questions: typeof ask !== "string" && ask.document === A
      ? [{ question: Q, asker, title: "Is the question answered?", visible: true, waiting: true }] : [] }));
  /** @param {string} [viewer] */
  const read = (viewer = asker) => w.k.questionWaits({ question: Q, viewer, asOf: "2026-10-10T12:00:00Z" });
  must(present(w.held, "setAside").setAside({ ids: [A], reason, author: setter, viewer: setter }), "set-aside");
  const answer = read();
  const hidden = w.project("Setter's own", setterId);
  w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, hidden, A);
  const hiddenFrom = read();
  w.st.sql.exec(`UPDATE bundles SET project=NULL WHERE bundle_id=?`, A);
  must(present(w.held, "restoreHeld").restoreHeld({ ids: [A], reason: restoreReason, author: asker, viewer: asker }), "restore");
  return { inquiry: w.k, question: Q, document: A, asker, setter, reason, restoreReason, answer, hiddenFrom, restored: read() };
}

/** R23–R25 (`op=inquirydivide`): the real division of a question of two supporting legs into two children, as the answer
 *  a screen reads it (`divided`: `into`, `children`, `apportionment`), and each refusal the screens build by hand, from the
 *  real act over this world: `childExists` (a child's id names a record already: `CHILD_EXISTS`), `noHome` (both children
 *  take leg 0, so leg 1 is no child's: `NO_APPORTIONMENT`, its `orphans` naming it), `noReason` (`NO_REASON`), `notAnInquiry`
 *  (a document: `NOT_AN_INQUIRY`), `absent` (`NO_SUCH_BUNDLE`) and `machine` (a machine's author: `MACHINE_CANNOT_DIVIDE`,
 *  with its row). A refusal writes nothing, so each is asked before the division that lands.
 *  @returns {DivideAnswersFixture} */
export function divideAnswers() {
  const w = world(); w.member("alice"); w.doc(A); w.doc(B);
  w.inquiry(P, { legs: [{ target: A }, { target: B }] });
  w.inquiry(E);
  /** @param {number[]} a @param {number[]} b */
  const kids = (a, b) => [{ id: C1, question: "First half?", legs: a }, { id: C2, question: "Second half?", legs: b }];
  /** @param {DivideArgs} [extra] the members that replace the act's own */
  const act = (extra = {}) => w.k.divide({ target: P, reason: "two questions", children: kids([0], [1]), viewer: "admin",
                                            author: V("alice"), ...extra });
  const childExists = w.k.divide({ target: P, reason: "two questions", viewer: "admin", author: V("alice"),
    children: [{ id: E, question: "First half?", legs: [0] }, { id: C2, question: "Second half?", legs: [1] }] });
  const noHome = act({ children: kids([0], [0]) });
  const noReason = act({ reason: "" });
  const notAnInquiry = act({ target: A });
  const absent = act({ target: "INQ-2026-9099-x" });
  const machine = act({ author: MACHINE });
  const divided = act();
  /** @type {[string, string]} */
  const children = [C1, C2];
  return { world: w, parent: P, children, existing: E, document: A, childExists, noHome, noReason, notAnInquiry,
           absent, machine, divided };
}

/** R27, R85 (`op=inquiryground`): the real partition of a question with a supporting and a cutting leg, as the answer a
 *  screen reads it (`authored`), its restructure (`restructured`: the empty partition, with a reason), and each refusal the
 *  screens build by hand: `noPartition` (`NO_PARTITION`), `notAnInquiry` (`NOT_AN_INQUIRY`), `absent` (`NO_SUCH_BUNDLE`),
 *  `cutsAgainst` (a partition naming the cutting leg: `BASIS_REFUSED`, its finding naming the leg) and `noReason` (a
 *  restructure without its reason: `NO_REASON`). `heldAfterAuthored` and `heldAfterRefusals` are the question's bytes
 *  after the authored act and after every refusal: a refusal writes nothing, so they are equal.
 *  @returns {GroundAnswersFixture} */
export function groundAnswers() {
  const w = world(); w.member("alice"); w.doc(A); w.doc(B);
  w.inquiry(G, { legs: [{ target: A }, { target: B, role: "cuts_against" }] });
  /* the partition, where one is given: absent, the act is asked with no `grounds` member at all */
  /** @param {FrontList | undefined} grounds the groups, each `{ground, legs}` @returns {GroundArgs} */
  const partitionGiven = (grounds) => {
    if (grounds === undefined) return {};
    return { grounds };
  };
  /** @param {FrontList | undefined} grounds the groups, each `{ground, legs}` @param {GroundArgs} [extra] the members that replace the act's own */
  const ground = (grounds, extra = {}) =>
 w.k.ground({ target: G, ...partitionGiven(grounds), viewer: "admin", author: V("alice"), ...extra });
  const noPartition = ground(undefined);
  const notAnInquiry = ground([], { target: A });
  const absent = ground([], { target: "INQ-2026-9099-x" });
  const cutsAgainst = ground([{ ground: "g1", legs: [0, 1] }]);
  const authored = ground([{ ground: "g1", legs: [0] }]);
  const heldAfterAuthored = w.text(G);
  const noReason = ground([{ ground: "g2", legs: [0] }], { reason: "" });
  const heldAfterRefusals = w.text(G);
  const restructured = ground([], { reason: "no grouping after all" });
  return { world: w, question: G, document: A, noPartition, notAnInquiry, absent, cutsAgainst, authored, noReason,
           restructured, heldAfterAuthored, heldAfterRefusals };
}

/** R55, R58 (`op=questionwaits`): the real `questionWaits` answer for a question nobody has made a wait on, read by its
 *  asker: no dated wait, no set-aside, nothing in its history. The world holds `capture`, which the set-asides are read
 *  from: without it the answer says the set-asides could not be read, which is not what the screen is shown.
 *  @returns {QuestionWaitsNoneFixture} */
export function questionWaitsNone() {
  const w = world({ capture: true }); w.member("alice");
  w.inquiry(Q);
  return { inquiry: w.k, question: Q, answer: w.k.questionWaits({ question: Q, viewer: V("alice"), asOf: "2026-10-10T12:00:00Z" }) };
}
