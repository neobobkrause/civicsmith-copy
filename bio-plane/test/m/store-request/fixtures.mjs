/* store-request's published fixtures (K4990, K4993; K5046 (d), K5054): made by the real code when a test runs, never stored.
   `storeWorld()` is `store-assembly`'s world (its R90–R94) with this module's door, sign-ins and recipes over it (R16–R19):
   the real store, the real claim and sign-in, the page's door, recipes of real acts and a pinned clock. */
import { storeWorld as assemblyWorld, WORLD_NOW, WORLD_PASSWORD, WORLD_FOUNDER_HANDLE, WORLD_INSTANCE_NAME } from "../store-assembly/world.mjs";
import { doorOf, bootOf, routeOf, signIn, admittedAs, hold, project, trail, profiles, queue, WORLD_UNREACHED, WORLD_ORIGIN } from "./door.mjs";
import { WORLD_RELEASE_KEYS, WORLD_RUNNING_VERSION, worldDelivery, olderInstallation as olderOf, owed, lapsed, delivered, releaseNotice } from "./recipes-r10.mjs";
import { readings, machineReading, graded, sharedOrigin } from "./recipes-states.mjs";
import { holdAt, newerCapture, connection, partialPdf, unmatchedPerson, attested, paperFile, unretirable } from "./recipes-docs.mjs";
import { unnamedFounder, timeline, titlelessProject, deepChain, connectedSignIn, investigating, mentionedTogether } from "./recipes-team.mjs";
import { makeRenderer, rendered, renderPending, unfinished, partedAddress, followed } from "./recipes-capture.mjs";
import { page, pdf, question, questions, contradiction, conflict, setAside, finding, signer, published, imported, cited, rerun, assistant, writingHelp, grantAdmit, parted, largeSheet, credential, projects, draftOnly, register } from "./recipes.mjs";

/** @import { World, Member, Presenter, WorldRequest, SignInOptions, WorldSlots, HeldFile } from './door.mjs' */
/** @import { World as AssemblyWorld } from '../store-assembly/world.mjs' */
/** @import { AgentWorkerBinding } from '../../../src/ai-runs/index.mjs' */

/* ---- the kinds the recipes take (R19), for this module's recipes and every later module's test ---- */
/**
 * R19: the bindings of a world's environment the recipes read or bind (`store-assembly`'s environment, which states no kind of it, with
 * `storeWorld`'s tokens and options): the test instance and the account's seal secret `storeWorld({ ai: true })` binds, the capture
 * credentials key a test binds, the daemon's credential (`WORLD_TOKENS`), the published bucket `published` binds, and the agent worker
 * `connectedSignIn` binds (the platform's binding, a double that answers the sign-in door's request).
 * @typedef {Object} RecipeEnv
 * @property {unknown} [CIVICSMITH_TEST_INSTANCE] read for whether it is bound
 * @property {string} [ACCOUNT_SEAL_SECRET]
 * @property {unknown} [CAPTURE_CREDENTIALS_KEY] read for whether it is bound
 * @property {unknown} [DAEMON_TOKEN] a binding's value, presented as it is held
 * @property {object} [PUBLISHED] store-assembly's `memoryBucket`
 * @property {AgentWorkerBinding} [AGENT_WORKER] the platform's binding, as ai-runs states it
 */
/**
 * R19: what the recipes take of `store-assembly`'s world (its R92–R94, which states no kind of it) beside this module's `World`: its network's
 * answer for the requests `match` names (a URL prefix or a predicate of the request), its clock moved on by `tick(ms)` (answering the
 * scheduler's firing, left unstated: the answer is the scheduler's), its claim with a password and no handle (answering the founder it
 * made), and the bindings of its environment the recipes read and bind.
 * @typedef {Object} WorldActs
 * @property {(match: string | ((req: Request) => boolean), answer: (req: Request) => Promise<Response>) => object} script
 * @property tick
 * @property {(args: {password: string, handle?: null}) => Promise<object>} claim
 * @property {RecipeEnv} env
 */
/** R19: the world a recipe works over: this module's `World` with the acts of store-assembly's world the recipes take. @typedef {World & WorldActs} RecipeWorld */
/**
 * R19: a signing key of a member's own (`signer`): its public half as `ssh-keygen` writes it in base64, and a signature (armored SSHSIG) over
 * a message (text, or the bytes of a statement) in a namespace (absent: `NS_RATIFY`), the private half never leaving it.
 * @typedef {Object} Signer
 * @property {string} keyB64
 * @property {(message: string | Uint8Array, namespace?: string) => string} sign
 */
