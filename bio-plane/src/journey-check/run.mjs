/* journey-check R1: the two arms. `runLocal` walks journey 28 from the installer through the hand-over into the copy and
   on, then journey 3, then sweeps the registry's screens; `runLive` signs in to a named test instance as its
   administrator and as a member, each verified by `whoami`, and sweeps every working screen beside the design mock.
   Each answers the walk (its steps, its failures, its report); R3's guard runs before anything is written. */
import { join, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { planeScheduleProblem } from "./account.mjs";
import { Walk, StepFailed, FAIL, settle } from "./walker.mjs";
import { drawnState } from "./screens.mjs";
import { requireTestInstance, WalkRefused } from "./guard.mjs";
import { absenceOf, walkInstaller, walkFounder, inviteMember, walkMember, walkWelcome, sweep, credentials, open, act, requireDrawn, drawnActs,
  signInBy, sweepAsFounder, walkSite, walkDashboards, walkSignGone } from "./journeys.mjs";
import { walkAdministrator, walkMemberJourney, walkUnassisted, journey29Live, notReady, STEP_NAMES } from "./investigation.mjs";
import { sweepScreens, addressOf, registryScreens } from "./screens.mjs";
import { dec340Limits, publicPages } from "./checks.mjs";
import { escapedOnPage, pseudoRoute } from "./pseudo.mjs";
import { walkPublished, PUBLISHED_ENV } from "./published.mjs";
import { walkStates } from "./states.mjs";
import { PLAN_TITLE, QUESTION, OWN_PROJECT, OWN_QUESTION, OWN_READING, UPLOAD_NAME, UPLOAD_TEXT } from "./investigation.mjs";
import { GROUP_NAME, SLUG } from "./journeys.mjs";
import { NOTICE_PASSAGE, HEAT_PASSAGE } from "./city.mjs";
import { designMock, pageLimits, pair, WIDTHS, viewportOf, journeyPairs, JOURNEY_29, stepName } from "./design.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { Made } from "./investigation.mjs" */
/** @import { DesignMock } from "./design.mjs" */

export const OUT = join(dirname(fileURLToPath(import.meta.url)), "out");

/* R5: a Chromium that reaches every address directly, through no proxy the environment names. The headless shell
   ignores `--no-proxy-server` alone and follows an environment proxy; `--proxy-server=direct://`, last, holds in both. */
export const DIRECT_ARGS = Object.freeze(["--no-proxy-server", "--proxy-server=direct://"]);

/* R1: the Chromium the walk launches. `CHROMIUM` names one; else the build `playwright-core` pins; where that build is not on
   disk (a container whose browsers are another version), the Chromium the environment installs at `FALLBACK_CHROMIUM`, when
   it exists; else none, and the launch fails as the pinned build's absence says. */
export const FALLBACK_CHROMIUM = "/opt/pw-browsers/chromium";
/**
 * @typedef {Object} ChromiumChoice
 * @property {Record<string, string | undefined>} [env] where `CHROMIUM` is read; the process's by default
 * @property {string} [pinned] the path of the build `playwright-core` pins
 * @property {typeof existsSync} [exists] whether a path is on disk
 * @property {string} [fallback] the environment's Chromium
 */
/**
 * @param {ChromiumChoice} [choice]
 * @returns {string | undefined} the Chromium to launch; none is the pinned build
 */
export function chromiumPath({ env = process.env, pinned, exists = existsSync, fallback = FALLBACK_CHROMIUM } = {}) {
  if (env.CHROMIUM) return env.CHROMIUM;
  if (pinned && exists(pinned)) return undefined;
  return exists(fallback) ? fallback : undefined;
}

/**
 * @param {{ direct?: boolean, args?: string[] }} [launching] `direct`: through no proxy (R5); `args` Chromium's own
 */
export async function browser({ direct = false, args = [] } = {}) {
  let chromium;
  try { ({ chromium } = await import("playwright-core")); }
  catch (e) { throw new Error(`playwright-core cannot be loaded (run \`npm ci\` in ${dirname(fileURLToPath(import.meta.url))}): ${e instanceof Error ? e.message : undefined}`); }
  const executablePath = chromiumPath({ pinned: chromium.executablePath() });
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), args: [...args, ...(direct ? DIRECT_ARGS : [])] });
}

