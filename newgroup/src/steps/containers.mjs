/* R20, R22, R23, R25: a container member, and the description a Worker member states of its own buckets and schedule. */
import { cf, special, sleep, WAIT_BOUND_MINUTES } from "./api.mjs";
import { messageOf } from "./errors.mjs";
import { establishPlan } from "./probes.mjs";
import { imageWhy, imageSaid, lacksOf } from "./images.mjs";
import { word } from "../../../bio-plane/src/setup-words/index.mjs";
/** @import { FleetMember, FleetPart } from "../../../bio-plane/src/sshsig.mjs" */
/** @import { Names } from "./account.mjs" */
/** @import { Session, CfAnswer } from "./api.mjs" */
/** @import { ContainerClass, ContainerRead, ClassesRead, WorkerRead, OwnBucket, MemberObjects, ClassBind, FleetCtx, Conditions, ConditionsRefused, ContainerConfig, Placed } from "./kinds.mjs" */

/* R38 (M-Q8) — THE CONTAINER MEMBER (agent-runner: Claude Code in a container, a member's own subscription path;
 * file-scanner: ClamAV and the safe view, two containers, T36).
 *
 * The signed fleet statement (`bio-release-fleet/2`) has no image field, and adding one would make every older
 * installer's rebuilt statement disagree with the signature. So a container member is an ordinary member (its asset is
 * the Worker that exports the Container Durable Object classes, K1615) carrying one more part of type `Container` per
 * class: a JSON descriptor, fetched and hashed like any part, which the fleet signature therefore covers:
 *   {class_name, image: "<repository>@sha256:<64 hex>", scheduling_policy: "default", max_instances, bind: [{member, binding}]}
 * One class is the part `container.json`, as before; two or more (T36, bundler R25) are `container/<class_name>.json`
 * each, the path naming the class its descriptor names. An older installer meets a part type it does not know and
 * leaves that one member out by name (R11's rule).
 *
 * It installs only when all of these hold: the permission granted carries the Containers write scope (R2), the account
 * is on Workers Paid (R6), and every descriptor names an image the default scheduling policy can pull, pinned by digest
 * (images.mjs; T46: one it cannot pull is named "not yet published where your Cloudflare account can pull it"). Then:
 * the Worker is uploaded (with its classes' migration when the script is new, and bound to each class it reaches
 * itself), the Containers application of each class is created for that class's namespace with its image, or, when it
 * exists, rolled out to the image; and each other member a descriptor names is uploaded with a cross-script binding to
 * the class. Any condition failing leaves the member out, named with what the copy then lacks (images.mjs, CONTAINER_LACKS): the
 * install never fails over it. The Containers API calls are wrangler's own (`/accounts/<id>/containers/applications`,
 * `…/rollouts`); like the install's SELF binding, they are confirmed only by a real install, which is deploy-gated. */
/** @type {string} */
export const CONTAINER_PART = "Container";
/* R44 (T36; K2155, N772): a member's own bucket bindings and scheduled triggers, which the fleet statement's `services`
   cannot carry, ride as one more signed part of type `Worker` (`worker.json`, bundler's), read like a container's
   descriptor:
     {r2_buckets: [{binding, bucket: "captures" | "published"}], crons: ["<five fields>"]}
   A bucket is named by its role and bound to the copy's own bucket of that role. A member without the part gets
   neither, as before, and the page names what it then lacks. */
/** @type {string} */
export const WORKER_PART = "Worker";
/** @type {ReadonlySet<string>} the part types that describe a member, never uploaded as a module */
const DESCRIPTOR_PARTS = new Set([CONTAINER_PART, WORKER_PART]);
/**
 * @param {FleetMember} m
 * @returns {FleetPart[]} its `Container` parts, in the statement's order; none for a member that is no container
 */
const containerPartsOf = (m) => (m.parts || []).filter((pp) => pp.type === CONTAINER_PART);
/* R57: what a container member left out then lacks, said after its reason; nothing for a member the assistant does not need. */
/**
 * @param {FleetMember} m
 * @returns {string} what the copy lacks while it is left out; "" for one that is no container or names nothing lacking
 */
const lacksFor = (m) => (containerPartsOf(m).length ? lacksOf(m.member) : "");
const CLASS_NAME = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;
const BINDING_NAME = /^[A-Z][A-Z0-9_]{0,63}$/;
const INSTANCE_TYPE = /^[a-z][a-z0-9-]{0,31}$/;
const CLASS_PATH = /^container\/([A-Za-z_$][A-Za-z0-9_$]{0,63})\.json$/;