/**
 * The slots the recipes keep on a world they work over, beside door.mjs's `WorldSlots`: the counts (`CounterName`), whether the team's
 * Claude account is set (`aiAccount`), each member's signing key (`signer`), the count of `newerCapture`'s projects, and those `storeWorld`
 * sets: whether it delivers owed work (`deliver: true`), whether it verifies release notices against `WORLD_RELEASE_KEYS`, and its renderer.
 * @typedef {Object} RecipeSlots
 * @property {number} [__runs]
 * @property {number} [__contradictions]
 * @property {number} [__setasides]
 * @property {number} [__conflicts]
 * @property {number} [__findings]
 * @property {number} [__reruns]
 * @property {number} [__draftonlys]
 * @property {number} [__newer]
 * @property {boolean} [__aiAccount]
 * @property {Map<string, Signer>} [__signers]
 * @property {boolean} [__delivery]
 * @property {boolean} [__releaseKeys]
 * @property {Renderer | null} [renderer]
 */
/** R19: a value a leg's extent or grade key holds, written into the leg as given (a list as `[a, b]`). @typedef {string | number | readonly (string | number)[]} LegValue */
/**
 * R19: a leg of a question as `question` writes it: the target it rests on, its role (absent: `supports`), and the extent and grade keys the
 * leg grammar reads.
 * @typedef {Object} Leg
 * @property {string} target
 * @property {string} [role]
 * @property {LegValue} [grade]
 * @property {LegValue} [grade_axis]
 * @property {LegValue} [grade_source]
 * @property {LegValue} [ground]
 * @property {LegValue} [note]
 * @property {LegValue} [extent_kind]
 * @property {LegValue} [extent_page]
 * @property {LegValue} [extent_para]
 * @property {LegValue} [extent_part]
 * @property {LegValue} [extent_ref]
 * @property {LegValue} [extent_rect]
 */
/**
 * What `page` holds: its paragraphs and footnotes, and the project it is filed under (absent: none).
 * @typedef {Object} PageOptions
 * @property {readonly string[]} [paragraphs]
 * @property {readonly string[]} [footnotes]
 * @property {string} [project]
 */
/**
 * What `pdf` holds: its pages, the text lines on each, the generator's seed (absent: a slug of the name), the project it is filed under, and
 * its fonts (pdfgen's names; absent or null: the generator's own).
 * @typedef {Object} PdfOptions
 * @property {number} [pages]
 * @property {number} [lines]
 * @property {string | number} [seed]
 * @property {string} [project]
 * @property {readonly string[] | null} [fonts]
 */
/**
 * What `question` promotes: its title, its question's text, its legs, its id (absent or null: one minted), whether it is drawn into the
 * project, and the entity it is about (absent or null: none).
 * @typedef {Object} QuestionOptions
 * @property {string} [title]
 * @property {string} [text]
 * @property {readonly Leg[]} [legs]
 * @property {string | null} [id]
 * @property {boolean} [draw]
 * @property {string | null} [subject]
 */
/** What `questions` draws: each question's legs, by its index (absent or null: none). @typedef {{legsOf?: ((i: number) => readonly Leg[]) | null}} QuestionsOptions */
/**
 * What `cited` cites: the import `imported` answered (absent or null: one made here, accepted; unstated, as `imported`'s answer is), the
 * question's title and text, and the leg's role.
 * @typedef {Object} CitedOptions
 * @property [from]
 * @property {string} [title]
 * @property {string} [text]
 * @property {string} [role]
 */
/**
 * How far `rerun` goes: the import `imported` answered (absent or null: one made here, accepted; unstated, as `imported`'s answer is), the
 * stage it stops at (`started` or `paired`), and the title of the project's own finding.
 * @typedef {Object} RerunOptions
 * @property [from]
 * @property {string} [through]
 * @property {string} [title]
 */
/**
 * What model calls cost, as agent-worker reports it to `askusage` (ai-use R1): tokens in, out, read from and written to the cache, and the cost in dollars.
 * @typedef {Object} CallUsage
 * @property {number} input_tokens
 * @property {number} output_tokens
 * @property {number} cache_read_input_tokens
 * @property {number} cache_creation_input_tokens
 * @property {number} total_cost_usd
 */
