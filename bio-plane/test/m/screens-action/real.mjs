/* screens-action's seam tests' helper (fix round 4, R-SEAM): the screens driven by the member's own presses over the REAL merged providers,
   never a scripted double of one. The world is `filings`' own test world (the real record, membership, promotion, `actions`, `entities`,
   `filing-templates`, `filings` and the layer-9 modules over a real SQLite standing in for the object's storage, K253); each op the path
   sends is answered by its owner's op map, as the door calls it (`url` with the stamps the control plane makes, and `body`), and wrapped
   in the door's envelope. What the path does not run through a stored result (the shell's frame, the names, the project titles) is the
   harness's default answer. */
import { world, V } from "../filings/fixture.mjs";
import { filingsOps } from "../../../src/filings/index.mjs";
import { actionsOps } from "../../../src/actions/index.mjs";
import { entitiesOps } from "../../../src/entities/index.mjs";
import { actionClocksOf, actionClocksOps } from "../../../src/action-clocks/index.mjs";
import { get as profileOf, combine } from "../../../../jurisdictions/index.mjs";
import { OP_ALIASES } from "../../../src/op-declarations/index.mjs";
import { membershipOps } from "../../../src/membership/index.mjs";
import { projectRosterOps } from "../../../src/project-roster/index.mjs";
import { boot as bootSetup } from "../instance-setup/fixture.mjs";
import { open, ok, DATA_PLANE } from "./page.mjs";
import assert from "node:assert/strict";
/** @import { Page } from "../interface-shell/harness.mjs" */

/** The real world as `realWorld` answers it: `filings`' test world with the real `action-clocks` on its host (`clocks`).
 *  @typedef {ReturnType<typeof realWorld>} RealWorld */
/** A request as an op of `realPlane` reads it: its address and, where it has one, its body, as the page sent them.
 *  @typedef {{readonly url: string, readonly body?: unknown}} RealRequest */
/** The ops `realPlane` adds, by name: each answers the request in the door's envelope.
 *  @typedef {{[op: string]: (req: RealRequest) => Promise<{status: number, json: {ok: boolean, result: unknown}}>}} RealOps */

/** The real world with the first real profile active (`profile` an id `jurisdictions` holds), the member `olive` the project's owner.
 *  @param {string} [profile] */
export function realWorld(profile = "oakland-alameda") {
  const made = world({ profiles: [profile] });
  made.w.record.setSetting("jurisdiction_profiles", [profile], V("olive"));
  /* action-clocks (the due date a member adopts and the reminders), the real one, on the same host */
  const clocks = actionClocksOf(made.w.host, { record: made.w.record, membership: made.w.membership, actions: made.actions, conformance: made.conformance,
    now: () => Date.parse(made.w.clock.now) });
  /* R57: the lines an office she names is recorded in (`post_in`), the real `lines` on the same host, its tables made as the object does at boot */
  assert.ok(made.actions.lines, "the world's actions reads the real lines");
  made.actions.lines.migrate();
  /* the world's own members (each read by name, none through the world itself), and the clocks beside them */
  return { ...made, clocks };
}

/** The door's stamps and envelope around each owner's op: `member` is the session's member (the viewer and the author). With `roster`, the
 *  real `membership` (`projectjoin`) and `project-roster` (`projectlist`, her own `participation` in each project) answer too, the door
 *  stamping `by` (the member's id) for them as it does for a roster act (E9, K4557). `x` is `realWorld`'s answer; `base` the plane's other answers
 *  (whatever `boot` takes for an op, which states no kind of it).
 *  @param {RealWorld} x @param {string} [member] @param {Readonly<{[op: string]: unknown}>} [base] @param {{roster?: boolean}} [options]
 */