/* R5: a fetch that reaches the instance directly. Node's own fetch follows the environment's proxy (NODE_USE_ENV_PROXY);
   a request on an agent of its own does not. */
/**
 * @param {Request} req
 * @returns {Promise<Response>}
 */
export async function directFetch(req) {
  const u = new URL(req.url);
  const lib = u.protocol === "https:" ? https : http;
  const body = ["GET", "HEAD"].includes(req.method) ? null : Buffer.from(await req.arrayBuffer());
  return new Promise((done, failed) => {
    const q = lib.request(u, { method: req.method, headers: Object.fromEntries(req.headers), agent: new lib.Agent() }, (res) => {
      /** @type {Buffer[]} */
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => done(new Response(res.statusCode === 204 ? null : Buffer.concat(chunks),
        { status: res.statusCode, headers: Object.entries(res.headers).flatMap(/** @returns {[string, string][]} */ ([k, v]) => (Array.isArray(v) ? v.map((x) => [k, x]) : [[k, String(v)]])) })));
      res.on("error", failed);
    });
    q.on("error", failed);
    q.end(body);
  });
}

/* What an arm's error says in its walk: a refusal, or a step that stopped (a StepFailed has said so already). */
/**
 * @param {Walk} walk
 * @param {unknown} e
 */
function failed(walk, e) {
  if (e instanceof WalkRefused) walk.fail(FAIL.REFUSAL, e.message);
  else if (!(e instanceof StepFailed)) walk.fail(FAIL.STEP, e instanceof Error ? e.stack || e.message : undefined);
}

/* A browser context (one person's device) whose pages the walk watches. `route(context)` sends its requests where the
   arm says; the clock is installed so the lock can be reached without waiting (interface-shell R33). */
/**
 * @param {Walk} walk
 * @param b the browser
 * @param route sends a context's requests where the arm says
 * @param {{ width: number, height: number }} [viewport]
 */
async function device(walk, b, route, viewport = { width: 1280, height: 900 }) {
  const context = await b.newContext({ viewport });
  await route(context);
  const page = walk.watch(await context.newPage());
  await page.clock.install();
  return { context, page };
}

/* The local arm (R1 (a), R9–R11), with no account. `world` starts the world, `launch` the browser; `model: false` binds
   the runner with no fake model (R11's control), `segments: false` agent-worker with no `SEGMENTS` binding (R15's
   control); `assistant` is R20's one switch: false (the default, K3717) reports every step that needs the assistant as not walked, with its not-ready state asserted; true walks R9 and R10 whole. `parts` names which walks follow journey 28 and R9 (all by default: `journey 3`, `R10`, `R16`, `sweep`, `R13`). Journey 28 (its founder claiming by her own handle, R9 step 1), journey
   3, then the journey to a first conclusion as administrator (R9) and as the member journey 28 joined (R10), then the
   sweep. Whatever stops the walk (a step, the guard's refusal, a world or a browser that cannot start), the browser and
   the world, with their servers and Miniflare instances, are closed before it answers. */
export const PARTS = Object.freeze(["journey 3", "R10", "R16", "sweep", "R13", "R27"]);
/** @import { localWorld as LocalWorldStart } from "./local.mjs" */
/**
 * @typedef {Object} WalkResult what an arm answers
 * @property {Walk} walk the walk, its steps, failures and notes
 * @property {string} report the report's text, redacted
 * @property {boolean} ok whether nothing failed
 */
/**
 * @typedef {Object} LocalOptions
 * @property {string | undefined} [out] where the walk writes; none is `out/local`
 * @property {typeof LocalWorldStart} [world] starts the world; none is local.mjs's
 * @property {typeof browser} [launch] launches the browser
 * @property {boolean} [model] false binds the runner with no fake model (R11's control)
 * @property {boolean} [segments] false leaves agent-worker without `SEGMENTS` (R15's control)
 * @property {readonly string[]} [parts] the walks that follow journey 28 and R9; all of PARTS by default
 * @property {boolean} [assistant] R20's switch: true walks R9 and R10 whole
 */
/**
 * @param {LocalOptions} [options]
 * @returns {Promise<WalkResult>}
 */