/**
 * What `largeSheet` answers: the sheet's address, its rows and its bytes, and the owner's answer when it was acquired (unstated: the answer is the owner's).
 * @typedef {Object} LargeSheet
 * @property {string} address
 * @property {number} rows
 * @property {number} bytes
 * @property [answer]
 */
/**
 * The browser renderer a world made with `renderer: true` binds as `RENDERER` (`makeRenderer`): the page it answers for
 * an address (`serve`), its answer kept back until released (`hold`, `release`), the failure it answers (`fail`), the requests it was asked
 * (`calls`, each as the plane sent it, unstated: the request is the plane's) and its `fetch`, the binding's.
 * @typedef {Object} Renderer
 * @property {unknown[]} calls
 * @property {Map<string, string>} pages
 * @property {unknown} failure
 * @property {{promise: Promise<void>, open: () => void} | null} gate
 * @property {(address: string, html: string) => void} serve
 * @property {() => void} hold
 * @property {() => void} release
 * @property {(answer: unknown) => void} fail
 * @property {(url: string, init: {body: string}) => Promise<Response>} fetch
 */
/**
 * What a render recipe serves: the address, the shell its source serves, the page the renderer makes of it, and the project the capture is
 * filed under (absent or null: none).
 * @typedef {Object} RenderOptions
 * @property {string} [address]
 * @property {string} [shell]
 * @property {string} [html]
 * @property {string | null} [project]
 */
/**
 * What `owed` parks: the source's address, the bytes it declares, the project the capture is filed under (absent or null: none), the
 * bytes it then serves as the file, and its media type; `lapsed` also takes how far the clock moves (`by`, ms).
 * @typedef {Object} OwedOptions
 * @property {string} [address]
 * @property {number} [bytes]
 * @property {string | null} [project]
 * @property {string | Uint8Array} [body]
 * @property {string} [type]
 * @property {number} [by]
 */

/* ---- what each recipe answers (R19). A member with no kind is an owner's answer to one of the recipe's acts, left unstated: no owner states it yet. ---- */
/** `pdf`'s answer: the held file, and its pages. @typedef {HeldFile & {pages: number}} PdfHeld */
/** `parted`'s answer: the held file, and its bytes. @typedef {HeldFile & {bytes: number}} PartedFile */
/** `holdAt`'s answer: the held file, and the address it is held at. @typedef {HeldFile & {address: string}} HeldAt */
/**
 * `partialPdf`'s answer: the held file, the pages its reading left unread and the transcription made of one (the owners' answers).
 * @typedef {Object} PartialPdfRead
 * @property unread
 * @property transcribed
 */
/** `partialPdf`'s answer. @typedef {HeldFile & PartialPdfRead} PartialPdf */
/**
 * `contradiction`'s answer: the candidate, the inquiry, the run, the two projects, their documents and the run's proposal.
 * @typedef {Object} Contradiction
 * @property candidate
 * @property inquiry
 * @property {string} run
 * @property {any[]} projects
 * @property {any[]} documents
 * @property proposal
 */
/**
 * `setAside`'s answer: the project, the question, the request, the capture's digest, its document and the setting aside.
 * @typedef {Object} SetAside
 * @property project
 * @property question
 * @property request
 * @property sha
 * @property document
 * @property aside
 */
/**
 * The body `publish` takes of a finding, as `finding` makes it: its targets, each target's role, the statement and the acknowledgements.
 * @typedef {Object} PublishBody
 * @property {any[]} targets
 * @property {{[target: string]: string}} roles
 * @property {string} statement
 * @property {string} scope
 * @property {string} subjectPosition
 * @property {string} subjectJustification
 * @property {string} biasAcknowledgement
 * @property {string[]} excluded
 * @property {boolean} tieAttested
 */
/**
 * `finding`'s answer: the finding's id, its document, its project, the conclusion and the arguments `publish` takes of it.
 * @typedef {Object} Finding
 * @property id
 * @property document
 * @property {string} project
 * @property concluded
 * @property {{query: {project: string}, body: PublishBody}} publish
 */
/**
 * `conflict`'s answer: the candidate, the two inquiries, the run, the projects, their two members and the principal, the document, the proposal,
 * the opt-ins and the response.
 * @typedef {Object} Conflict
 * @property candidate
 * @property {string[]} inquiries
 * @property {string} run
 * @property {any[]} projects
 * @property {[Member, Member]} members
 * @property {Member} principal
 * @property document
 * @property proposal
 * @property {any[]} optIns the answers of the opt-ins done
 * @property response the answer of the response made (none: null)
 */
