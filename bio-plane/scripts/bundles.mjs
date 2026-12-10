#!/usr/bin/env node
/* bundles.mjs — BUILD EVERY BUNDLE AFRESH FROM THE CHECKOUT, INTO ITS MEMBER'S OWN `dist/`, AND SAY WHAT IT BUILT.
 *
 * R46 (ARCH's decision "Committed built files", 22 Nov 2026). A bundle is no longer a committed file that can go
 * stale: each member's `dist/` holds what its own build wrote from this checkout, and this command, the fleet's one
 * build command, builds EVERY guarded bundle, the plane's included, whenever a test, a deployment or a release needs
 * them. No step here reads, compares with or copies a committed bundle: there is no "stale" to survey and no
 * "rebuilt only when the bytes moved", because nothing is compared with what was there before.
 *
 * M0-178, 2026-09-24, still holds, one step on. **The measured failure it closed:** one `bio-plane/src/` edit
 * stales THREE bundles (`pdf-worker` and `ocr-worker` read the plane's sources), and a worker who rebuilt one met
 * the next at the next gate. **THE ANSWER IS STILL NOT A LIST.** The command DERIVES the set it builds, never from a
 * list kept here:
 *
 *   - `discoverMembers` — the fleet's members, by their own `fleet-member.json` marker (D-117), plus `planeMember`
 *     for the plane, which is DELIBERATELY not a marker member (FL-10) and is therefore the one entry that must be
 *     named. It is named through the library's own exported descriptor, not re-declared.
 *   - and it builds ALL of them, so no edit can leave one behind.
 *
 * **HOW IT BUILDS: `npm run build` IN THE MEMBER'S OWN DIRECTORY**, never `writeMember` from here: the decision
 * says the bundle is built by its own module's build script, and a member may have a PRE-STEP a direct call would
 * skip (`ocr-worker`'s build regenerates `src/tesslib.mjs` from its vendor). `package.json`'s `build` script is the
 * ONE expression of how a member is built; this command chooses WHICH (every one), never HOW.
 *
 * **A BUILD IS BELIEVED ONLY WHEN IT WROTE.** A build that exits 0 having written no bundle (its `dist/` file not
 * written since the command started it) has built nothing, and is named as a build that failed, never read as a
 * bundle: what is in `dist/` then is not this checkout's build. After the builds the fresh output is SURVEYED by the
 * dependency-free arm (`verifyStatic`: the artifact is the one its manifest describes, the manifest's inputs are the
 * tree's, and nothing is left a one-part upload cannot resolve), and every finding is named.
 *
 * `--check` writes nothing: it builds every guarded bundle twice in memory (`buildMember`, `write: false`) and exits
 * 1 when one does not build, when two builds of it from this checkout differ, or when it imports what a one-part
 * upload cannot resolve; 0 otherwise.
 *
 * ---- WHAT IT CANNOT SEE ------------------------------------------------------
 *
 *   - A VENDORED input that is not installed: the build that needs it fails, and is named as failed.
 *   - Anything outside a member's marker. A bundle nobody declares is a bundle this command does not know exists,
 *     which is why the members are DISCOVERED and why `fleetbundles.test.mjs` floors the count.
 *
 * NEGATIVE CONTROL: driven by the R21 tests, `bio-plane/test/m/bundler/release.test.mjs` (a build that fails, a build
 * that writes nothing), and by `fleetbundles.test.mjs`' R46 arms (two builds from one checkout give the same bytes).
 *
 * From the repository root (bundler R21, R46; moved from the old process's `tools/` in T19):
 *   node bio-plane/scripts/bundles.mjs              build every guarded bundle afresh into its dist/, say what it built
 *   node bio-plane/scripts/bundles.mjs --check      build each twice in memory; write nothing; 0 all build alike, 1 not
 *   node bio-plane/scripts/bundles.mjs --install-dirs
 *                    print, one per line, each directory whose `npm ci` a fresh build needs, the plane's first
 *                    (run after the plane's own `npm ci`): the release-sign workflow's install list (R30, R22)
 *   node bio-plane/scripts/bundles.mjs --containers
 *                    list each container member's classes whose image is not provably built from the code now in the
 *                    tree (R37), as `STALE <member> <class>` (or UNRECORDED, UNREAD); writes nothing; 0 none, 1 any.
 *                    The release workflow builds exactly these images (R36)
 *   node bio-plane/scripts/bundles.mjs --record-image <member> <class> <digest>
 *                    R36's recording half, run by the workflow after it has built and pushed the image: writes the
 *                    digest the build produced and the files it was built from into the member's fleet-member.json,
 *                    and the digest into the image its wrangler.jsonc container block names, both or neither
 *
 * HOW THE IMAGE BUILD AND THIS MODULE MEET (R36, R37; rulings-active §4, K1898). The image is built by the GitHub
 * workflow `container-images.yml`, never in a session or by this module. The workflow asks `--containers` which images
 * the code has outrun, builds and pushes those, and gives each class's digest to `--record-image`; the release
 * assembly (`release-assemble.mjs`) then refuses `[CONTAINER_IMAGE_STALE]` for any class still outrun.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
/** @import { FleetMember } from './fleet-bundle.mjs' */