export async function runLocal({ out = join(OUT, "local"), world: makeWorld, launch = browser, model = true, segments = true, parts = PARTS, assistant = false } = {}) {
  const { localWorld, INSTALLER_ORIGIN, SITE_ORIGIN } = await import("./local.mjs");
  const walk = new Walk({ out, arm: "local", ownHosts: [new URL(INSTALLER_ORIGIN).host, "dash.cloudflare.com", new URL(SITE_ORIGIN).host] });
  const who = credentials();
  for (const p of [who.founder.password, who.member.password, who.newcomer.password]) walk.keepSecret(p);
  let world = null, b = null;
  /* the design mock, made once for the arm: R22's dashboards and R13's journey 29 are paired with its drawings */
  /* none until `mockOf` opens it, which the checker does not follow into the closure: the wider kind is written on the null */
  let mock = /** @type {DesignMock | null} */ (null);
  const mockOf = async () => (mock ||= await designMock(b, { dir: join(out, "design") }));
  try {
    const started = await (makeWorld || localWorld)({ model, segments });
    world = started;
    /* R15: whether the world gave agent-worker its `SEGMENTS`, as the world says it (null: a world that does not say) */
    const bound = started.agentBindings ? started.agentBindings().includes("SEGMENTS") : null;
    b = await launch();
    const route = (ctx) => started.route(ctx, (u) => walk.foreign(u));
    walk.journey = "journey 28";
    const founder = await device(walk, b, route);
    await walkSite(walk, founder.page, SITE_ORIGIN, INSTALLER_ORIGIN);
    const installed = await walkInstaller(walk, founder.page, INSTALLER_ORIGIN);
    /* the copy's address, as text: `new URL` reads an address the installer did not answer as "null", and refuses it here */
    const copy = String(installed.copy);
    walk.copyHost = new URL(copy).host;
    /* G1 (fix round 6): the plane's script holds the watchdog cron its signed statement states, after the install; a world with no account says nothing */
    const noCron = started.account ? planeScheduleProblem(started.account, SLUG) : null;
    if (noCron) walk.fail(FAIL.STEP, `install: ${noCron}`);
    /* R3: before the hand-over writes anything, the copy must be a test instance. */
    await requireTestInstance(copy, (req) => started.fetchCopy(req));
    /* R7 (K3380): every screen swept as the founder while she has no handle, DEC-230's words excepted; where the claim
       took her handle there is no such founder here, which the report notes */
    const handleless = parts.includes("sweep") ? async (p) => {
      await sweepAsFounder(walk, p, copy, { handle: null });
      walk.journey = "journey 28";
    } : null;
    const { invite, byHandle } = await walkFounder(walk, founder.page, { base: copy, founder: who.founder, whileHandleless: handleless });
    if (byHandle && parts.includes("sweep")) walk.notes.push("R7 with no handle: not walkable here (the claim took a handle)");
    const mai = await device(walk, b, route);
    const phone = await device(walk, b, route, { width: 390, height: 844 });
    await walkMember(walk, mai.page, { base: copy, invite, member: who.member, phone: phone.page });
    if (parts.includes("journey 3")) {
      const teo = await device(walk, b, route);
      walk.journey = "journey 3";
      const second = await inviteMember(walk, founder.page, copy, { id: "teo", cover: "Teo, from flat 9" });
      await walkWelcome(walk, teo.page, { base: copy, link: second, member: who.newcomer });
    }
    /* each journey that stops has said why; the next is still walked, and the sweep after them */
    /**
     * @param {unknown} e
     * @returns {null}
     */
    const going = (e) => { if (!(e instanceof StepFailed)) throw e; return null; };
    /** @type {Made} */
    const made = {};
    await walkAdministrator(walk, founder.page, { base: copy, founder: who.founder, made, segments: bound, assistant }).catch(going);
    if (parts.includes("R10")) {
      walk.journey = "R10 as member";
      if (!assistant) await (async () => {
        await signInBy(walk, mai.page, copy, who.member, "she signs in on her own computer");
        await notReady(walk, mai.page, copy, { label: "assistant not ready: her connect screen", path: "/app/connect", screen: "connect", assistantSignin: true,
          names: [STEP_NAMES.memberConnect, STEP_NAMES.memberRun, STEP_NAMES.memberProjectai, STEP_NAMES.memberPlan, STEP_NAMES.memberAsk] });
      })().catch(going);
      else if (!made.project) walk.fail(FAIL.STEP, "the member's journey needs the administrator's project, and R9 stopped before it was made");
      else await (async () => {
        await signInBy(walk, mai.page, copy, who.member, "she signs in on her own computer");
        await walkMemberJourney(walk, mai.page, { base: copy, member: who.member, inviter: founder.page, project: made.project, segments: bound });
      })().catch(going);
    }
    /* R16: journey 29's search path, with no assistant, to a conclusion on her own reading */
    if (parts.includes("R16")) await walkUnassisted(walk, founder.page, { base: copy, founder: who.founder }).catch(going);
    /* R22, R25: the dashboards from Home's doors, and the old signing page gone */
    if (parts.includes("sweep")) {
      walk.journey = "R22 the dashboards";
      await walkDashboards(walk, founder.page, copy, { mock: await mockOf(), b, out }).catch(going);
      walk.journey = "R25 the old pages";
      await walkSignGone(walk, founder.page, copy).catch(going);
    }
    /* the sweep with her handle held (a founder who could not choose one was swept handleless above) */
    if (parts.includes("sweep") && who.founder.handle) await sweepAsFounder(walk, founder.page, copy, { handle: who.founder.handle });
    /* R27: every screen at both widths drawn with the pseudo rows, any sentence that escaped the list reported */
    if (parts.includes("R27")) {
      walk.journey = "R27 the pseudo-locale walk";
      const ps = await device(walk, b, async (ctx) => { await route(ctx); await pseudoRoute(ctx, { host: walk.copyHost, fetchCopy: (req) => started.fetchCopy(req) }); });
      /* jurisdiction profiles' display names are data, not sentences (B3) */
      const profiles = await Promise.all((await readdir(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "jurisdictions", "profiles")))
        .filter((f) => f.endsWith(".mjs")).map(async (f) => (await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "jurisdictions", "profiles", f)).href)).default?.name));
      const entered = [...profiles.filter(Boolean), PLAN_TITLE, QUESTION, OWN_PROJECT, OWN_QUESTION, OWN_READING, UPLOAD_NAME, UPLOAD_TEXT.trim(), GROUP_NAME, SLUG, NOTICE_PASSAGE, HEAT_PASSAGE,
        "Roof repairs at 14 Lakeshore Row", "Mai, from flat 4", "Teo, from flat 9", "Interpreting, Spanish and English",
        "Water has come through the ceiling of flat 4 since Monday; reported twice.", "Flat 4, second floor", "Housing notice 2026-118: repair order, 14 Lakeshore Row",
        "Housing notice 2026-131: heating order, 14 Lakeshore Row", "When did the tenants first report the leak to the landlord?", "The city withdrawing or amending notice",
        "The city's notice orders", "City repair order", "Flat 4, 14 Lakeshore Row", "My note of when the water came through the ceiling.",
        "The copy is the notice the city published at that address", "Recorded by the release walk.", "This is what the tenants need answered.", "Tenants of 14 Lakeshore Row report water coming in."];
      await signInBy(walk, ps.page, copy, who.founder, "R27 · she signs in on a device that draws the pseudo rows").catch(going);
      for (const s of sweepScreens()) {
        /** @type {Set<unknown>} */
        const said = new Set();
        await walk.step(ps.page, `pseudo screen ${s.id}`, async (p) => {
          for (const width of WIDTHS) {
            await p.setViewportSize(viewportOf(width));
            await p.goto(new URL(addressOf(s.id), copy).href); await settle(p);
            for (const e of await escapedOnPage(p, { entered })) if (!said.has(e.text) && said.add(e.text)) walk.fail(FAIL.PSEUDO, localize("journey-check.run.id_at_width_px_element", "{id} at {width}px: {element}: \"{text}\" escaped the word list", { id: String(s.id), width: String(width), element: String(e.element), text: String(e.text) }));
          }
        }, { expect: absenceOf(s.id) }).catch(going);
      }
    }
    /* R13: design journey 29, step by step, each LIVE step beside the mock's drawing of it */
    if (parts.includes("R13")) {
      walk.journey = "R13 design journey 29";
      const design = await mockOf();
      for (const f of await walkStates(walk, b, design, { out, page: founder.page, base: copy })) walk.pairs.push(f);
      walk.journey = "R13 design journey 29";
      for (const f of await journeyPairs(walk, b, design, { out, notWalked: !assistant, liveOf: (st) => journey29Live(walk, st) })) walk.pairs.push(relative(out, f));
    }
  } catch (e) {
    failed(walk, e);
  } finally {
    if (world) for (const u of world.unansweredAll()) walk.fail(FAIL.ADDRESS, `unanswered: ${u}`);
    if (mock) await mock.close().catch(() => {});
    if (b) await b.close().catch(() => {});
    if (world) await world.close().catch((/** @type {unknown} */ e) => walk.fail(FAIL.STEP, localize("journey-check.run.the_world_did_not_close", "the world did not close: {message}", { message: String(e instanceof Error ? e.message : String(e)) })));
  }
  return { walk, report: walk.report(), ok: walk.failures.length === 0 };
}

