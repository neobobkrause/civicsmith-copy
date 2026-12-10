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

/** @import { Member, Presenter, WorldRequest, SignInOptions } from './door.mjs' */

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
 * @property [deliver] `true` for the world's own delivery (`worldDelivery`), else store-assembly's `deliver` as given (unstated there)
 * @property [releaseKeys] `true` for `WORLD_RELEASE_KEYS`, else store-assembly's `releaseKeys` as given (unstated there)
 * @property [renderer] `true` for a renderer double made here (`makeRenderer`), else the double given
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
    /** @param {string | null | undefined} token @param {string} [op] */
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
      /** @param {Member} as @param [name] @param [o] (each but the members as `page` takes it, unstated there) */
      page: (as, name, o) => page(world, as, name, o),
      /** @param {Member} as @param [name] @param [o] (each but the members as `pdf` takes it, unstated there) */
      pdf: (as, name, o) => pdf(world, as, name, o),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `question` takes it, unstated there) */
      question: (as, projectId, o) => question(world, as, projectId, o),
      /** @param {Member} as @param [projectId] @param [n] @param [o] (each but the members as `questions` takes it, unstated there) */
      questions: (as, projectId, n, o) => questions(world, as, projectId, n, o),
      /** @param {Member} as @param [o] (each but the members as `contradiction` takes it, unstated there) */
      contradiction: (as, o) => contradiction(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `conflict` takes it, unstated there) */
      conflict: (as, o) => conflict(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `setAside` takes it, unstated there) */
      setAside: (as, o) => setAside(world, as, o),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `finding` takes it, unstated there) */
      finding: (as, projectId, o) => finding(world, as, projectId, o),
      /** @param {Member} as */
      signer: (as) => signer(world, as),
      /** @param {Member} as @param [found] (each but the members as `published` takes it, unstated there) */
      published: (as, found) => published(world, as, found),
      /** @param {Member} as @param [o] (each but the members as `imported` takes it, unstated there) */
      imported: (as, o) => imported(world, as, o, make),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `cited` takes it, unstated there) */
      cited: (as, projectId, o) => cited(world, as, projectId, o, make),
      /** @param {Member} as @param [o] (each but the members as `rerun` takes it, unstated there) */
      rerun: (as, o) => rerun(world, as, o, make),
      /** @param {Member} as @param [o] (each but the members as `assistant` takes it, unstated there) */
      assistant: (as, o) => assistant(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `writingHelp` takes it, unstated there) */
      writingHelp: (as, o) => writingHelp(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `grantAdmit` takes it, unstated there) */
      grantAdmit: (as, o) => grantAdmit(world, as, o),
      /** @param {Member} as @param [name] @param [o] (each but the members as `parted` takes it, unstated there) */
      parted: (as, name, o) => parted(world, as, name, o),
      /** @param {Member} as @param [o] (each but the members as `largeSheet` takes it, unstated there) */
      largeSheet: (as, o) => largeSheet(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `credential` takes it, unstated there) */
      credential: (as, o) => credential(world, as, o),
      /** @param {Member} as @param [n] @param [o] (each but the members as `projects` takes it, unstated there) */
      projects: (as, n, o) => projects(world, as, n, o),
      /** @param {Member} as @param [o] (each but the members as `draftOnly` takes it, unstated there) */
      draftOnly: (as, o) => draftOnly(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `register` takes it, unstated there) */
      register: (as, o) => register(world, as, o),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `readings` takes it, unstated there) */
      readings: (as, projectId, o) => readings(world, as, projectId, o),
      /** @param {Member} admin @param {Member} as @param [projectId] @param [o] (each but the members as `machineReading` takes it, unstated there) */
      machineReading: (admin, as, projectId, o) => machineReading(world, admin, as, projectId, o),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `graded` takes it, unstated there) */
      graded: (as, projectId, o) => graded(world, as, projectId, o),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `sharedOrigin` takes it, unstated there) */
      sharedOrigin: (as, projectId, o) => sharedOrigin(world, as, projectId, o),
      /** @param {Member} as @param [name] @param [address] @param [html] @param [projectId] (each but the members as `holdAt` takes it, unstated there) */
      holdAt: (as, name, address, html, projectId) => holdAt(world, as, name, address, html, projectId),
      /** @param {Member} as @param [o] (each but the members as `newerCapture` takes it, unstated there) */
      newerCapture: (as, o) => newerCapture(world, as, o),
      /** @param {Member} admin @param {Member} as @param [o] (each but the members as `connection` takes it, unstated there) */
      connection: (admin, as, o) => connection(world, admin, as, o),
      /** @param {Member} as @param [name] @param [o] (each but the members as `partialPdf` takes it, unstated there) */
      partialPdf: (as, name, o) => partialPdf(world, as, name, o),
      /** @param {Member} as @param [o] (each but the members as `unmatchedPerson` takes it, unstated there) */
      unmatchedPerson: (as, o) => unmatchedPerson(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `attested` takes it, unstated there) */
      attested: (as, o) => attested(world, as, o),
      /** @param {Member} as @param [projectId] (each but the members as `paperFile` takes it, unstated there) */
      paperFile: (as, projectId) => paperFile(world, as, projectId),
      /** @param {Member} as @param [projectId] (each but the members as `unretirable` takes it, unstated there) */
      unretirable: (as, projectId) => unretirable(world, as, projectId),
      /** @param {Member} as @param [projectId] (each but the members as `timeline` takes it, unstated there) */
      timeline: (as, projectId) => timeline(world, as, projectId),
      /** @param {Member} as @param [title] (each but the members as `titlelessProject` takes it, unstated there) */
      titlelessProject: (as, title) => titlelessProject(world, as, title),
      /** @param {Member} as @param [projectId] @param [o] (each but the members as `deepChain` takes it, unstated there) */
      deepChain: (as, projectId, o) => deepChain(world, as, projectId, o),
      /** @param {Member} as @param [o] (each but the members as `connectedSignIn` takes it, unstated there) */
      connectedSignIn: (as, o) => connectedSignIn(world, as, o),
      /** @param {Member} as @param [projectId] (each but the members as `investigating` takes it, unstated there) */
      investigating: (as, projectId) => investigating(world, as, projectId),
      /** @param {Member} admin @param {Member} as @param [projectId] (each but the members as `mentionedTogether` takes it, unstated there) */
      mentionedTogether: (admin, as, projectId) => mentionedTogether(world, admin, as, projectId),
      /** @param {Member} as @param [o] (each but the members as `owed` takes it, unstated there) */
      owed: (as, o) => owed(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `lapsed` takes it, unstated there) */
      lapsed: (as, o) => lapsed(world, as, o),
      /** @param as @param [o] (each as `delivered` takes it, unstated there: a test hands it the member an earlier recipe answered) */
      delivered: (as, o) => delivered(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `releaseNotice` takes it, unstated there) */
      releaseNotice: (as, o) => releaseNotice(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `rendered` takes it, unstated there) */
      rendered: (as, o) => rendered(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `renderPending` takes it, unstated there) */
      renderPending: (as, o) => renderPending(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `unfinished` takes it, unstated there) */
      unfinished: (as, o) => unfinished(world, as, o),
      /** @param {Member} as @param [o] (each but the members as `partedAddress` takes it, unstated there) */
      partedAddress: (as, o) => partedAddress(world, as, o),
      /** @param {Member} as @param [name] @param [content] @param [o] (each but the members as `followed` takes it, unstated there) */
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