/**
 * @typedef {Object} ContainerJson a `Container` part as its JSON states it, the shape it is read by; every member is
 *   checked below before it is read
 * @property {string} class_name
 * @property {string} image
 * @property {string} scheduling_policy
 * @property {number} max_instances
 * @property {string} [instance_type]
 * @property {ClassBind[]} [bind]
 */
/* The descriptor, read and checked; `{ok: true, d}` or `{ok: false, why}` in words. */
/**
 * @param {Uint8Array | undefined} bytes the part's bytes; absent reads as a descriptor that does not parse
 * @returns {ContainerRead}
 */
export function containerDescriptor(bytes) {
  /** @type {ContainerJson} */
  let d;
  try { d = JSON.parse(new TextDecoder().decode(bytes)); } catch { return { ok: false, why: word("installer.fleet.why.container.parse") }; }
  if (!d || typeof d !== "object" || Array.isArray(d)) return { ok: false, why: word("installer.fleet.why.container.parse") };
  if (typeof d.class_name !== "string" || !CLASS_NAME.test(d.class_name)) return { ok: false, why: word("installer.fleet.why.container.class") };
  /* R38 (T46): an image the account cannot pull, or one not pinned by digest, is said in words a group can read. */
  const imageNot = imageWhy(d.image);
  if (imageNot) return { ok: false, why: imageSaid(imageNot) };
  if (d.scheduling_policy !== "default") return { ok: false, why: word("installer.fleet.why.container.policy") };
  if (!Number.isInteger(d.max_instances) || d.max_instances < 1 || d.max_instances > 1000)
    return { ok: false, why: word("installer.fleet.why.container.size") };
  /* R60 (T50; N1170; `bundler` R33): the size the member's configuration declares, passed on as stated; none stated, none sent. */
  if (d.instance_type !== undefined && (typeof d.instance_type !== "string" || !INSTANCE_TYPE.test(d.instance_type)))
    return { ok: false, why: word("installer.fleet.why.container.size") };
  const bind = d.bind === undefined ? [] : d.bind;
  if (!Array.isArray(bind) || !bind.every((b) => b && typeof b.member === "string" && b.member
      && typeof b.binding === "string" && BINDING_NAME.test(b.binding)))
    return { ok: false, why: word("installer.fleet.why.container.bindings") };
  return { ok: true, d: { class_name: d.class_name, image: d.image, max_instances: d.max_instances, bind,
    ...(d.instance_type === undefined ? {} : { instance_type: d.instance_type }) } };
}

/* R38 (T36): every class a container member carries, one descriptor per `Container` part; `{ok: true, classes}` or
   `{ok: false, why}`. With two or more, each part's path names its class and the class names differ; any part that
   does not read leaves the whole member out (a member missing a part its statement names never reaches here: the
   part's fetch fails first). Each class's why names the class. */
/**
 * @param {FleetPart[]} parts the member's `Container` parts
 * @param {(path: string) => Uint8Array | undefined} bytesOf a part's verified bytes, by its path
 * @returns {ClassesRead}
 */
export function containerClasses(parts, bytesOf) {
  const [only] = parts;
  if (parts.length === 1 && only) return (/** @param {ContainerRead} r @returns {ClassesRead} */ (r) => r.ok ? { ok: true, classes: [r.d] } : r)(containerDescriptor(bytesOf(only.path)));
  /** @type {ContainerClass[]} */
  const classes = [];
  for (const p of parts) {
    const at = CLASS_PATH.exec(p.path);
    if (!at) return { ok: false, why: word("installer.fleet.why.container.path") };
    const r = containerDescriptor(bytesOf(p.path));
    if (!r.ok) return r;
    if (r.d.class_name !== at[1]) return { ok: false, why: word("installer.fleet.why.container.path") };
    if (classes.some((c) => c.class_name === r.d.class_name)) return { ok: false, why: word("installer.fleet.why.container.duplicate") };
    classes.push(r.d);
  }
  return { ok: true, classes };
}