/* R12: the sign-in's code, typed by the person signing in at the terminal the walk runs in, as she reads it on
   Anthropic's page at `address`; what she types is not echoed, and the walk keeps it secret. With no terminal, or nothing
   typed, there is no code, and step 4 fails by name. */
/**
 * @param {string} role the role signing in, as the prompt names her
 * @param {string} address the sign-in's address
 * @returns {Promise<string | null>} the code typed, none with no terminal or nothing typed
 */
export async function askCode(role, address) {
  if (!process.stdin.isTTY) return null;
  const { createInterface } = await import("node:readline");
  const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: true });
  process.stderr.write(localize("journey-check.run.as_the_role_open_replace", "\nAs the {role}: open {replace} (the link the connect screen shows), sign in to Claude, approve, then type the code Anthropic's page shows (it is not echoed) and press Enter:\n", { role: String(role), replace: String(address.replace(/\?.*$/, "")) }));
  rl._writeToOutput = () => {};
  const code = await new Promise((done) => rl.question("", done));
  rl.close();
  process.stderr.write("\n");
  return code.trim() || null;
}

/* R12: the administrator's journey (R9) and the member's (R10), each signed in by her own credentials on her own device,
   connecting her own subscription through the real sign-in. A journey that stops has said why. */
/**
 * @typedef {Object} LiveSignIn one role's credentials, as the environment holds them (each present: `runLive` refuses a walk
 *   without them before it signs in)
 * @property {string} handle
 * @property {string} password
 */
