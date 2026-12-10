#!/usr/bin/env node
/* Deploy ONE fleet member to ONE instance, with every binding target TEMPLATED
 * from that instance's slug.
 *
 * WHY THIS EXISTS AND WHY IT IS NOT `bio-plane/scripts/deploy.mjs`.
 * That script deploys the PLANE. It sends a hardcoded binding list and a
 * `keep_bindings` tuned to the plane's own shape, and it refuses `pdf-worker`
 * BY NAME (D-201) because pointing it at another worker deletes
 * bindings that worker needs. `kickoffs/DIST-NEXT.md` tells the next session "if
 * you deploy a fleet member, do not reach for deploy.mjs" — and until now that
 * sentence named no alternative, which is a rule without a mechanism. This is
 * the mechanism.
 *
 * THE DEFECT IT EXISTS TO FIX, measured 2026-08-10 and re-measured 2026-09-10:
 * `agent-worker/wrangler.jsonc` declares `service PLANE -> "bio-plane"`, and
 * NO WORKER IS EVER DEPLOYED UNDER THE NAME `bio-plane`. The plane's worker name
 * is the INSTANCE name (D-102): the smoke instance is `biosmoke7` and a group's
 * instance is named by the group. So Cloudflare refuses the deploy outright —
 *
 *     Service binding 'PLANE' references Worker 'bio-plane' which was not found
 *     [code: 10143]
 *
 * — which is D-292. The fix is NOT to write `biosmoke7` into the tracked config:
 * that hardcodes the smoke instance into a file meant to be installed into
 * arbitrary group accounts, which is the same defect inverted. The fix is to
 * SUBSTITUTE the instance slug at deploy time, which is what this does.
 *
 * WHY IT SHELLS OUT TO WRANGLER INSTEAD OF PUTTING BYTES LIKE deploy.mjs DOES.
 * Each member's `wrangler.jsonc` names its committed, guarded bundle as `main`
 * (D-297 settled that a member ships one bundled, hashed, signed artifact, which
 * `fleet-bundle.mjs` guards), and wrangler carries everything else a member's
 * config states — its upload parts' module rules, its containers, its buckets and
 * crons — from that one file, so this tool substitutes the slug and hands the
 * config over rather than re-deriving each class of binding. The generated config
 * below is a TEMP FILE, deleted in a finally, and the tracked config is never
 * written to. (The INSTALLER cannot run wrangler: it installs the release's
 * signed assets and parts, bundler R22–R25.)
 *
 * A CONTAINER MEMBER (bundler R26; N624, K1705) deploys the same way, with one step
 * before it: its image, named by digest in its own marker, is pulled and pushed to
 * Cloudflare's registry with the account's token (the project's own copy; since K2912
 * the images are named on `ghcr.io/believeinoakland` and copied into each account's
 * registry, K3028), and the generated
 * config's `containers[].image` names that pushed copy. A member with several classes
 * (T36-2) pushes each class's image and points each `containers[]` entry at its own
 * class's copy, by `class_name`. A token that cannot reach
 * Containers is refused by name before anything is pulled, pushed or deployed —
 * 0.80.0 shipped without its container for exactly that (K1705 (3)).
 *
 * A TEST DEPLOY (bundler R40; K4180, K4186): `--test-instance` deploys a named branch's BUILT member, unsigned, for a trial
 * copy. The copy must be the one the environment marks (CIVICSMITH_TEST_INSTANCE names it) and the member's pinned
 * account the test account; anything else is refused before a request is made. It reads no signed release. It logs the
 * artifact deployed and the target it can return to (the bytes now deployed under the member's name).
 *
 * usage (bundler R19, R20, R26, R40; moved from the old process's `tools/` in T19), from the repository root:
 *   node bio-plane/scripts/deploy-fleet.mjs <member> --instance <slug> [--test-instance]
 *   node bio-plane/scripts/deploy-fleet.mjs agent-worker --instance biosmoke7 --dry-run
 */
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseJsonc } from "./jsonc.mjs";   /* R11: one parser, shared with release-assemble.mjs */
import { imageReference, markerIsContainer, containerClasses } from "./fleet-bundle.mjs";   /* R24–R26: one reading of a container */
/** @import { JsonValue, JsonObject, JsonArray } from './jsonc.mjs' */
/** @import { FleetMarker } from './fleet-bundle.mjs' */

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2);
/** @param {string} n @returns {string | null} */
const flag = (n) => { const i = argv.indexOf(n); return i === -1 ? null : (argv[i + 1] ?? ""); };
const DRY = argv.includes("--dry-run");
const TEST = argv.includes("--test-instance");
const TEST_ACCOUNT = "20b533579290b9b93168345edd3b7f72";   /* R40: the one account a test deploy may reach */
const member = argv.find((a) => !a.startsWith("--") && argv[argv.indexOf(a) - 1] !== "--instance");
const instance = flag("--instance");