/* R44 (T36): the `Worker` part, read and checked; `{ok: true, d}` or `{ok: false, why}` in words. */
const BUCKET_ROLES = Object.freeze({ captures: "bio-captures", published: "bio-published" });
const CRON = /^(?:[0-9*,/?LW#A-Za-z-]+\s){4}[0-9*,/?LW#A-Za-z-]+$/;
/**
 * @typedef {Object} WorkerJson a `Worker` part as its JSON states it, the shape it is read by; every member is checked
 *   below before it is read
 * @property {unknown} [r2_buckets] a list of `OwnBucket` once checked
 * @property {unknown} [crons] a list of at most three schedules once checked
 * @property {MemberObjects} [durable_objects]
 */
/**
 * @param {Uint8Array | undefined} bytes the part's bytes; absent reads as a description that does not parse
 * @returns {WorkerRead}
 */
export function workerDescriptor(bytes) {
  /** @type {WorkerJson} */
  let d;
  try { d = JSON.parse(new TextDecoder().decode(bytes)); } catch { return { ok: false, why: word("installer.fleet.why.program") }; }
  if (!d || typeof d !== "object" || Array.isArray(d)) return { ok: false, why: word("installer.fleet.why.program") };
  /** @param {"r2_buckets" | "crons"} k */
  const list = (k) => d[k] === undefined ? [] : d[k];
  const r2 = list("r2_buckets"), crons = list("crons");
  if (!Array.isArray(r2) || !r2.every((b) => b && typeof b.binding === "string" && BINDING_NAME.test(b.binding) && Object.hasOwn(BUCKET_ROLES, b.bucket)))
    return { ok: false, why: word("installer.fleet.why.program") };
  if (!Array.isArray(crons) || crons.length > 3 || !crons.every((c) => typeof c === "string" && CRON.test(c)))
    return { ok: false, why: word("installer.fleet.why.program") };
  /* R37: a member's own Durable Objects, bindings and migrations in order, as its signed release states them; none stated, none deployed. */
  const objects = d.durable_objects;
  if (objects !== undefined && !(objects && Array.isArray(objects.bindings) && Array.isArray(objects.migrations)
      && objects.bindings.every((b) => b && BINDING_NAME.test(b.name) && CLASS_NAME.test(b.class_name))
      && objects.migrations.every((x) => x && /^v[0-9]+$/.test(x.tag) && Array.isArray(x.classes) && x.classes.every((c) => CLASS_NAME.test(c)))))
    return { ok: false, why: word("installer.fleet.why.program") };
  return { ok: true, d: { r2_buckets: r2.map(({ binding, bucket }) => ({ binding, bucket })), crons: [...crons],
    ...(objects === undefined ? {} : { durable_objects: { bindings: objects.bindings.map(({ name, class_name }) => ({ name, class_name })),
      migrations: objects.migrations.map(({ tag, classes }) => ({ tag, classes: [...classes] })) } }) } };
}

/* R44 (T36): what file-scanner then lacks, when its release carries no `Worker` part. */
/* R44 (T36): the members that then lack their bucket and schedule, when their release carries no `Worker` part: they get the
   note `installer.fleet.note.scanner`. */
/** @type {readonly string[]} */
const WORKER_PART_LACKS = Object.freeze(["file-scanner"]);

/* R45 (T36; K1946 T4): the member a tool reached through a tunnel is called through, and the binding name it reads the
   operator's Workers VPC service by, as R45 names them. */
/** @type {string} */
export const VPC_MEMBER = "file-scanner";
/** @type {string} */
export const VPC_BINDING = "SECURITY_VPC";

/* R45 (T36): a Workers VPC service is named by its id, 32 hexadecimal digits with or without the dashes of a UUID. */
const VPC_ID = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
/**
 * @param {unknown} v the service named, of any kind
 * @returns {boolean} whether it names a Workers VPC service by its id
 */
export const vpcServiceOk = (v) => typeof v === "string" && VPC_ID.test(v);

/* Whether this act may install a container (R38's first two conditions), asked once, only when the release names one.
   `scope` is what the token response stated (null: it stated none, and one read of the Containers API decides). On an
   update the plan is established here as R6 establishes it, and a Free or unknown answer only leaves the container out:
   an update never grows a refusal. */
/**
 * @param {Session} token the run's session
 * @param {string} acct the account's id
 * @param {FleetCtx} ctx `scope` and `plan` are read
 * @returns {Promise<Conditions>}
 */
async function containerConditions(token, acct, { scope, plan }) {
  if (scope !== null && scope !== undefined) {
    if (!scope.split(/[\s,]+/).includes("containers.write"))
      return { ok: false, code: "nopermission" };
  } else {
    try { await cf(token, `/accounts/${acct}/containers/applications`); }
    catch (e) { return { ok: false, code: "permissionunknown", said: messageOf(e) }; }
  }
  let p = plan;
  if (!p) {
    try { p = await establishPlan(token, acct); } catch (e) { p = { plan: "unknown", detail: messageOf(e) }; }
  }
  if (p.plan === "free") return { ok: false, code: "freeplan" };
  if (p.plan !== "paid") return { ok: false, code: "planunknown", said: p.detail || "" };
  return { ok: true, leftover: !!p.leftover };
}

/* Why the conditions failed, as the fragment the left-out list shows. */
/**
 * @param {ConditionsRefused} c
 * @returns {string}
 */
function conditionWhy(c) {
  if (c.code === "nopermission") return word("installer.fleet.why.nopermission");
  if (c.code === "permissionunknown") return word("installer.fleet.why.permissionunknown");
  if (c.code === "freeplan") return word("installer.fleet.why.freeplan");
  return word("installer.fleet.why.planunknown");
}

/* A full rollout of one application to `config`: the platform's way to start a new image, and, asked again, to restart. */
/**
 * @param {Session} token the run's session
 * @param {string} acct the account's id
 * @param id the application's id, as Cloudflare answers it (installer-account's `cf`; unstated until it states its answer)
 * @param {string} appName
 * @param {ContainerConfig} config
 * @returns {Promise<CfAnswer>} the rollout as Cloudflare answers it (`cf`)
 */
const rolloutApp = (token, acct, id, appName, config) => cf(token, `/accounts/${acct}/containers/applications/${id}/rollouts`, { method: "POST",
  body: JSON.stringify({ description: "Civicsmith installer: " + appName, strategy: "rolling", kind: "full_auto", step_percentage: 100,
    target_configuration: config }) });

/* F5: whether the platform could pull the image. It is read from the application after the create or the rollout:
   `health.instances.failed > 0`, or the rollout's `status` === "failed". It waits (nominal seconds, inside WAIT_BOUND_MINUTES, drawn
   through `onWait`) only while a rollout is `pending` or `in_progress`, or `health.instances.starting > 0`; an application that
   starts nothing (`instances: 0`) is not waited on. Answers true when the pull failed. A read that fails says nothing. */
/**
 * @typedef {Object} CfApp a Containers application, or a rollout of one, as Cloudflare answers it (`cf`): only the members
 *   read here
 * @property {unknown} [id]
 * @property {unknown} [name]
 * @property {string} [status] a rollout's state
 * @property {{ status?: string }} [rollout] an application's current rollout
 * @property {{ instances?: { failed: number, starting: number } }} [health] an application's instances, by state
 * @property {{ image?: unknown }} [configuration] the image the application holds
 */
/**
 * @typedef {Object} CfNamespace a Durable Object namespace, as Cloudflare lists it (`cf`): only the members read here
 * @property {unknown} [id]
 * @property {unknown} [script] the script that exports its class
 * @property {unknown} [class]
 */
const PENDING_ROLLOUT = new Set(["pending", "in_progress", "progressing"]);
const PULL_EVERY_S = 5;
/**
 * @param {Session} token the run's session
 * @param {string} acct the account's id
 * @param id the application's id, as Cloudflare answers it (`cf`; unstated)
 * @param rolloutId the rollout's id, as Cloudflare answers it (`cf`; unstated); none for a create
 * @returns {Promise<boolean>}
 */
async function pullFailed(token, acct, id, rolloutId) {
  const bound = WAIT_BOUND_MINUTES * 60;
  /** @param {string} path */
  const read = async (path) => { try { return /** @type {CfApp | null | undefined} */ (await cf(token, `/accounts/${acct}/containers/applications/${path}`)); }
    catch (e) { if (special(e)) throw e; return null; } };
  for (let waited = 0; ; waited += PULL_EVERY_S) {
    const app = await read(id);
    const roll = rolloutId ? await read(`${id}/rollouts/${rolloutId}`) : null;
    const status = roll?.status ?? app?.rollout?.status ?? null;
    const inst = app?.health?.instances;
    if ((inst && inst.failed > 0) || status === "failed") return true;
    if (!(PENDING_ROLLOUT.has(status) || (inst && inst.starting > 0)) || waited >= bound) return false;
    if (token.onWait) await token.onWait(waited, bound);
    await sleep(PULL_EVERY_S * 1000);
  }
}

/* The Containers application for one class's namespace, created with the image, or rolled out to it. The application is named
   under the copy's own names (R64: a member with one class by the member and the slug, with several by member, class and slug).
   R60: the size the descriptor states is passed per class, to the create call and to a rollout. F5: a pull the platform could not
   do is thrown as the member's own refusal (`installer.fleet.why.pullfailed`), after the upload was attempted. R68 (S11): the
   image the platform then holds for the application is read back and compared with the digest the release names; where it is
   another (a rollout answered "no changes" and kept the old one), one further rollout is asked, and an image still another is
   returned as a lag, never success. Answers `{action, lag, id, appName, config}`, `lag` null when the image deployed is the release's;
   `id`, `appName` and `config` are what a later restart (S9, `confirmContainers`) needs. */
/**
 * @param {Session} token the run's session
 * @param {string} acct the account's id
 * @param {FleetMember} m the container member
 * @param {ContainerClass} d the class placed
 * @param {string} appName the application's name under the copy's names
 * @param {Names} names the copy's names (installer-account's `namesFor`)
 * @returns {Promise<Placed>}
 * @throws {Error} the member's own refusal: `installer.fleet.why.class` or `installer.fleet.why.pullfailed`
 */
async function placeContainer(token, acct, m, d, appName, names) {
  const spaces = /** @type {CfNamespace[] | null | undefined} */ (await cf(token, `/accounts/${acct}/workers/durable_objects/namespaces?per_page=1000`));
  const script = names.member(m.member);
  const ns = (Array.isArray(spaces) ? spaces : []).find((n) => n && n.script === script && n.class === d.class_name);
  if (!ns || !ns.id) throw new Error(word("installer.fleet.why.class"));
  const apps = /** @type {CfApp[] | null | undefined} */ (await cf(token, `/accounts/${acct}/containers/applications`));
  const app = (Array.isArray(apps) ? apps : []).find((a) => a && a.name === appName);
  const config = { image: d.image, ...(d.instance_type ? { instance_type: d.instance_type } : {}) };
  /** @param id the application's id (`cf`; unstated) */
  const deployed = async (id) => { try { return /** @type {CfApp | null | undefined} */ (await cf(token, `/accounts/${acct}/containers/applications/${id}`))?.configuration?.image ?? null; }
    catch (e) { if (special(e)) throw e; return null; } };
  let id, action, rolled = null;
  if (!app) {
    const made = /** @type {CfApp | null | undefined} */ (await cf(token, `/accounts/${acct}/containers/applications`, { method: "POST", body: JSON.stringify({
      name: appName, scheduling_policy: "default", instances: 0, max_instances: d.max_instances,
      configuration: config, durable_objects: { namespace_id: ns.id } }) }));
    id = made && made.id; action = /** @type {const} */ ("created");
  } else { id = app.id; rolled = /** @type {CfApp | null | undefined} */ (await rolloutApp(token, acct, id, appName, config)); action = /** @type {const} */ ("rolled out"); }
  if (!id) return { action, lag: null, id: null, appName, config };
  if (await pullFailed(token, acct, id, rolled && rolled.id)) throw new Error(word("installer.fleet.why.pullfailed"));
  let got = await deployed(id);
  if (got !== d.image && action === "rolled out") { await rolloutApp(token, acct, id, appName, config); got = await deployed(id); }
  return { action, id, appName, config, lag: got === d.image ? null
    : got ? word("installer.image.lag.older", { name: appName }) : word("installer.image.lag.unread", { name: appName }) };
}

/* R44: a member's scheduled triggers, set exactly as its `Worker` part states them. */
/**
 * @param {Session} token the run's session
 * @param {string} acct the account's id
 * @param {string} script the member's script, under the copy's names
 * @param {readonly string[]} crons
 * @returns {Promise<CfAnswer>} Cloudflare's answer, once it holds them; no caller reads it
 */
async function setSchedules(token, acct, script, crons) {
  return cf(token, `/accounts/${acct}/workers/scripts/${script}/schedules`,
    { method: "PUT", body: JSON.stringify(crons.map((cron) => ({ cron }))) });
}
export { DESCRIPTOR_PARTS, containerPartsOf, lacksFor, WORKER_PART_LACKS, containerConditions, conditionWhy, placeContainer, rolloutApp, setSchedules };