/**
 * @param {Walk} walk
 * @param b the browser
 * @param {string} base the instance's address
 * @param {{ founder: LiveSignIn, member: LiveSignIn, codeOf: typeof askCode, assistant?: boolean }} roles
 * @returns {Promise<void>}
 */
async function investigateLive(walk, b, base, { founder, member, codeOf, assistant = false }) {
  const devices = [];
  const device = async () => {
    const ctx = await b.newContext({ viewport: viewportOf(1280) });
    devices.push(ctx);
    await ctx.route("**/*", (r) => { const u = new URL(r.request().url());
      return u.host === walk.copyHost || u.protocol === "https:" && /(^|\.)(claude\.ai|claude\.com|anthropic\.com)$/.test(u.hostname) ? r.continue()
        : (walk.foreign(r.request().url()), r.abort("blockedbyclient")); });
    return walk.watch(await ctx.newPage());
  };
  /**
   * @param {unknown} e
   * @returns {null}
   */
  const going = (e) => { if (!(e instanceof StepFailed)) throw e; return null; };
  try {
    const admin = await device();
    walk.journey = "R9 as administrator";
    /** @type {Made} */
    const made = {};
    await (async () => {
      await signInBy(walk, admin, base, founder, "1 · sign in by her handle");
      return walkAdministrator(walk, admin, { base, founder, made, assistant, codeOf: (address) => codeOf("administrator", address) });
    })().catch(going);
    walk.journey = "R10 as member";
    if (!assistant) {
      const mine = await device();
      await (async () => {
        await signInBy(walk, mine, base, member, "she signs in by her handle");
        await notReady(walk, mine, base, { label: "assistant not ready: her connect screen", path: "/app/connect", screen: "connect", assistantSignin: true,
          names: [STEP_NAMES.memberConnect, STEP_NAMES.memberRun, STEP_NAMES.memberProjectai, STEP_NAMES.memberPlan, STEP_NAMES.memberAsk] });
      })().catch(going);
      return;
    }
    if (!made.project) { walk.fail(FAIL.STEP, "the member's journey needs the administrator's project, and R9 stopped before it was made"); return; }
    const mine = await device();
    await (async () => {
      await signInBy(walk, mine, base, member, "she signs in by her handle");
      await walkMemberJourney(walk, mine, { base, member, inviter: admin, project: made.project, codeOf: (address) => codeOf("member", address) });
    })().catch(going);
  } finally { for (const c of devices) await c.close().catch(() => {}); }
}