/* The placeholder every fleet config names, and the reason this tool exists. It
   is a NAME IN A FILE and never a worker in an account. */
const PHANTOM = "bio-plane";

/** @type {(code: string, msg: string, detail?: string) => never} */
const die = (code, msg, detail) => {
  console.error(`REFUSED [${code}]: ${msg}`);
  if (detail) console.error(detail);
  process.exit(1);
};

if (!member) die("NO_MEMBER", "name the fleet member to deploy.",
  "usage: node bio-plane/scripts/deploy-fleet.mjs <member> --instance <slug>");
if (!instance) die("NO_INSTANCE",
  "--instance is required and has NO DEFAULT, deliberately.",
  "A default would be a hardcoded instance name, which is the defect (D-292) this tool exists to fix.");
/* R40: a test deploy goes only to the copy the environment marks, checked before anything is read or requested. */
if (TEST && process.env.CIVICSMITH_TEST_INSTANCE !== instance)
  die("NOT_A_TEST_INSTANCE", `\`${instance}\` is not marked as a test instance: CIVICSMITH_TEST_INSTANCE is ${process.env.CIVICSMITH_TEST_INSTANCE ? `\`${process.env.CIVICSMITH_TEST_INSTANCE}\`` : "not set"}.`,
    "A test deploy goes only to the copy the environment marks. Nothing was requested or deployed.");

/* STRUCTURAL: this tool deploys FLEET MEMBERS. Membership is decided by the
   member's own marker file (D-117), not by a name list here, so it cannot be
   pointed at the plane or at `newgroup` even by mistake — the
   mirror of deploy.mjs's NOT_A_PLANE refusal, from the other side. */
const memberDir = join(ROOT, member);
if (!existsSync(join(memberDir, "fleet-member.json"))) {
  die("NOT_A_FLEET_MEMBER",
    `"${member}" carries no fleet-member.json, so it is not a fleet member.`,
    "The plane is deployed with bio-plane/scripts/deploy.mjs. This tool deploys only\n" +
    "members that declare themselves one.");
}

let marker;
try { marker = JSON.parse(readFileSync(join(memberDir, "fleet-member.json"), "utf8")); }
catch (e) { die("UNPARSEABLE_CONFIG", `${member}/fleet-member.json did not parse.`, String(e.message)); }
/* R24's definition, from the member's own marker: `kind: "container"` and an `image` block (one per class, for a
   member with several classes). */
const CONTAINER = markerIsContainer(marker);

const cfgPath = join(memberDir, "wrangler.jsonc");
if (!existsSync(cfgPath)) die("NO_CONFIG", `"${member}" has no wrangler.jsonc.`);
/** @type {JsonValue} */
let parsed;
try { parsed = parseJsonc(readFileSync(cfgPath, "utf8"), `${member}/wrangler.jsonc`); }
catch (e) { die("UNPARSEABLE_CONFIG", `${member}/wrangler.jsonc did not parse.`, String(e.message)); }
/* A config that is not an object has none of the members read below, as `{}` has none (and the stand-in is never
   written: ACCOUNT_NOT_PINNED refuses it first). `null` has no members to read at all: the first read threw. */
if (parsed === null) throw new TypeError("Cannot read properties of null (reading 'services')");
/** @type {JsonObject} */
const cfg = typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};

/** `v?.[key]` of a parsed JSONC value: an object's member, nothing for any other value.
 *  @param {JsonValue | undefined} v @param {string} key @returns {JsonValue | undefined} */
function memberOf(v, key) {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? v[key] : undefined;
}

/** The members of a container member's marker that `containerClasses` reads (`markerIsContainer` has found it an
 *  object), each as the marker states it. @param {unknown} m @returns {FleetMarker} */
function containerMarker(m) {
  if (m === null || typeof m !== "object") return {};
  return {
    image: "image" in m ? m.image : undefined,
    containers: "containers" in m ? m.containers : undefined,
    class_name: "class_name" in m ? m.class_name : undefined,
    max_instances: "max_instances" in m ? m.max_instances : undefined,
    bind: "bind" in m ? m.bind : undefined,
  };
}

/** The digest an image block states, which `imageReference` has found text. @param {unknown} image @returns {string} */
function digestOf(image) {
  return String(image !== null && typeof image === "object" && "digest" in image ? image.digest : undefined);
}

/** The members `{ ...v }` copies out of a parsed JSONC value: an object's own, a list's or a text's items by their
 *  index, and none of any other value. @param {JsonValue} v @returns {JsonObject} */
function spreadOf(v) {
  if (v !== null && typeof v === "object" && !Array.isArray(v)) return { ...v };
  /** @type {JsonObject} */
  const copy = {};
  if (Array.isArray(v)) v.forEach((item, i) => { copy[String(i)] = item; });
  else if (typeof v === "string") for (let i = 0; i < v.length; i++) copy[String(i)] = v.charAt(i);
  return copy;
}

/** The items `for (const svc of cfg.services || [])` walks, each the object it is. An item of another kind has none of
 *  the members read here (`{}` stands in for it, never written, since only a member equal to the phantom is), and
 *  `null` has none to read at all; a text is walked by its characters, and any other value is not iterable.
 *  @param {JsonValue | undefined} v @returns {JsonObject[]} */
function serviceItems(v) {
  const list = v || [];
  /** @type {JsonValue[]} */
  let items;
  if (Array.isArray(list)) items = list;
  else if (typeof list === "string") items = [...list];
  else throw new TypeError(`${typeof list === "object" ? "object" : `${typeof list} ${list}`} is not iterable`
    + " (cannot read property Symbol(Symbol.iterator))");
  return items.map((svc) => {
    if (svc === null) throw new TypeError("Cannot read properties of null (reading 'service')");
    return typeof svc === "object" && !Array.isArray(svc) ? svc : {};
  });
}

/* THE TEMPLATING, and it is the whole point. Every service target equal to the
   phantom becomes the instance slug. A target that is NOT the phantom is left
   exactly as written — this tool substitutes one known placeholder and never
   guesses at a name somebody meant on purpose. */
/** @type {string[]} */
const substituted = [];
const services = serviceItems(cfg.services);
for (const svc of services) {
  if (svc.service === PHANTOM) {
    svc.service = instance;
    substituted.push(`${svc.binding} -> ${instance}  (was the phantom "${PHANTOM}")`);
  } else {
    substituted.push(`${svc.binding} -> ${svc.service}  (left as written)`);
  }
}

console.log(`member   : ${member}`);
console.log(`instance : ${instance}`);
console.log(`account  : ${cfg.account_id || "(not pinned — wrangler will choose, which CLAUDE.md forbids)"}`);
console.log("bindings :");
for (const line of substituted) console.log(`   ${line}`);
if (!substituted.length) console.log("   (none declared)");

if (!cfg.account_id) {
  die("ACCOUNT_NOT_PINNED",
    `${member}/wrangler.jsonc does not pin account_id.`,
    "With no pin the MACHINE's OAuth session decides where this goes, and this machine\n" +
    "defaults to the neo persona. A deploy would SUCCEED into the wrong account with no\n" +
    "error to notice (CLAUDE.md, measured 2026-07-31).");
}

/* R40: and only to the test account, whatever the member's own configuration pins. */
if (TEST && cfg.account_id !== TEST_ACCOUNT)
  die("WRONG_ACCOUNT", `a test deploy goes to account ${TEST_ACCOUNT} only; ${member}/wrangler.jsonc pins ${cfg.account_id}.`,
    "Nothing was requested or deployed.");

/* R26: what a container member deploys is stated by its own files before any request: the image by digest in its
   marker, and the container in its own config. Neither is defaulted. */
/* A member with several classes (T36-2, `file-scanner`) deploys each class's image, and each `containers[]` entry of
   its own config names the class it runs behind, so the pushed copy reaches the right class and no class deploys
   without its container. */
/** @type {Array<{class_name: unknown, reference: string, digest: string}>} */
let images = [];   /* [{class_name, reference, digest}], one per class */
let MULTI = false;
/** @type {JsonArray} the config's `containers`, once it is found a list with an entry */
let containers = [];
if (CONTAINER) {
  const { classes, multi, conflict } = containerClasses({ dir: member, name: member, abs: memberDir, marker: containerMarker(marker) });
  MULTI = multi;
  if (conflict) die("CONTAINER_UNDESCRIBED", `${member} is a container member and its fleet-member.json states ${conflict}.`,
    "A member with several classes names each class's image in its `containers` list, and no top-level image.");
  for (const cls of classes) {
    const img = imageReference(cls.image);
    /* `imageReference` hands back exactly one of `missing` (a name, never empty) and `reference`. */
    if (img.reference === undefined) {
      die("CONTAINER_UNDESCRIBED",
        `${member} is a container member and its fleet-member.json does not state${multi ? `, for its class ${cls.class_name},` : ""} `
        + `${img.missing} as \`<repository>\` and \`sha256:<64 hex>\`.`,
        "The image is deployed only by digest. The release writes the digest when it publishes the image.");
    }
    images.push({ class_name: cls.class_name, reference: img.reference, digest: digestOf(cls.image) });
  }
  const listed = cfg.containers;
  if (!Array.isArray(listed) || !listed.length) {
    die("CONTAINER_UNDESCRIBED", `${member} is a container member and its wrangler.jsonc declares no \`containers\`.`,
      "Its Worker would deploy with no container behind its class. The member's own config states the container.");
  }
  containers = listed;
  if (multi) {
    const named = new Set(images.map((i) => i.class_name));
    const stray = containers.filter((c) => !c || !named.has(memberOf(c, "class_name"))).map((c) => (c && memberOf(c, "class_name")) || "(unnamed)");
    const bare = [...named].filter((n) => !containers.some((c) => c && memberOf(c, "class_name") === n));
    if (stray.length || bare.length)
      die("CONTAINER_UNDESCRIBED",
        `${member}'s wrangler.jsonc \`containers\` and its marker's classes disagree`
        + `${stray.length ? `: the config names ${stray.join(", ")}, which the marker states no image for` : ""}`
        + `${bare.length ? `${stray.length ? ";" : ":"} the marker's ${bare.join(", ")} has no container in the config` : ""}.`,
        "Each class deploys behind its own container, named by its class_name in both files.");
  }
  for (const i of images) console.log(`image    : ${MULTI ? `${i.class_name} ` : ""}${i.reference}`);
}