/** The sha256 and size of a member's artifact and the sha256 of its manifest, `null` where the file is absent.
 *  @typedef {{artifact: string | null, bytes: number | null, manifest: string | null}} ArtifactState */
/** One freshly built bundle as the dependency-free arm found it.
 *  @typedef {{name: string, dir: string, member: FleetMember, findings: string[], stale: boolean}} SurveyRow */

/* The library needs `esbuild` from `bio-plane/node_modules` (its header says
   why), so it is imported LAZILY and its absence is NAMED: a fresh checkout
   with no install would otherwise fail here with a bare ERR_MODULE_NOT_FOUND for
   a package the reader never asked for. */
export async function library() {
  try {
    return await import("./fleet-bundle.mjs");
  } catch (e) {
    const err = new Error(
      "bundles: the fleet bundle library could not be loaded — " + e.message
      + "\nbundles: it resolves `esbuild` from bio-plane/node_modules. Run `npm ci` in bio-plane/.");
    err.cause = e;
    throw err;
  }
}

/** @param {Buffer} buf @returns {string} */
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
/** @param {string} p @returns {Buffer | null} */
const readOrNull = (p) => { try { return readFileSync(p); } catch { return null; } };

/** The sha256 and size of what a build just wrote: the member's artifact and its manifest, `null` where absent. Read
 *  only AFTER this command's own build of the member has written them (R46), never as a before-state.
 *  @param {FleetMember} member @returns {ArtifactState} */
export function artifactState(member) {
  const b = member.bundle;
  const a = b ? readOrNull(join(member.abs, b.outfile)) : null;
  const m = b ? readOrNull(join(member.abs, b.manifest)) : null;
  return { artifact: a ? sha(a) : null, bytes: a ? a.length : null, manifest: m ? sha(m) : null };
}

/** When a file was last written (milliseconds, with the file system's fraction), or null when it is absent: whether a build WROTE is read from this,
 *  never from the bytes that were there before (R46). @param {string} p @returns {number | null} */
const writtenAt = (p) => { try { return statSync(p).mtimeMs; } catch { return null; } };

/** Every bundle the fleet declares, the plane included: each member the guard covers, and the plane.
 *
 *  `plane` is a PARAMETER rather than a probe for the plane's files, because a
 *  probe would drop the plane SILENTLY on the day its entry moved — and the
 *  plane going quietly missing from this set is the exact defect the command
 *  exists for. The CLI always passes `true`; only a suite driving a synthetic
 *  repository root passes `false`, and it says so where it does.
 *  @param {string | null} [repoRoot] @param {{plane?: boolean}} [options] @returns {Promise<FleetMember[]>} */