/**
 * `published`'s answer: the case and its edition, the finding, the publication's and the ratification's answers, the manifest and the case file's parts.
 * @typedef {Object} Published
 * @property case
 * @property edition
 * @property {string} finding
 * @property published
 * @property ratified
 * @property manifest
 * @property {Uint8Array[]} parts
 */
/**
 * `imported`'s answer: the import, its edition, case, group and finding, the reference it is cited by, the import's and the acceptance's answers, and the
 * source: the world that published it, its member, project, finding and publication.
 * @typedef {Object} Imported
 * @property import
 * @property edition
 * @property case
 * @property group
 * @property finding
 * @property {string} ref
 * @property imported
 * @property accepted
 * @property {{world: RecipeWorld, member: Member, project: any, finding: Finding, published: Published}} source
 */
/** `assistant`'s answer: the assistant's and the key's answers. @typedef {Object} Assisted @property assistant @property key */
/** `grantAdmit`'s answer: the grant, and what was counted to it. @typedef {Object} GrantAdmitted @property grant @property counted */
/**
 * `draftOnly`'s answer: the project, the finding, its draft, the review grant and its secret, the grant's end and the comment.
 * @typedef {Object} DraftOnly
 * @property project
 * @property finding
 * @property draft
 * @property grant
 * @property secret
 * @property {string} until
 * @property comment
 */
/** `register`'s answer: the following, the register's address, the member and the read. @typedef {Object} Registered @property follow @property {string} address @property {Member} as @property read */
/** `rendered`'s answer: the address, the owner's answer and the document. @typedef {Object} Rendered @property {string} address @property answer @property document */
/**
 * `renderPending`'s answer: the address, the capture session, the owner's answer, the open captures listed, and the release of the renderer's answer.
 * @typedef {Object} RenderPending
 * @property {string} address
 * @property session
 * @property answer
 * @property listed
 * @property {() => Promise<void>} release
 */
/**
 * `unfinished`'s answer: the address, its images, the capture session, what is outstanding, the owner's answer, the open captures listed, and the lifting of the ceiling.
 * @typedef {Object} Unfinished
 * @property {string} address
 * @property {number} images
 * @property session
 * @property outstanding
 * @property answer
 * @property listed
 * @property {() => void} lift
 */
/**
 * `owed`'s answer: the address, the bytes it declares, the capture session, the owner's pending answer and the open captures listed.
 * @typedef {Object} Owed
 * @property {string} address
 * @property {number} bytes
 * @property session
 * @property pending
 * @property listed
 */
/** `lapsed`'s answer: `owed`'s, the member signed in afresh and the open captures after the clock moved. @typedef {Owed & {as: Member, after: any}} Lapsed */
/** `delivered`'s answer: `lapsed`'s, and the copy the delivery filed. @typedef {Lapsed & {copy: any}} Delivery */
/** `partedAddress`'s answer: `delivered`'s, the bundle and its parts' digests. @typedef {Delivery & {bundle: any, parts: string[]}} PartedAddress */
/** `followed`'s answer: the capture's digest, the bundle, the upload's and the promotion's answers and the reading. @typedef {Object} Followed @property sha @property bundle @property upload @property promoted @property reading */
/**
 * `newerCapture`'s answer: the member signed in afresh, the project, the question, the document, the address, the notice, the finding and what was decided.
 * @typedef {Object} NewerCapture
 * @property {Member} as
 * @property project
 * @property question
 * @property document
 * @property {string} address
 * @property notice
 * @property finding
 * @property done
 */
/**
 * `connection`'s answer: the member signed in afresh, the entity, the documents and their digests, the connection, the choice and the instances.
 * @typedef {Object} Connection
 * @property {Member} as
 * @property entity
 * @property {any[]} documents
 * @property {any[]} shas
 * @property connection
 * @property chose
 * @property instances
 */
/** `unmatchedPerson`'s answer: the capture's digest, the bundle, the unresolved names, the people and the claim. @typedef {Object} UnmatchedPerson @property sha @property bundle @property unresolved @property {any[]} people @property claim */
/**
 * `attested`'s answer: the capture's digest, its document and address, the attestation asked again (with the authority and the archive, or without), and the answer.
 * @typedef {Object} Attested
 * @property sha
 * @property document
 * @property address
 * @property {(t?: boolean, a?: boolean) => Promise<any>} ask
 * @property answer
 */