/* PRE-FLIGHT: every service target must EXIST, checked before the upload rather
   than discovered as Cloudflare's 10143. This is D-292 turned from a note into a
   guard: the refusal names the missing worker and what to do, instead of a
   vendor error code the reader has to decode. */
const TOKEN = process.env.CF_TOKEN || process.env.CLOUDFLARE_API_TOKEN;
if (!TOKEN) die("NO_TOKEN", "CF_TOKEN / CLOUDFLARE_API_TOKEN is not set.", "It lives in .env; do not print it.");

/** @param {JsonValue | undefined} slug @returns {Promise<boolean>} */
async function scriptExists(slug) {
  const r = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${cfg.account_id}/workers/scripts/${slug}/settings`,
    { headers: { authorization: `Bearer ${TOKEN}` } });
  if (r.status === 404) return false;
  if (!r.ok) throw new Error(`checking ${slug}: http ${r.status}`);
  return true;
}

for (const svc of services) {
  let ok;
  try { ok = await scriptExists(svc.service); }
  catch (e) { die("PREFLIGHT_UNREADABLE", `could not check whether "${svc.service}" exists.`, String(e.message)); }
  if (!ok) {
    die("BINDING_TARGET_MISSING",
      `binding ${svc.binding} points at "${svc.service}", which does not exist in this account.`,
      svc.service === instance
        ? `The instance "${instance}" is not deployed. Deploy the plane first —\n` +
          "a fleet member binds to a plane that is already there."
        : `That name was left as written because it is not the phantom "${PHANTOM}".\n` +
          "Either it is a typo, or that worker has to be deployed first.");
  }
  console.log(`preflight: ${svc.service} exists`);
}

/* R26: THE TOKEN MUST REACH CONTAINERS, asked of the account before anything is pulled, pushed or deployed. A deploy
   that found out at `wrangler containers push` would have half-applied nothing and said nothing useful; 0.80.0's
   cut met it as wrangler's bare "Authentication error" (K1705 (3)). */
if (CONTAINER) {
  /** @type {(why: string) => never} */
  const unreachable = (why) => die("CONTAINERS_UNREACHABLE",
    `the token cannot reach Containers in account ${cfg.account_id} (${why}).`,
    "The account's API token lacks Containers access: it needs the Containers edit permission\n"
    + "(`containers.write`) on this account, and the account needs Workers Paid. Nothing was pushed or deployed.");
  let r;
  try {
    r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.account_id}/containers/applications`,
      { headers: { authorization: `Bearer ${TOKEN}` } });
  } catch (e) { unreachable(`no answer: ${e.message}`); }
  if (!r.ok) unreachable(`http ${r.status}`);
  console.log(`preflight: Containers reachable in ${cfg.account_id}`);
}