/* R28 (interface-shell R102): the nine named public pages, opened with no session at 1280 and 390 px, each drawn page's title the
   word of its screen and no weight mark in it; a page that needs a subject the instance does not name here draws its
   "Nothing is here" at its bare address and is noted, never passed. */
/**
 * @param {Walk} walk
 * @param b the browser
 * @param {string} base the instance's address
 * @returns {Promise<void>}
 */
export async function publicPass(walk, b, base, { pages = publicPages(), registry = registryScreens() } = {}) {
  walk.journey = "R28 the public pages";
  const ctx = await b.newContext({ viewport: viewportOf(1280) });
  try {
    await ctx.route("**/*", (r) => (new URL(r.request().url()).host === walk.copyHost ? r.continue() : (walk.foreign(r.request().url()), r.abort("blockedbyclient"))));
    const page = walk.watch(await ctx.newPage());
    for (const id of pages) {
      await walk.step(page, `public page ${id}`, async (p) => {
        for (const width of WIDTHS) {
          await p.setViewportSize(viewportOf(width));
          await p.goto(new URL(addressOf(id), base).href); await settle(p);
          const st = await drawnState(p, id);
          if (!st.drawn) { if (width === WIDTHS[0]) walk.notes.push(localize("journey-check.run.id_not_drawn_signed_out", "{id}: not drawn signed out at its bare address, so its title and weight marks were not checked ({why})", { id: String(id), why: String(st.why) })); continue; }
          for (const l of await dec340Limits(p, id, { isPublic: true, phone: width <= 390 })) walk.fail(FAIL.DEC340, localize("journey-check.run.id_at_width_px_kind", "{id} at {width}px: {kind}: {detail}", { id: String(id), width: String(width), kind: String(l.kind), detail: String(l.detail) }));
        }
      }, { expect: [/^(?:NOT_FOUND|NO_SUCH_[A-Z_]+|[A-Z_]+_NOT_FOUND|NOT_VISIBLE|NOT_A_PARTICIPANT)$/, 401, 403, 404] }).catch((/** @type {unknown} */ e) => { if (!(e instanceof StepFailed)) throw e; });
    }
  } finally { await ctx.close().catch(() => {}); }
}

/* The live arm (R1 (b), R5, R6, R12): `base` a named test instance; the credentials are read from the environment and never
   printed: JOURNEY_ADMIN_HANDLE, JOURNEY_ADMIN_PASSWORD, JOURNEY_MEMBER_HANDLE, JOURNEY_MEMBER_PASSWORD. It reaches the
   instance directly (R5). Each role signs in, `whoami` must answer it as that role, and it walks every working screen;
   on each, at 1280 and 390 px, the page's limits are measured and the page is paired with the design mock's drawing
   (R6). The administrator must be drawn every act the member is, and somewhere an act the member is not. `screens`
   narrows the sweep; `commit` names the commit of the checkout whose mock is drawn (read from the checkout when not given). */
/**
 * @typedef {Object} LiveOptions
 * @property {string | undefined} [base] the test instance's address; none is refused
 * @property {Record<string, string | undefined>} [env] where the credentials are read; the process's by default
 * @property {string | undefined} [out] where the walk writes; none is `out/live`
 * @property {(req: Request) => Promise<Response>} [fetchOf] reaches the instance; directly by default (R5)
 * @property {typeof browser} [launch] launches the browser
 * @property {{ id: string, frame: string, name: string }[] | null} [screens] the screens swept; every working screen by default
 * @property {string | undefined} [commit] the commit of the checkout whose mock is drawn; read from the checkout by default
 * @property {boolean} [investigate] false walks neither R9 nor R10
 * @property {typeof askCode} [codeOf] the sign-in's code, as the person types it
 * @property {boolean} [assistant] R20's switch: true walks R9 and R10 whole
 */