/** `paperFile`'s answer: the bundle and its route. @typedef {Object} PaperFile @property bundle @property route */
/** `unretirable`'s answer: the bundle and the owner's refusal. @typedef {Object} Unretirable @property bundle @property refused */
/**
 * `releaseNotice`'s answer: the notice as signed, the member signed in afresh and the read.
 * @typedef {Object} ReleaseNoticed
 * @property {{version: string, date: string, manifest: string, security: boolean, notes: {members: string, administrators: string, must_do: string}}} notice
 * @property {Member} as
 * @property read
 */
/**
 * `readings`' answer: the question, its project, the document, the version in each state and the current one.
 * @typedef {Object} Readings
 * @property question
 * @property {string} project
 * @property document
 * @property {{accepted: string | undefined, considering: string | undefined, rejected: string | undefined, suggested: string | undefined}} versions
 * @property {string | undefined} current
 */
/** `machineReading`'s answer: the question, its project, the document, the run, its version and the suggestion. @typedef {Object} MachineReading @property question @property {string} project @property document @property {string} run @property {string} version @property suggested */
/** `graded`'s answer: the question, its project, the subject, the document, the resolution and the strength. @typedef {Object} Graded @property question @property {string} project @property subject @property document @property resolved @property strength */
/** `sharedOrigin`'s answer: the question, its project, the two documents, the office and the independence read. @typedef {Object} SharedOrigin @property question @property {string} project @property {any[]} documents @property office @property independence */
/** What `unnamedFounder` adds to the world it answers: the founder with no handle, signed in. @typedef {{unnamed: Member}} Unnamed */
/** `timeline`'s answer: the project, the question, the action, the events, the set and the timeline read. @typedef {Object} Timeline @property {string} project @property question @property action @property {any[]} events @property {string} set @property timeline */
/** `connectedSignIn`'s answer: whether the sign-in is connected, and the account's reference of it. @typedef {Object} ConnectedSignIn @property connected @property reference */
/** `investigating`'s answer: the question, the document, and the project's stage before and after. @typedef {Object} Investigating @property question @property document @property before @property after */
/** `mentionedTogether`'s answer: the entity, the two documents and what exploring found. @typedef {Object} MentionedTogether @property entity @property {any[]} documents @property explored */


export { WORLD_RELEASE_KEY } from "./recipes-r10.mjs";
export { WORLD_NOW, WORLD_PASSWORD, WORLD_FOUNDER_HANDLE, WORLD_UNREACHED, WORLD_ORIGIN, doorOf, bootOf, routeOf, signIn, admittedAs };

/** The binding tokens a world's `env` holds (the classes an operator binds; `admission`'s `BINDINGS`), each live. */
export const WORLD_TOKENS = Object.freeze({ ADMIN_TOKEN: "world-root-of-trust-7f3a9c2e5b1d4086",
                                           PROBE_TOKEN: "world-probe-credential-2c8e41a7d0b6",
                                           DAEMON_TOKEN: "world-daemon-credential-91f0c3e6a2d8" });
/** The producing team a world records: the one store-assembly's base binds as `INSTANCE_NAME` at its first boot (K5149), as an installer does. */
export const WORLD_GROUP = WORLD_INSTANCE_NAME;
/** What `storeWorld({ ai: true })` adds to the environment: the seal secret a team's Claude key is kept under, and the instance named a test instance
 *  (`CIVICSMITH_TEST_INSTANCE` equal to `INSTANCE_NAME`, as ai-runs reads it), the only instance a run opens on while no AI part is verified. */
export const WORLD_AI_SECRET = "world-account-seal-secret-3b9d71c4e0a5f628";