export function realPlane(x, member = V("olive"), base = DATA_PLANE, { roster = false } = {}) {
  /* Left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take": filings' world hands its
     `ents` as connections' EntitiesDep, though the value it holds is entities' own instance, which `entitiesOps` takes. Waits on
     connections. */
  /** @type {any} */
  const ents = x.ents;
  const owners = [(/** @type {URL} */ url, /** @type {unknown} */ body) => filingsOps(x.f, url, body), (/** @type {URL} */ url, /** @type {unknown} */ body) => actionsOps(x.actions, url, body),
    (/** @type {URL} */ url, /** @type {unknown} */ body) => entitiesOps(ents, url, body),
    (/** @type {URL} */ url, /** @type {unknown} */ body) => actionClocksOps(x.clocks, url, body),
    // R57: the lines the Request screen records for an office it names (`post_in`): the real `lines` of the world's host, the instance `actions` reads them from
    (/** @type {URL} */ url, /** @type {unknown} */ body) => {
      const l = x.actions.lines, q = (/** @type {string} */ k) => url.searchParams.get(k);
      assert.ok(l, "the world's actions reads the real lines");
      const kinds = q("kinds");
      return { linerecord: () => l.recordLine(body || {}),
        linesof: () => l.linesOf({ entity: q("entity"), kinds: kinds ? kinds.split(",") : undefined, direction: q("direction") || "both", limit: q("limit"), viewer: q("viewer") }) };
    },
    /* with `roster`, the real `membership` and `project-roster` answer last */
    ...(roster ? [(/** @type {URL} */ url, /** @type {unknown} */ body) => membershipOps(x.w.membership, url, body, {}),
      (/** @type {URL} */ url, /** @type {unknown} */ body) => projectRosterOps(x.roster, url, body, {})] : [])];
  /** @type {RealOps} */
  const plane = {};
  /** @type {Set<string>} */
  const names = new Set();
  for (const make of owners) for (const op of Object.keys(make(new URL("http://do/"), null))) names.add(op);
  /* the door resolves the name a screen sends to the arm its owner serves (`OP_ALIASES`, op-declarations: `filingrecordsent` is `filingsent`) */
  for (const [al, arm] of Object.entries(OP_ALIASES)) if (names.has(arm)) names.add(al);
  for (const op of names) {
    plane[op] = async (/** @type {RealRequest} */ req) => {
      const url = new URL(req.url, "http://do");
      url.searchParams.set("viewer", member);
      url.searchParams.set("author", member);
      if (roster) url.searchParams.set("by", String(member).replace(/^member:/, ""));
      /* the door stamps who declares an entity, and the author of a line (`lines` R4: the statement is hers), on a body that is an object */
      const stamps = op === "entitycreate" ? { declaredBy: member } : op === "recordline" ? { by: member } : {};
      const body = req.body && typeof req.body === "object" ? { ...req.body, ...stamps } : req.body;
      for (const make of owners) {
        const ops = make(url, body);
        const alias = Object.hasOwn(OP_ALIASES, op) ? OP_ALIASES[op] : undefined, arm = alias === undefined ? op : alias;
        if (Object.hasOwn(ops, arm)) return ok(await ops[arm]());
      }
      throw new Error(`realPlane: no owner serves ${op}`);
    };
  }
  return { ...base, ...plane };
}

export { open, world, V };

/** The real owners answer on their own time: wait, settling the page between looks, until `done()` holds (the page redraws when an answer
 *  lands), never longer than about two seconds. `what` names what is awaited.
 *  @param {Page} p @param {() => unknown} done @param {string} what @returns {Promise<void>} */
export async function until(p, done, what) {
  for (let i = 0; i < 200; i++) {
    if (done()) return;
    await new Promise((r) => setTimeout(r, 10));
    await p.settle();
  }
  throw new Error(`waited for ${what}`);
}

/** The REAL `profiles()` of `instance-setup`, booted as the plane boots it with the first profile chosen: the answer the screens read.
 *  @param {string} [id] */
export async function realProfiles(id = "oakland-alameda") {
  const s = await bootSetup();
  const set = s.m.profilesSet({ profiles: [id], by: "admin" });
  if (!set || set.ok === false) throw new Error(`profiles not set: ${JSON.stringify(set).slice(0, 200)}`);
  return () => ok(s.m.profiles());
}

/** The `profiles` answer for the active profile `id`, from `jurisdictions.combine` whole: what `instance-setup`'s `profiles()` must carry in
 *  `view` for the screens (`records_laws`, `records_help`, `name`, beside `deadlines`; INSTANCE-SETUP #27, instance-setup R12). It stands in
 *  for `realProfiles` only to prove the rest of the path while that provider has not merged; `seam-t51.test.mjs` runs both.
 *  @param {string} [id] */
export function profilesOf(id = "oakland-alameda") {
  const p = profileOf(id), c = combine([id]);
  assert.ok(p, `jurisdictions holds no profile ${id}`);
  return ok({ ok: true, profiles: [{ id, name: p.name, covers: p.covers }], conflicts: [], choices: [], stage_findings: [], view: { ...(c.view || {}), name: p.name } });
}