/**
 * @param {LiveOptions} [options]
 * @returns {Promise<WalkResult>}
 */
export async function runLive({ base, env = process.env, out = join(OUT, "live"), fetchOf = directFetch, launch = browser,
  screens = null, commit = undefined, investigate = true, codeOf = askCode, assistant = false } = {}) {
  const walk = new Walk({ out, arm: "live" });
  const need = ["JOURNEY_ADMIN_HANDLE", "JOURNEY_ADMIN_PASSWORD", "JOURNEY_MEMBER_HANDLE", "JOURNEY_MEMBER_PASSWORD"];
  for (const k of need) if (env[k]) walk.keepSecret(env[k]);
  const missing = need.filter((k) => !env[k]);
  try {
    if (!base) throw new WalkRefused("NO_INSTANCE", "the live arm needs the test instance's address (--live <address>)");
    if (missing.length) throw new WalkRefused("NO_CREDENTIALS", `the environment does not hold ${missing.join(", ")}`);
    await requireTestInstance(base, fetchOf);
    walk.copyHost = new URL(base).host;
    /* the instance's own short name, never to be read on a screen */
    const slugs = walk.copyHost.split(".").slice(0, 1).filter((x) => !/^\d+$/.test(x) && x !== "localhost");
    const b = await launch({ direct: true });
    /** @type {DesignMock | null} */
    let mock = null;
    try {
      mock = await designMock(b, { dir: join(out, "design"), ...(commit ? { commit } : {}) });
      /* the mock as opened, for the sweep's pairs below */
      const opened = mock;
      const working = screens || sweepScreens().filter((s) => s.frame === "working" || s.frame === "dock");
      const acts = { administrator: new Map(), member: new Map() };
      /**
       * @param {"administrator" | "member"} role
       * @param {string} handle
       * @param {string} password
       * @param {boolean} administer whether `whoami` must answer the role as administering
       * @returns {Promise<void>}
       */
      const sweepAs = async (role, handle, password, administer) => {
        walk.journey = `as ${role}`;
        walk.whoami = null;
        const ctx = await b.newContext({ viewport: viewportOf(1280) });
        try {
          await ctx.route("**/*", (r) => (new URL(r.request().url()).host === walk.copyHost ? r.continue()
            : (walk.foreign(r.request().url()), r.abort("blockedbyclient"))));
          const page = walk.watch(await ctx.newPage());
          await walk.step(page, `${role}: open / and sign in`, async (p) => {
            await open(walk, p, base, "/", "front");
            await act(p, "login", { fields: { "fs-handle": handle, "fs-pw": password } });
            await p.waitForFunction(() => location.pathname === "/app" || location.pathname === "/", null, { timeout: 15000 });
            await requireDrawn(walk, p, "home");
          });
          /* R5: the plane says who signed in; a credential that is not the role it is given for stops that role */
          const who = walk.whoami;
          if (!who) { walk.fail(FAIL.ROLE, localize("journey-check.run.as_role_whoami_answered_no", "as {role}: whoami answered no member session after sign-in", { role: String(role) })); return; }
          if (!!who.administer !== administer) {
            walk.fail(FAIL.ROLE, localize("journey-check.run.the_role_s_credential_signs", "the {role}'s credential signs in a session whoami answers with administer: {v1}", { role: String(role), v1: String(!!who.administer) }));
            return;
          }
          if (administer) {
            walk.journey = `as ${role}`;
            await walkDashboards(walk, page, base).catch((/** @type {unknown} */ e) => { if (!(e instanceof StepFailed)) throw e; });
            await walkSignGone(walk, page, base).catch((/** @type {unknown} */ e) => { if (!(e instanceof StepFailed)) throw e; });
          }
          await sweep(walk, page, base, { screens: working, journey: `as ${role}`, each: async (p, s, /** @type {boolean} */ drawn) => {
            acts[role].set(s.id, await drawnActs(p));
            if (!drawn) return;
            for (const width of WIDTHS) {
              if (width !== 1280) { await p.setViewportSize(viewportOf(width)); await p.reload(); await settle(p); }
              for (const l of await pageLimits(p, { width, slugs })) walk.fail(l.kind, `${s.id} at ${width}px: ${l.detail}`);
              /* R28 (DEC-340): the screen's title, the explanations, the masthead's name, Projects' controls */
              for (const l of await dec340Limits(p, s.id, { isPublic: false, phone: width <= 390 })) walk.fail(FAIL.DEC340, localize("journey-check.run.id_at_width_px_kind", "{id} at {width}px: {kind}: {detail}", { id: String(s.id), width: String(width), kind: String(l.kind), detail: String(l.detail) }));
              const live = await p.screenshot();
              const design = await opened.draw(s.id, width);
              if (!design) walk.fail(FAIL.DESIGN, localize("journey-check.run.id_the_design_mock_at", "{id}: the design mock at {commit} draws no such screen", { id: String(s.id), commit: String(opened.commit) }));
              else walk.pairs.push(relative(out, await pair(b, live, design, join(out, "pairs", `${role}-${s.id}-${width}.png`),
                { title: `${s.id}, ${width}px, as ${role}` })));
            }
            await p.setViewportSize(viewportOf(1280));
          } });
        } catch (e) { if (!(e instanceof StepFailed)) throw e; }
        finally { await ctx.close().catch(() => {}); }
      };
      /* each credential is present here (`missing` refused the walk above), so its text is itself */
      await sweepAs("administrator", String(env.JOURNEY_ADMIN_HANDLE), String(env.JOURNEY_ADMIN_PASSWORD), true);
      await sweepAs("member", String(env.JOURNEY_MEMBER_HANDLE), String(env.JOURNEY_MEMBER_PASSWORD), false);
      /* R28: the named public pages, signed out, at both widths */
      await publicPass(walk, b, base);
      /* R24: the published frame, where the instance holds a published case; R21: the carried states beside the design's */
      await walkPublished(walk, b, base, mock, { out, path: env[PUBLISHED_ENV] });
      for (const f of await walkStates(walk, b, mock, { out })) walk.pairs.push(f);
      /* R12: R9 and R10 on the instance, each through its real subscription sign-in, whose code the person types */
      if (investigate) await investigateLive(walk, b, base, {
        founder: { handle: String(env.JOURNEY_ADMIN_HANDLE), password: String(env.JOURNEY_ADMIN_PASSWORD) },
        member: { handle: String(env.JOURNEY_MEMBER_HANDLE), password: String(env.JOURNEY_MEMBER_PASSWORD) }, codeOf, assistant });
      /* R18 (K3747): journey 29's steps the design marks for the assistant, which the walk did not reach while the assistant does
         not work, are reported as not walked, never failed */
      walk.journey = "R18 design journey 29";
      for (const [k, st] of (await mock.allSteps(JOURNEY_29)).entries())
        if (st.only === "ai" && !journey29Live(walk, st)) walk.notWalked(stepName(JOURNEY_29, k, st));
      /* R5: the acts only an administrator is drawn */
      walk.journey = "roles";
      if (acts.administrator.size && acts.member.size) {
        let only = 0;
        for (const [id, mine] of acts.member) {
          const theirs = acts.administrator.get(id) || [];
          for (const op of mine) if (!theirs.includes(op)) walk.fail(FAIL.ROLE, localize("journey-check.run.id_the_member_is_drawn", "{id}: the member is drawn {op}, the administrator is not", { id: String(id), op: String(op) }));
        }
        for (const [id, theirs] of acts.administrator) only += theirs.filter((op) => !(acts.member.get(id) || []).includes(op)).length;
        if (!only) walk.fail(FAIL.ROLE, "no screen draws the administrator an act it does not draw the member: the administrator's walk did not administer");
      }
    } finally { if (mock) await mock.close(); await b.close().catch(() => {}); }
  } catch (e) {
    failed(walk, e);
  }
  return { walk, report: walk.report(), ok: walk.failures.length === 0 };
}