/** `storeWorld({claimed?, now?, env?, ai?, deliver?, releaseKeys?, renderer?, follow?})` (op-tables §5.2, K5054): store-assembly's world (its producing team recorded at its first boot, K5149) with the binding tokens of
 *  `WORLD_TOKENS`, plus
 *  `door(req, as)` (R17: what a page's `fetch("/api/?op=...")` receives), `signIn(handle, {admin?, capabilities?, device?})` (R16),
 *  `plane(as)` and `boot(as)` (R18: `{door, session}` for interface-shell's `boot`), `route(as)` (R18: a Playwright route handler answering the page's `/api/` from the door, for a browser test), `session(as)` (the record `{t, e, d, w}`),
 *  `admitted(token, op?)` (admission's caller for a token) and `recipes.hold|project|trail|profiles` (R19), each of real acts;
 *  `store`, `ctx`, `sql`, `tick(ms)` are the world's own. The world binds `CAPTURES` (store-assembly's) and no `PUBLISHED`: `selftest` reads that as the owner does, one bucket bound without the other, and a test that unbinds
 *  `CAPTURES` leaves neither bound (SCREENS-SETTINGS #20 J37 (1); STORE-REQUEST #6 B15 (4)); `recipes.published` binds the published store when it publishes. */
/**
 * `storeWorld`'s options: store-assembly's own (`claimed`, `now`, `instanceName`, handed on as given) and this module's.
 * @typedef {Object} StoreWorldOptions
 * @property {boolean} [claimed]
 * @property {number} [now]
 * @property {string | null} [instanceName]
 * @property {object} [env] bindings added to the world's, over its own
 * @property {boolean} [ai]
 * @property [deliver] `true` for the world's own delivery (`worldDelivery`), else store-assembly's `deliver` as given (unstated: what a delivery is handed, `OwedRender`, is outside store-assembly's interface files)
 * @property {true | readonly string[] | null} [releaseKeys] `true` for `WORLD_RELEASE_KEYS`, else store-assembly's `releaseKeys` as given
 * @property {boolean | Renderer | null} [renderer] `true` for a renderer double made here (`makeRenderer`), else the double given
 * @property {boolean} [follow]
 */
/** The world's own (store-assembly's, which states no kind of it) is handed back with this module's door, sign-ins and recipes over it.
 *  @param {StoreWorldOptions} [options] */