export async function guardedBundles(repoRoot, { plane = true } = {}) {
  const lib = await library();
  const root = repoRoot || lib.REPO_ROOT;
  /* A container member with no Worker bundle (R24) has no bundle to build; `run` names it as listed, not guarded. */
  const all = [...lib.discoverMembers(root).filter(lib.isGuarded), ...(plane ? [lib.planeMember(root)] : [])];
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

/** The members discovery lists that the bundle guard does not cover (R24).
 *  @param {string | null} [repoRoot] @returns {Promise<FleetMember[]>} */
export async function unguardedMembers(repoRoot) {
  const lib = await library();
  return lib.discoverMembers(repoRoot || lib.REPO_ROOT).filter((m) => !lib.isGuarded(m));
}

/** Ask the dependency-free arm of the gate about each bundle THIS COMMAND HAS JUST BUILT (R46): `run` calls it only
 *  over members whose build wrote, so what it reads in `dist/` is this checkout's build, never a committed one.
 *  @param {FleetMember[]} members @returns {Promise<SurveyRow[]>} */
export async function survey(members) {
  const lib = await library();
  return members.map((m) => {
    const { findings } = m.bundle ? lib.verifyStatic(m) : { findings: [`${m.name}: declares no \`bundle\` block in fleet-member.json, so there is no artifact to build.`] };
    return { name: m.name, dir: m.dir, member: m, findings, stale: findings.length > 0 };
  });
}

/** Run the member's OWN build. Returns its exit status and its output, both
 *  read from the process rather than from a wrapper (a `&&` chain reports the
 *  wrapper's status, which is how a killed test run reads green).
 *  @param {FleetMember} member @param {{log?: typeof console.log}} [options]
 *  @returns {{status: number | null, error: string | null, out: string}} */
export function rebuildMember(member, { log = console.log } = {}) {
  const r = spawnSync("npm", ["run", "build"], { cwd: member.abs, encoding: "utf8" });
  const out = [r.stdout || "", r.stderr || ""].join("").trimEnd();
  if (out) for (const line of out.split("\n")) log(`         | ${line}`);
  return { status: r.status, error: r.error ? r.error.message : null, out };
}

/** The first line of a caught error's message. @param {unknown} e @returns {string} */
const firstLine = (e) => String(e instanceof Error ? e.message : e).split("\n")[0] ?? "";

/** R46, `--check`: build every bundle twice in memory from this checkout, writing nothing; 1 when one does not build,
 *  when its two builds differ, or when it imports what a one-part upload cannot resolve, 0 otherwise.
 *  @param {FleetMember[]} members @param {typeof console.log} log @returns {Promise<number>} */
async function checkBuilds(members, log) {
  const lib = await library();
  /** @type {Array<{name: string, why: string}>} */
  const bad = [];
  for (const listed of members) {
    const bundle = listed.bundle;
    if (!bundle) { bad.push({ name: listed.name, why: "declares no `bundle` block, so there is nothing to build" }); continue; }
    const m = { ...listed, bundle };
    /** @type {Array<{bytes: Buffer, sha256: string}>} */
    const twice = [];
    try { for (let i = 0; i < 2; i++) twice.push(await lib.buildMember(m, { write: false })); }
    catch (e) { bad.push({ name: m.name, why: `a fresh build of ${bundle.entry} failed here: ${firstLine(e)}` }); continue; }
    const [one, two] = twice;
    if (!one || !two) continue;   /* never: both builds ran, or the catch above named the member */
    if (Buffer.compare(one.bytes, two.bytes) !== 0) {
      bad.push({ name: m.name, why: `two builds from this checkout differ (sha256 ${one.sha256} and ${two.sha256})` });
      continue;
    }
    const left = lib.unresolvableSpecifiers(one.bytes.toString("utf8"), bundle.external || lib.DEFAULT_EXTERNAL);
    if (left.length) { bad.push({ name: m.name, why: `its build still imports ${left.join(", ")}, which a one-part upload cannot resolve` }); continue; }
    log(`bundles: ${m.name} — builds ${bundle.outfile} ${one.bytes.length} B, sha256 ${one.sha256}; a second build gives the same bytes`);
  }
  for (const b of bad) log(`         ! ${b.name}: ${b.why}`);
  log(`bundles: --check, nothing written: ${members.length - bad.length} of ${members.length} bundle(s) build alike twice from this checkout`
    + `${bad.length ? `, ${bad.length} do not (${bad.map((b) => b.name).join(", ")})` : ""}`);
  return bad.length ? 1 : 0;
}

/** R46: build every guarded bundle afresh into its member's own `dist/`, each by its own `npm run build` (or, with
 *  `check`, build each twice in memory and write nothing); the exit status.
 *  @param {{repoRoot?: string | null, check?: boolean, plane?: boolean, log?: typeof console.log}} [options] @returns {Promise<number>} */
export async function run({ repoRoot = null, check = false, plane = true, log = console.log } = {}) {
  const members = await guardedBundles(repoRoot, { plane });
  log(`bundles: ${members.length} guarded bundle(s) — ${members.map((m) => m.name).join(", ")}`);
  const listed = await unguardedMembers(repoRoot);
  if (listed.length)
    log(`bundles: ${listed.length} container member(s) listed, not bundle-guarded (no Worker bundle) — `
      + listed.map((m) => m.name).join(", "));
  if (check) return checkBuilds(members, log);

  /* Build, and MEASURE that the build wrote: a build command that exits 0 having written no bundle has built
     nothing, and what `dist/` then holds is not this checkout's build. */
  /** @type {FleetMember[]} */
  const built = [];
  /** @type {Array<{name: string, why: string}>} */
  const failed = [];
  for (const m of members) {
    const bundle = m.bundle;
    if (!bundle) { failed.push({ name: m.name, why: "declares no `bundle` block, so no build step of its own" }); continue; }
    const files = [bundle.outfile, bundle.manifest];
    const was = files.map((f) => writtenAt(join(m.abs, f)));
    log(`bundles: building ${m.name} (npm run build in ${m.dir}/)`);
    const res = rebuildMember(m, { log });
    if (res.status !== 0) { failed.push({ name: m.name, why: `its build exited ${res.status}${res.error ? ` (${res.error})` : ""}` }); continue; }
    const unwritten = files.filter((f, i) => { const now = writtenAt(join(m.abs, f)); return now === null || now === was[i]; });
    if (unwritten.length) {
      failed.push({ name: m.name, why: `its build exited 0 and did not write ${unwritten.join(" or ")}` });
      continue;
    }
    const state = artifactState(m);
    built.push(m);
    log(`bundles: ${m.name} — BUILT ${bundle.outfile} ${state.bytes} B — artifact sha256 ${state.artifact}`);
  }

  /* THE POSITIVE ARTIFACT: what each build wrote is READ and surveyed. The build's own exit status is not the
     evidence; a bundle its own manifest describes, built from the tree as it stands, is. */
  const after = await survey(built);
  const left = after.filter((r) => r.stale);
  for (const r of left) for (const f of r.findings) log(`         ! ${f}`);

  log(`bundles: ${built.length} built afresh${built.length ? ` (${built.map((m) => m.name).join(", ")})` : ""}`
    + `, ${left.length} with findings${left.length ? ` (${left.map((r) => r.name).join(", ")})` : ""}`
    + `${failed.length ? `, ${failed.length} could not be built (${failed.map((f) => `${f.name}: ${f.why}`).join("; ")})` : ""}`);
  return left.length || failed.length ? 1 : 0;
}

/** R30's second step: the directories, besides the plane's, a checkout must `npm ci` in before a release can be
 *  assembled — each guarded bundle's member that has a `package-lock.json` (its vendored inputs are what a fresh
 *  build reads, R46), repository-relative, the plane first, then in discovery's order. Derived from discovery
 *  (R1), never listed by hand in the workflow. The library needs the plane's own install (esbuild), so the plane's
 *  `npm ci` comes first.
 *  @param {string | null} [repoRoot] @returns {Promise<string[]>} */
export async function installDirs(repoRoot = null) {
  const lib = await library();
  const root = repoRoot || lib.REPO_ROOT;
  return ["bio-plane", ...lib.discoverMembers(root).filter((m) => m.bundle && existsSync(join(m.abs, "package-lock.json")))
    .map((m) => m.dir)];
}

/** R37: the state of every container member's classes, one line each for those not current, and the exit status:
 *  0 when every image is provably built from the code now in the tree, 1 otherwise. Writes nothing.
 *  @param {{repoRoot?: string | null, log?: typeof console.log}} [options] @returns {Promise<number>} */
export async function containerImages({ repoRoot = null, log = console.log } = {}) {
  const lib = await library();
  let bad = 0, classes = 0;
  for (const m of lib.discoverMembers(repoRoot || lib.REPO_ROOT).filter((x) => lib.isContainer(x))) {
    for (const st of lib.containerImageStates(m)) {
      classes++;
      if (st.state === "current") continue;
      bad++;
      log(`${st.state.toUpperCase()} ${m.name} ${st.class_name} — ${st.why}`);
    }
  }
  log(`containers: ${classes - bad} of ${classes} image(s) provably built from the code now in the tree`);
  return bad ? 1 : 0;
}

/** R36: record the digest the workflow's build produced for one class. Returns the exit status; a refusal prints
 *  `REFUSED [CODE]: …` and writes nothing.
 *  @param {string | undefined} memberName
 *  @param className its kind left unstated: the command line can hand it absent, and `recordContainerDigest` states
 *  it takes text
 *  @param {unknown} digest
 *  @param {{repoRoot?: string | null, log?: typeof console.log, err?: typeof console.error}} [options] @returns {Promise<number>} */
export async function recordImage(memberName, className, digest, { repoRoot = null, log = console.log, err = console.error } = {}) {
  const lib = await library();
  const member = lib.discoverMembers(repoRoot || lib.REPO_ROOT).find((m) => m.name === memberName);
  const r = member ? lib.recordContainerDigest(member, className, digest)
    : { refused: "CONTAINER_UNDESCRIBED", message: `${JSON.stringify(memberName)} is not a fleet member` };
  /* A refusal always names its code, so `refused` is present exactly when it is not empty. */
  if (r.refused !== undefined) { err(`REFUSED [${r.refused}]: ${r.message}`); return 1; }
  log(`recorded: ${memberName} ${className} ${digest} — ${r.files.join(", ")}`);
  return 0;
}

/* Run as a command, never when IMPORTED — compared as RESOLVED PATHS rather than
   by a filename suffix, which an importing test file (`bundles.test.mjs`, retired)
   satisfied on some spellings, and which is how a module that exits the importing
   process gets written. */
const INVOKED = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (INVOKED && process.argv.includes("--install-dirs")) {
  for (const d of await installDirs()) console.log(d);
  process.exit(0);
}
if (INVOKED && process.argv.includes("--containers")) process.exit(await containerImages());
if (INVOKED && process.argv.includes("--record-image")) {
  const [member, cls, digest] = process.argv.slice(process.argv.indexOf("--record-image") + 1);
  process.exit(await recordImage(member, cls, digest));
}
if (INVOKED) {
  const check = process.argv.includes("--check");
  process.exit(await run({ check }));
}