/* R40: what this step deploys and where it can return to: the bytes now deployed under the member's name. */
if (TEST) {
  const name = cfg.name || member;
  const artifact = marker.bundle && marker.bundle.outfile;
  const artifactBytes = artifact && existsSync(join(memberDir, artifact)) ? readFileSync(join(memberDir, artifact)) : null;
  console.log(`test deploy: ${member} to ${instance} from ${artifact || "(no bundle)"} sha256 ${artifactBytes ? createHash("sha256").update(artifactBytes).digest("hex") : "(absent)"}`
    + " (a branch's built artifact: no release/ signature is read)");
  let was = null;
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.account_id}/workers/scripts/${name}`,
      { headers: { authorization: `Bearer ${TOKEN}`, accept: "application/javascript+module" } });
    if (r.ok) {
      const ct = r.headers.get("content-type") || "", body = Buffer.from(await r.arrayBuffer());
      /** @type {Buffer | null} */
      let script = body;
      const mp = /multipart/i.test(ct) ? /boundary=(.+)$/i.exec(ct) : null;
      if (/multipart/i.test(ct)) {
        script = null;
        if (mp) {
          const part = body.toString("binary").split("--" + String(mp[1]).replace(/"/g, "")).filter((p) => /\.mjs/.test(p))[0];
          if (part) script = Buffer.from(part.slice(part.indexOf("\r\n\r\n") + 4).replace(/\r\n$/, ""), "binary");
        }
      }
      if (script) was = createHash("sha256").update(script).digest("hex");
    }
  } catch { /* unreadable is not a target */ }
  console.log(was
    ? `rollback : ${name} was ${was.slice(0, 16)}\u2026 \u2014 deploy those bytes again to return to it`
    : `rollback : ${name} is not deployed in ${cfg.account_id} (or is unreadable); delete the script to return to none`);
}

if (DRY) { console.log(`\n--dry-run: nothing was ${CONTAINER ? "pushed or " : ""}deployed.`); process.exit(0); }

/* Wrangler is a devDependency of `bio-plane` ONLY — no fleet member installs
   it, and none should: a second copy is a second version to drift. So the
   binary is resolved by PATH rather than by `npx`, which searches the CWD's
   own node_modules and fails from a member directory with
   "npx canceled due to missing packages" (measured 2026-09-10, this tool's
   first real run). The CWD still has to be the member's directory so wrangler
   resolves `main` and the module graph from there. */
const wrangler = join(ROOT, "bio-plane", "node_modules", ".bin", "wrangler");

/* R26: THE PROJECT'S OWN COPY OF THE IMAGE, pushed to Cloudflare's registry. The image is pulled BY DIGEST and tagged
   by its digest, so what is pushed is exactly the image the marker names and a re-run pushes the same tag. A failed
   step exits with its own status, and nothing is deployed after it. */
/* A class's name in lower case, for its tag. The marker states it (bundler's `ContainerClass` holds it unchecked); a
   name that is no text fails here exactly as calling its `toLowerCase` always did. */
/** @param {unknown} name @returns {string} */
const lowerOf = (name) => {
  if (typeof name === "string") return name.toLowerCase();
  throw new TypeError(name === null || name === undefined
    ? `Cannot read properties of ${name} (reading 'toLowerCase')` : "img.class_name.toLowerCase is not a function");
};
if (CONTAINER) {
  /** @type {Map<unknown, string>} */
  const pushedOf = new Map();
  for (const img of images) {
    const short = img.digest.slice("sha256:".length, "sha256:".length + 12);
    /* One class keeps the member's own name; several are told apart by class (a tag is lower case). */
    const tag = `${MULTI ? `${member}-${lowerOf(img.class_name)}` : member}:${short}`;
    /** @type {Array<[string, string[], string]>} */
    const steps = [
      ["docker", ["pull", img.reference], `pull ${img.reference}`],
      ["docker", ["tag", img.reference, tag], `tag it ${tag}`],
      [wrangler, ["containers", "push", tag], `push ${tag} to Cloudflare's registry`],
    ];
    for (const [cmd, args, what] of steps) {
      console.log(`\ncontainer: ${what}`);
      /* The account as the child's environment carries it: Node writes each value as `${value}`. */
      try {
        execFileSync(cmd, args, { cwd: memberDir, stdio: "inherit",
          env: { ...process.env, CLOUDFLARE_API_TOKEN: TOKEN, CLOUDFLARE_ACCOUNT_ID: `${cfg.account_id}` } });
      }
      catch (e) {
        console.error(`\ncontainer: ${what} FAILED: ${e.message}`);
        console.error("Nothing was deployed.");
        process.exit(Number.isInteger(e.status) && e.status !== 0 ? e.status : 1);
      }
    }
    pushedOf.set(img.class_name, `registry.cloudflare.com/${cfg.account_id}/${tag}`);
  }
  const only = images.length === 1 ? pushedOf.get(images[0]?.class_name) : null;
  /* Every class's copy was pushed above, and each entry names one (a stray was refused), so no image is undefined. */
  /** @type {JsonArray} */
  const generated = [];
  for (const c of containers) {
    /* `{ ...c, image }`: a fresh copy of the entry, its `image` replaced in place or added last. */
    const entry = spreadOf(c);
    entry.image = (MULTI ? pushedOf.get(memberOf(c, "class_name")) : only) ?? null;
    generated.push(entry);
  }
  cfg.containers = generated;
  for (const c of generated)
    console.log(`container: the generated config deploys ${MULTI ? `${memberOf(c, "class_name")} ` : ""}${memberOf(c, "image")}`);
}