export async function storeWorld({ env = {}, ai = false, deliver = null, releaseKeys = null, renderer = false, follow = false, ...opts } = {}) {
  const name = WORLD_GROUP;
  const holder = {};
  /* the browser renderer a page is captured as a visitor saw it with, bound as `RENDERER` (the platform's service binding, a double; recipes-capture.mjs) */
  const browser = renderer === true ? makeRenderer() : renderer || null;
  /* the world hands the owed-work ledger its own delivery (`worldDelivery`), as control-plane hands its `deliverOwedRender` (a later module) */
  // fixtures-own: harness the world's delivery, made of earlier modules' real acts (the alarm's filing of an owed fetch)
  /** @type {AssemblyWorld & WorldSlots & RecipeSlots} store-assembly's world, with the slots this module keeps on it */
  const world = await assemblyWorld({ ...opts, ...(deliver === true ? { deliver: (a) => worldDelivery(holder.world)(a) } : deliver ? { deliver } : {}),
    ...(releaseKeys === true ? { releaseKeys: WORLD_RELEASE_KEYS } : releaseKeys ? { releaseKeys } : {}),
    env: { ...(releaseKeys === true ? { VERSION: WORLD_RUNNING_VERSION } : {}), ...WORLD_TOKENS, ...(ai ? { ACCOUNT_SEAL_SECRET: WORLD_AI_SECRET, INSTANCE_NAME: name, CIVICSMITH_TEST_INSTANCE: name } : {}), ...(browser ? { RENDERER: browser } : {}), ...env } });
  const door = doorOf(world);
  const make = () => storeWorld();
  holder.world = world;
  world.__delivery = deliver === true;
  world.__follow = follow === true;
  world.renderer = browser;
  world.__releaseKeys = releaseKeys === true;
  return Object.assign(world, {
    /** @param {WorldRequest} req @param {Presenter | null} [as] */
    door: (req, as = null) => door(req, as),
    /** @param {string} handle @param {SignInOptions} [o] */
    signIn: (handle, o) => signIn(world, handle, o),
    /** @param {unknown} token @param {string} [op] */
    admitted: (token, op) => admittedAs(world, token, op),
    /** @param {Member | null} as */
    plane: (as) => bootOf(world, as),
    /** @param {Member | null} as */
    boot: (as) => bootOf(world, as),
    /** @param {Presenter | null} as */
    route: (as) => routeOf(world, as),
    /** @param {Member | null} as */
    session: (as) => (as ? as.session : null),
    recipes: {
      /** @param {Member} as @param {string} name @param {string | Uint8Array} content @param {string} [projectId] @param {{type?: string, read?: boolean}} [opts] */
      hold: (as, name, content, projectId, opts) => hold(world, as, name, content, projectId, opts),
      /** @param {Member} as @param {string} title @param {{visibility?: string | null}} [o] */
      project: (as, title, o) => project(world, as, title, o),
      /** @param {Member} as @param {string} projectId @param {string} [label] */
      trail: (as, projectId, label) => trail(world, as, projectId, label),
      /** @param {Member} as @param {readonly string[]} ids */
      profiles: (as, ids) => profiles(world, as, ids),
      /** @param {{obligations?: number, findings?: number, conditions?: number}} [spec] */
      queue: (spec) => queue(world, spec),
      /** @param {Member} as @param {string} name @param {PageOptions} [o] */
      page: (as, name, o) => page(world, as, name, o),
      /** @param {Member} as @param {string} name @param {PdfOptions} [o] */
      pdf: (as, name, o) => pdf(world, as, name, o),
      /** @param {Member} as @param {string | null} projectId @param {QuestionOptions} [o] */
      question: (as, projectId, o) => question(world, as, projectId, o),
      /** @param {Member} as @param {string} projectId @param {number} n @param {QuestionsOptions} [o] */
      questions: (as, projectId, n, o) => questions(world, as, projectId, n, o),
      /** @param {Member} as @param {{label?: string, reason?: string}} [o] */
      contradiction: (as, o) => contradiction(world, as, o),
      /** @param {Member} as @param {{label?: string, through?: string, hidden?: boolean, reason?: string}} [o] */
      conflict: (as, o) => conflict(world, as, o),
      /** @param {Member} as @param {{project?: string | null, reason?: string, text?: string}} [o] */
      setAside: (as, o) => setAside(world, as, o),
      /** @param {Member} as @param {string} projectId @param {{title?: string, text?: string, reading?: string, falsifier?: string}} [o] */
      finding: (as, projectId, o) => finding(world, as, projectId, o),
      /** @param {Member} as */
      signer: (as) => signer(world, as),
      /** @param {Member} as @param {{id: string, publish: {query: {project: string}, body: object}}} found a finding, as `finding` answers it */
      published: (as, found) => published(world, as, found),
      /** @param {Member} as @param {{accept?: boolean, title?: string, reading?: string}} [o] */
      imported: (as, o) => imported(world, as, o, make),
      /** @param {Member} as @param {string} projectId @param {CitedOptions} [o] */
      cited: (as, projectId, o) => cited(world, as, projectId, o, make),
      /** @param {Member} as @param {RerunOptions} [o] */
      rerun: (as, o) => rerun(world, as, o, make),
      /** @param {Member} as @param {{readers?: readonly Member[]}} [o] */
      assistant: (as, o) => assistant(world, as, o),
      /** @param {Member} as @param {{op?: string, field?: string, told?: string}} [o] */
      writingHelp: (as, o) => writingHelp(world, as, o),
      /** @param {Member} as @param {{calls?: number, mode?: string, usage?: Readonly<CallUsage>}} [o] */
      grantAdmit: (as, o) => grantAdmit(world, as, o),
      /** @param {Member} as @param {string} name @param {{bytes?: number, project?: string, type?: string}} [o] */
      parted: (as, name, o) => parted(world, as, name, o),
      /** @param {Member} as @param {{address?: string, rows?: number, acquire?: boolean}} [o] */
      largeSheet: (as, o) => largeSheet(world, as, o),
      /** @param {Member} as @param {{host?: string, kind?: string, secret?: string, scope?: string, project?: string | null}} [o] */
      credential: (as, o) => credential(world, as, o),
      /** @param {Member} as @param {number} n @param {{prefix?: string}} [o] */
      projects: (as, n, o) => projects(world, as, n, o),
      /** @param {Member} as @param {{project?: string | null, days?: number, comment?: string | null}} [o] */
      draftOnly: (as, o) => draftOnly(world, as, o),
      /** @param {Member} as @param {{address?: string, html?: string | null, proceeding?: string | null, tick?: number, status?: number}} [o] */
      register: (as, o) => register(world, as, o),
      /** @param {Member} as @param {string} projectId @param {{title?: string, text?: string}} [o] */
      readings: (as, projectId, o) => readings(world, as, projectId, o),
      /** @param {Member} admin @param {Member} as @param {string} projectId @param {{title?: string, words?: string}} [o] */
      machineReading: (admin, as, projectId, o) => machineReading(world, admin, as, projectId, o),
      /** @param {Member} as @param {string} projectId @param {{title?: string, person?: string}} [o] */
      graded: (as, projectId, o) => graded(world, as, projectId, o),
      /** @param {Member} as @param {string} projectId @param {{title?: string}} [o] */
      sharedOrigin: (as, projectId, o) => sharedOrigin(world, as, projectId, o),
      /** @param {Member} as @param {string} name @param {string} address @param {string} html @param {string} [projectId] */
      holdAt: (as, name, address, html, projectId) => holdAt(world, as, name, address, html, projectId),
      /** @param {Member} as @param {{address?: string, decide?: string | null, project?: string | null}} [o] */
      newerCapture: (as, o) => newerCapture(world, as, o),
      /** @param {Member} admin @param {Member} as @param {{project?: string, choose?: boolean}} [o] */
      connection: (admin, as, o) => connection(world, admin, as, o),
      /** @param {Member} as @param {string} name @param {{project?: string, transcribe?: boolean}} [o] */
      partialPdf: (as, name, o) => partialPdf(world, as, name, o),
      /** @param {Member} as @param {{project?: string, testify?: boolean}} [o] */
      unmatchedPerson: (as, o) => unmatchedPerson(world, as, o),
      /** @param {Member} as @param {{tsa?: boolean, archive?: boolean}} [o] */
      attested: (as, o) => attested(world, as, o),
      /** @param {Member} as @param {string} projectId */
      paperFile: (as, projectId) => paperFile(world, as, projectId),
      /** @param {Member} as @param {string} projectId */
      unretirable: (as, projectId) => unretirable(world, as, projectId),
      /** @param {Member} as @param {string} projectId */
      timeline: (as, projectId) => timeline(world, as, projectId),
      /** @param {Member} as @param {string} [title] */
      titlelessProject: (as, title) => titlelessProject(world, as, title),
      /** @param {Member} as @param {string} projectId @param {{depth?: number}} [o] */
      deepChain: (as, projectId, o) => deepChain(world, as, projectId, o),
      /** @param {Member} as @param {{code?: string}} [o] */
      connectedSignIn: (as, o) => connectedSignIn(world, as, o),
      /** @param {Member} as @param {string} projectId */
      investigating: (as, projectId) => investigating(world, as, projectId),
      /** @param {Member} admin @param {Member} as @param {string} projectId */
      mentionedTogether: (admin, as, projectId) => mentionedTogether(world, admin, as, projectId),
      /** @param {Member} as @param {OwedOptions} [o] */
      owed: (as, o) => owed(world, as, o),
      /** @param {Member} as @param {OwedOptions} [o] */
      lapsed: (as, o) => lapsed(world, as, o),
      /** @param {Member} as @param {OwedOptions} [o] */
      delivered: (as, o) => delivered(world, as, o),
      /** @param {Member} as @param {{version?: string, date?: string, security?: boolean, manifest?: string, notes?: {members: string, administrators: string, must_do: string}, key?: string}} [o] */
      releaseNotice: (as, o) => releaseNotice(world, as, o),
      /** @param {Member} as @param {RenderOptions} [o] */
      rendered: (as, o) => rendered(world, as, o),
      /** @param {Member} as @param {RenderOptions} [o] */
      renderPending: (as, o) => renderPending(world, as, o),
      /** @param {Member} as @param {{address?: string, images?: number, ceiling?: number, project?: string | null}} [o] */
      unfinished: (as, o) => unfinished(world, as, o),
      /** @param {Member} as @param {{address?: string, mib?: number, project?: string | null}} [o] */
      partedAddress: (as, o) => partedAddress(world, as, o),
      /** @param {Member} as @param {string} name @param {string | Uint8Array} content @param {{project?: string, type?: string}} [o] */
      followed: (as, name, content, o) => followed(world, as, name, content, o),
    },
  });
}

/** R19: an older installation (no producing team recorded: `groupidentity` answers `group: null`): `storeWorld` with a first boot that bound no `INSTANCE_NAME`. */
/** @param {StoreWorldOptions} [opts] */
export const olderInstallation = (opts = {}) => olderOf(storeWorld, opts);

/** R19: a founder with no handle: an unclaimed world claimed with a password and no handle; `unnamed` is the founder signed in. */
/** @param {StoreWorldOptions} [opts] */
export const unnamedFounderWorld = (opts = {}) => unnamedFounder(storeWorld, opts);