/* The generated config is a TEMP FILE beside the member's own, so wrangler
   resolves `main` relative to the same directory. The tracked config is never
   written to — hardcoding the instance into it is the defect inverted. */
const genPath = join(memberDir, ".wrangler.deploy.generated.json");
let status = 1;   /* wrangler's own exit status on failure (R20), 1 when it gave none */
try {
  writeFileSync(genPath, JSON.stringify(cfg, null, 2) + "\n");
  console.log(`\ngenerated: ${member}/.wrangler.deploy.generated.json (temporary)`);
  if (!existsSync(wrangler)) {
    throw new Error(`wrangler not found at ${wrangler} — run npm ci in bio-plane/ first ` +
      "(a fresh worktree has no node_modules; CLAUDE.md's measured trap).");
  }
  execFileSync(wrangler, ["deploy", "-c", genPath],
    { cwd: memberDir, stdio: "inherit", env: { ...process.env, CLOUDFLARE_API_TOKEN: TOKEN } });
  status = 0;
} catch (e) {
  if (Number.isInteger(e.status) && e.status !== 0) status = e.status;
  console.error(`\nwrangler deploy FAILED: ${e.message}`);
} finally {
  rmSync(genPath, { force: true });
  console.log("generated config removed");
}
if (status !== 0) process.exit(status);

/* A DEPLOY VERIFIED IS NOT A BUILD SERVING (CLAUDE.md, D-108). deploy.mjs waits
   for /version and so does this — the fleet members answer the same shape. */
/** The account's workers.dev subdomain as Cloudflare's answer names it, or null. @returns {Promise<unknown>} */
async function subdomain() {
  try {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cfg.account_id}/workers/subdomain`,
      { headers: { authorization: `Bearer ${TOKEN}` } });
    if (!r.ok) return null;
    const j = await r.json();
    if (j === null || typeof j !== "object" || !("success" in j) || !j.success) return null;
    const result = "result" in j ? j.result : undefined;
    return (result !== null && typeof result === "object" && "subdomain" in result ? result.subdomain : undefined) ?? null;
  } catch { return null; }
}

const want = String(memberOf(cfg.vars, "VERSION") ?? "");
const sub = await subdomain();
if (!sub || !want) {
  console.log("rollout: cannot confirm what is SERVING (no subdomain or no declared VERSION).");
  console.log("         The deploy reported success. Do not measure behaviour yet.");
  process.exit(0);
}
const url = `https://${member}.${sub}.workers.dev/version`;
const t0 = Date.now();
for (let attempt = 1; attempt <= 15; attempt++) {
  /** @type {unknown} */
  let seen = null;
  try {
    const r = await fetch(url, { cache: "no-store" });
    if (r.ok) {
      const j = await r.json().catch(() => null);
      seen = (j !== null && typeof j === "object" && "version" in j ? j.version : undefined) ?? null;
    }
  } catch { /* mid-rollout a request can simply fail; that is not an answer */ }
  if (seen === want) {
    console.log(`rollout: ${member} serving ${want} after ${Math.round((Date.now() - t0) / 1000)}s`);
    process.exit(0);
  }
  if (attempt === 1) console.log(`rollout: serving ${seen ?? "(no answer)"}, waiting for ${want}…`);
  await new Promise((s) => setTimeout(s, 4000));
}
console.log(`\n  !! ROLLOUT NOT CONFIRMED after 60s: ${url} does not answer ${want}.`);
console.log("  !! The deploy succeeded; this is about which build is answering. Do not measure yet.");
process.exit(0);
