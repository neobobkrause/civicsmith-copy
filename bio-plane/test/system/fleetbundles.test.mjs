/* NEGATIVE CONTROL: DECLARED HERE, RUN BY `test/fleetbundles.control.mjs` — deliberately NOT a `.test.mjs`, because it EDITS REAL SOURCES while it runs and neither `node --test` over `test/system/` nor the fleet walk must discover it (PL-3/PL-4/PL-11's precedent). THE HARNESS LIVES INSIDE THIS WORKTREE and never in a shared scratchpad, which a concurrent worker overwrote between ARM and RESTORE once already (PL-10). Every arm is armed ALONE, every restore is verified BY sha256 AND BY CONTENT (`cmp`), and every arm names what MUST fail AND what MUST NOT. ALL SIX ARMS RUN 2026-09-10 IN WORKTREE agent-abe10acbf93247266; baseline recorded at each arm.
   **BASELINE 43 pass / 0 fail, exit 0** (read from the process's own status, never a pipeline's), before each arm.
   (1) **THE ARM THIS ITEM EXISTS FOR — A SOURCE MOVES AND THE ARTIFACT DOES NOT.** Append one export to `agent-worker/src/harness.mjs` and do NOT rebuild -> **42 pass, 1 FAIL, exit 1**, naming `agent-worker`, naming `src/harness.mjs`, and saying STALE BUNDLE. pdf-worker held. **DECLARED WRONG FIRST AND CORRECTED INTO SOMETHING STRONGER RATHER THAN SMOOTHED, and this is the most useful thing the control found:** it was declared to fail from BOTH arms and the BYTE-IDENTITY ARM STAYED GREEN, because `harness.mjs` is a NON-ENTRY module and **esbuild TREE-SHAKES an unused export out of one** — the bundle really was byte-identical to a fresh build of the changed source. **So byte-identity alone would have PASSED a real source change**, and the dependency-free input-hash arm is the load-bearing one rather than a fallback for machines that cannot build. Arm (1b) is the pair that proves the other half.
   (1b) **THE SAME CHANGE ON THE ENTRY.** Append one export to `agent-worker/src/index.mjs` -> **39 pass, 4 FAIL, exit 1**: the input-hash arm AND the byte-identity arm AND the manifest-sha arm, because an ENTRY's exports are not tree-shaken. pdf-worker held.
   (2) **THE SAME ARM ON `pdf-worker` SPECIFICALLY**, because it is the member that was ALREADY missing this guard and a one-member fix would pass arm (1) while leaving it open. Append one export to `pdf-worker/src/index.mjs` -> **39 pass, 4 FAIL, exit 1**, naming `pdf-worker` and `src/index.mjs`; agent-worker held.
   (2, SECOND VARIANT — `2-noinstall`) **THE SAME ARM WITH `pdf-worker/node_modules` RENAMED AWAY**, which is a FRESH CHECKOUT's condition and the one that matters -> **36 pass, 1 FAIL, exit 1**. The byte-identity arm SKIPPED BY NAME (`SKIP  pdf-worker: byte-identity not runnable here`) and **the dependency-free input-hash arm STILL FAILED**, naming `pdf-worker` and `src/index.mjs`; `agent-worker`'s byte-identity arm still RAN, as declared. A guard that skips on the machine where it matters is not a guard.
   (2b) **THE CROSS-TREE ARM, and it is the one nobody would have looked for.** THREE of `pdf-worker`'s six build inputs are the PLANE's (`../bio-plane/src/pdfstructure.mjs`, `subresources.mjs`, `cpu.mjs`). Append one export to `bio-plane/src/pdfstructure.mjs` -> **42 pass, 1 FAIL, exit 1**, naming `pdf-worker` and `../bio-plane/src/pdfstructure.mjs`; `agent-worker` held, as declared, because it does not import the plane. A change to the plane stales a fleet member's artifact, from a directory whose author has no reason to think about `pdf-worker`.
   (3) **THE ARTIFACT ITSELF EDITED.** Append one line to `agent-worker/dist/agent-worker.bundled.mjs` -> **40 pass, 3 FAIL, exit 1**, naming the manifest mismatch (`does not match its own manifest`) and failing byte-identity; pdf-worker held. The manifest is not a second opinion about the artifact; it is a hash OF it.
   (4) **THE GUARD DELETED.** Remove the `bundle` block from `pdf-worker/fleet-member.json` -> **30 pass, 5 FAIL, exit 1**, naming `pdf-worker: declares no `bundle` block`. **TWO GATES FIRED OVER ONE ARM and both are recorded rather than claimed as one:** the per-member naming AND the GUARDED FLOOR. Discovery is the only evidence, so a member that stops declaring itself must not stop existing (VF-3's lesson, one file over).
   ---- FL-10's ARMS (D-298: the plane's own bundle gets the guard), RUN 2026-09-10 IN WORKTREE bio-worktrees/FLEET, APPENDED — no FL-9 arm edited. **BASELINE 56 pass / 0 fail, exit 0** before each arm.
   (6) **FL-10's OWN ARM, AND THE TREE-SHAKE PAIR IN ONE** — append one export to `bio-plane/src/pdfstructure.mjs` (NON-entry) and rebuild nothing -> **54 pass, 2 FAIL, exit 1**: bio-plane's input-hash arm naming `src/pdfstructure.mjs` AND pdf-worker's cross-tree arm naming `../bio-plane/src/pdfstructure.mjs` — the SAME plane edit stales BOTH committed artifacts by name. **The plane's BYTE arm stayed GREEN, as declared: esbuild tree-shakes the unused export, so byte-identity alone would have passed this real source change** — FL-9's measurement holding on the plane, which is FL-10's NC (2) satisfied by measurement rather than assertion. agent-worker held.
   (6b) **THE SAME CHANGE ON THE PLANE'S ENTRY** (`src/index.mjs`, exports not tree-shaken) -> **52 pass, 4 FAIL, exit 1**: input-hash, byte-identity, the manifest-sha arm, AND the comment-only sensitivity assertion — the fourth is the same change seen by the sensitivity probe, not a second cause. Both members held.
   (8) **OVER-STRICTNESS, PLANE HALF** — a legitimate `npm run build` of the unchanged plane must leave the tree byte-identical (`git status --porcelain` empty; run after the commit, like (5a)) and the suite green at the baseline figure.
   (5) **OVER-STRICTNESS, and these must all PASS.** [(b) and (c) RETIRED in T20 with `tools/` and `scripts/coverage.mjs`, which they read; the driver runs (a) alone — see its header.] (a) Rebuild BOTH members from unchanged sources — a legitimately rebuilt, byte-identical bundle must still pass and the tree must be UNCHANGED afterwards (`git status --porcelain` empty). **RUN AFTER THE COMMIT, deliberately: the tree-unchanged half is only a statement about a clean tree.** (b) A docs-only change must not fail the build — this suite must be OUTSIDE the doc-facing set `tools/gates.mjs` derives, READ OFF `gates.mjs --explain` since M0-152 (see M0-152's line below; the restatement this sentence described is superseded). (c) `node scripts/coverage.mjs --strict` exits 0, read from the process's own status.
   ---- M0-188's ARMS (the remedy a finding hands its reader), RUN 2026-09-24 IN THIS WORKTREE, APPENDED — no earlier arm edited. **BASELINE 96 pass / 0 fail, exit 0** before each arm; every restore verified by CONTENT and by sha256 at 31888 B.
   (10) **THE ROW'S OWN ARM — RESTORE ONE SITE'S PRE-M0-188 SENTENCE.** Put `Run \`npm run build\` in ${member.dir}/ and commit the artifact with the change.` back on the (b) input-hash finding, ALONE, leaving that finding's DIAGNOSIS half untouched -> **92 pass, 4 FAIL, exit 1**, and all four are (j): the behavioural `npm run build` arm, the behavioural at-least-four-name-`node tools/bundles.mjs` arm (3, not >= 4), the TOTAL over the guard's source (1, not 0), and the TOTAL's corpus floor (11, not >= 12). **Every DIAGNOSIS assertion HELD as declared** — (b) STALE BUNDLE, (d) the manifest mismatch, (g)/(h)/(i) the upload parts, every byte-identity arm: the remedy is the only thing that moved. The anchor is the remedy sentence PLUS the line above it, because the sentence alone occurs TWICE (here and in `verifyFresh`) and an anchor matching both would arm two sites. **THE ARM'S OWN PROBES WERE WRONG FIRST AND `m025-arm-anchor-witness.test.mjs` CAUGHT IT IN THE GATE — recorded, not smoothed:** they read the suite's output through `r.out.includes("FAIL  (b) and says it is a STALE BUNDLE")`, and that literal exists in NO candidate subject (the `FAIL  ` prefix is a runtime marking, not text in this file), so A4 fired at the D-276 class — a quote that could never match. The probes now select FAIL lines with the driver's own `failingLabels` helper and quote this suite's LABEL text, each occurring EXACTLY ONCE here, so the quote dies loudly if a label is ever changed in place. A control's probes are held to the rule the control exists to enforce.
   (10b) **OVER-STRICTNESS, A SPELLING THE ARM WAS NOT WRITTEN FOR** — the same site reworded around the SAME command (`Rebuild with \`node tools/bundles.mjs\` — it rebuilds every bundle this change staled — and commit the artifacts.`) -> **96 pass, 0 fail, exit 0**. **THIS ARM CAME BACK WRONG THE FIRST TIME AND IS RECORDED RATHER THAN SMOOTHED, and it is the most useful thing this control found:** (j)'s first draft SELECTED its corpus with a filter for the SENTENCE SHAPE of a remedy (`/\bRun \`|\band run \`/`), the reworded site fell OUT of that corpus, and a PASSING over-strictness arm went red at **95 pass, 1 FAIL** on the corpus floor. A filter of sentence shapes is the list-of-spellings defect one layer in from the defect this row exists to fix, so the filter was REMOVED: (j) now asserts over EVERY finding produced, which no rewording can move.
   (10c) **OVER-STRICTNESS, AND IT ASSERTS THE MATCHER'S DECLARED BLIND SPOT RATHER THAN PROMISING IT** — append a plain COMMENT to the guard naming `npm run build` unescaped -> **96 pass, 0 fail, exit 0**. The TOTAL arm's stated reach is the backtick-ESCAPED spelling inside a template literal, which is what a remedy looks like and what a comment is not; this arm is that sentence driven instead of asserted.
   ---- ARM 9 (FLEET #4 on BOB #29's diagnosis, 2026-09-23), APPENDED. **BASELINE 91 pass / 0 fail, exit 0.** (9) **THE INSTALL LAYOUT** — remove the `preserveSymlinks: true,` line from `optionsFor` in `scripts/fleet-bundle.mjs` and build through a SYMLINKED `pdf-worker/node_modules` (ambient in a worktree sharing another install; otherwise the harness parks the real directory and symlinks it) -> **84 pass, 7 FAIL, exit 1**: all four `… preserves symlinks …` recipe assertions, and pdf-worker's byte-identity, manifest-sha and comment-only assertions. agent-worker, ocr-worker and bio-plane byte arms held (none vendors from `node_modules`). Run on BOTH layouts, same tally; both restores verified by content and sha256. With the flag dropped on a REAL install (no symlink) the tally is **87 pass, 4 FAIL**, the four recipe assertions only, measured the same day: the byte arm cannot see the defect there, which is why they exist.
   ---- M0-152 (2026-09-25), arm 5(b) CORRECTED and two arms APPENDED beside it — no other arm edited. [All three RETIRED in T20 with `tools/gates.mjs`, their whole subject; the record below is of the runs as made.] **(5b) READ THE GATE, NOT A RESTATEMENT OF IT.** Until M0-152, (5b) decided "doc-facing?" itself, `includes(<the prose directory>)` over this suite and its driver read WHOLE, comments included — the rule as it stood before M0-143 made `gates.mjs` read every file as CODE (comments blanked by `walkfloor.mjs` `stripComments`) and follow the tools a suite names in code, so the arm and the gate disagreed the moment either file grew such a comment, and the arm never saw the edge rule. It now runs `gates.mjs --explain` and reads the derived line; `--explain` prints that line in EVERY class since M0-152 (it printed only for DOCS, so a code diff — this control's own — left nothing to read). **BASELINE (5b), clean tree at this commit: class TARGETED (the branch's own committed diff is code — the case the old DOCS-only printing left unreadable), doc-facing false; driver baseline 91 pass / 0 fail, arm 5 (a) tree UNCHANGED, (c) coverage exit 0.** (5b-comment) **THE ROW'S NEGATIVE CONTROL** — append a comment naming the prose directory to this suite -> class TARGETED, **the gate says false, the superseded whole-file read says true: they DISAGREE**, as declared. (5b-code) **OVER-LENIENCY** — append CODE whose string names it -> the gate says **true**, so the verdict is not false for free. **THE ENABLING CHANGE DISARMED** (`|| EXPLAIN` removed from `gates.mjs`, restored sha256- and cmp-identical at 106,257 B): (5b-comment) reads the gate's verdict **null** and `held: false`, and `gates.test.mjs` fails EXACTLY "M0-152: ...and `--explain` prints the SAME derived doc-facing set there" (125 pass, 1 FAIL).
   ---- RE-POINTED 2026-10-06 (BUNDLER #8, T34-6; N586): arm (1) now appends to `agent-harness/src/harness.mjs`, where T33's split moved agent-worker's harness (its own `src/harness.mjs` is a re-export file the build no longer reaches). Run alone on the T34 tree: **111 pass, 1 FAIL, exit 1**, naming `agent-worker` and `../agent-harness/src/harness.mjs` with STALE BUNDLE; the byte-identity arm held (tree-shaken, as declared above); restored by content and sha256.
/* R46 (ARCH's decision "Committed built files", 22 Nov 2026): THIS SUITE READS NO COMMITTED BUNDLE. Every bundle, the
   plane's and each member's, is built afresh from this checkout, in memory (`buildMember`, `write: false`), with the
   manifest its build would write (`manifestFrom`), and nothing is written. Where the suite compared a committed bundle
   with a fresh build it now proves that TWO BUILDS FROM ONE CHECKOUT GIVE THE SAME BYTES (and the same manifest); the
   R31 budget, the R39 bindings and the R2 ASCII checks read the freshly built bundles. The negative-control record
   above was taken against the committed-bundle guard: its arms (1) to (9) armed a committed artifact, or a source
   under one, and no longer apply as recorded; section 4's synthetic arms, which prove bundler's guard can fail, stand.
   ======================================================================== */
/* THE FLEET'S BUILD GATE (FL-9, BOB 2026-09-10, answering DIST's DELEGATION; R46).
 *
 * **EVERY BUNDLE IS BUILT FROM ITS SOURCE, AND A BUILD THAT DOES NOT REPRODUCE ITSELF FAILS INSTEAD OF SHIPPING.**
 *
 * WHY IT LIVES IN THE PLANE'S `test/` AND NOT IN A MEMBER'S. The old battery
 * (`battery.mjs`, deleted in T20) SKIPPED a fleet member's suites when that member
 * had no `node_modules` — loudly and by name, which is the right treatment for a
 * member's own suite and the wrong one for a guard. **A guard that skips is not a
 * guard.** This suite runs from the repository root whichever member is
 * installed: in the `regression` workflow's `node --test` over `bio-plane/test/system/`
 * and in the verify step of every layer close.
 *
 * ---- HOW THE TWO SIDES ARE KEPT GENUINELY INDEPENDENT -----------------------
 *
 *   1. Two builds, each its own run of esbuild over the SOURCE FILES, never one buffer compared with itself: the first
 *      build is taken before any other build runs here, and the second is a new build of the same checkout.
 *   2. **THE SUITE PROVES ITS COMPARISON CAN FAIL, ON EVERY RUN, WITHOUT BEING ARMED.** Section 4 builds a SYNTHETIC
 *      member in a temp directory, verifies it GREEN, changes one byte of its source, and requires bundler's guard to
 *      go RED — then restores it and requires GREEN again. Section 5 rebuilds each REAL member with one export appended
 *      to its entry IN MEMORY and requires the bytes to differ from its fresh build. A comparison nobody has seen fail
 *      is a comparison nobody has seen.
 *
 * A member whose build needs dependencies it has not installed here (its `package-lock.json` present, its
 * `node_modules` absent) is SKIPPED BY NAME, never folded into the green figure; any other build that fails FAILS.
 */
import "../stdio.mjs";                 /* D-282: a suite's own exit must not discard the suite's own output */
import "../sandbox.mjs";               /* D-186: owns $TMPDIR for this process and removes it on exit */
import { Miniflare } from "miniflare";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import {
  REPO_ROOT, discoverMembers, buildMember, writeMember, verifyStatic, verifyFresh, manifestFrom,
  unresolvableSpecifiers, sha256, fleetProvenance, memberPaths,
  planeMember, assetsOf, optionsFor, isContainer, isGuarded,
  BUDGET, MIB, sizeVerdict, startVerdict, measureStart, budgetReport, releaseBindingFindings, ASCII_RECIPE,
} from "../../scripts/fleet-bundle.mjs";
/** @import { Block, BundleBlock, FleetMember, BundledMember, Manifest, Built, FreshResult } from "../../scripts/fleet-bundle.mjs" */

let pass = 0, fail = 0;
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${JSON.stringify(got)}`}`);
  ok ? pass++ : fail++;
};
/* A finding is a failure. Printing them is not decoration: the item's acceptance
   is that the gate FAILS **NAMING THE MEMBER**, and a reader who cannot see the
   name cannot act on the red. */
/** @param {string[]} findings */
const show = (findings) => { for (const f of findings) console.log(`         ! ${f}`); };

/* The member kinds `fleet-bundle.mjs` states, narrowed here where this suite already relies on them: a member it
   builds declares its bundle, a container member it lists has its image, and a fresh build it reads did run. Where
   one does not hold, the suite stops, as reading the missing part did. */
/** @param {FleetMember | undefined} m @returns {BundledMember} m, with its bundle */
const bundledOf = (m) => {
  if (!m || !m.bundle) throw new TypeError(`${m ? m.name : "the member"} declares no bundle`);
  return { ...m, bundle: m.bundle };
};
/** The members that declare a bundle, in order. @param {FleetMember[]} list @returns {BundledMember[]} */
const bundledIn = (list) => list.flatMap((m) => (m.bundle ? [{ ...m, bundle: m.bundle }] : []));
/** @param {Block | null | undefined} b @returns {Block} */
const blockOf = (b) => {
  if (!b) throw new TypeError("the member has no image block");
  return b;
};
/** @param {FreshResult} r @returns {{findings: string[], built: Built}} r, a build that ran */
const ranFresh = (r) => {
  if (!r.checked) throw new TypeError(r.reason);
  return r;
};
/** The first line of a caught error's message. @param {unknown} e @returns {string} */
const firstLine = (e) => String(e instanceof Error ? e.message : e).split("\n")[0] ?? "";

/* THE FLOOR, and it is a ratchet rather than a count. The member walk is
   DISCOVERY-driven (D-117), which is right and has one hole: a member that stops
   declaring itself stops existing, and `2 of 2 guarded` reads exactly as green
   as it did before a directory was deleted. Move this only UPWARD and only to a
   figure a green run PRINTED. */
/* MOVED 2026-09-12 by CPDF-10: 2 -> 3, the fleet's third member (`ocr-worker`,
   the Tier-3 OCR path). Moved to a figure a green run PRINTED and in the SAME
   turn as the member that invalidates it, which is the rule a floor with slack
   breaks. */
/* MOVED 2026-10-05 by BUNDLER #7 (T33-18a, K1513): 3 -> 4, the fleet's fourth
   member (`sheet-worker`, T33-18, the IronCalc recompute), in the same merge
   window as the member, by the same rule. */
const GUARDED_FLOOR = 4;

const members = discoverMembers(REPO_ROOT);

console.log("\n--- 1 · every fleet member is DISCOVERED, and every one of them declares a bundle ---");
/* T34-6 (BUNDLER #8; N578, bundler R24): `agent-runner` is the fleet's first CONTAINER member — its deliverable is an
   image named by digest, not a Worker bundle — so it is discovered and listed here, and not bundle-guarded below. */
/* T36-2 (BUNDLER #10; rev. 2 §2 R10): `file-scanner`, the fleet's second container member and its first with two
   classes (T36-5), is listed with each class's image: a two-class member answers its classes' repositories, in its
   marker's order; a one-class member its one image, as before.
   RE-POINTED T51 (N1242, K3805, bundler R35): the real fleet's markers name the three images on Docker Hub,
   `docker.io/civicsmith/…@sha256`, which an installer pulls with no credential; red until file-scanner's (T51-9) and
   agent-runner's (T51-64) own jobs merge their markers. */
t("members discovered by their own marker file, never a list kept here",
  members.map((m) => m.name), ["agent-runner", "agent-worker", "file-scanner", "ocr-worker", "pdf-worker", "sheet-worker"]);
t("agent-runner and file-scanner are listed as container members, each with its images (R24)",
  members.filter(isContainer).map((m) => [m.name, m.kind,
    ...(m.containers ? m.containers.map((c) => c.image.repository) : [blockOf(m.image).repository])]),
  [["agent-runner", "container", "docker.io/civicsmith/agent-runner"],
   ["file-scanner", "container", "docker.io/civicsmith/file-scanner-scanner", "docker.io/civicsmith/file-scanner-renderer"]]);

/* D-238. `git stash` is REPOSITORY-WIDE across every worktree and `push -u`
   carries untracked files, so a `pop` can deposit a whole fleet directory —
   manifest and all — into a tree that never wrote it. The floor below is
   therefore measured against what ANOTHER CHECKOUT COULD SEE, not against what
   this walk counted, because a floor met by a phantom is permanently too high
   and a ratchet that cannot pass is one somebody switches off. R46: a member stands on its MARKER in the commit; its
   bundle is built, never committed, so the bundle's own paths are not asked. */
const prov = fleetProvenance(members);
const off = new Set(prov.off.map((r) => r.path));
const reproducible = members.filter((m) => m.bundle && (!prov.verified || !off.has(memberPaths(m).marker))).length;
const counted = members.filter((m) => m.bundle).length;
if (reproducible !== counted)
  console.log(`        ${counted} member(s) with a bundle counted; ${reproducible} of them stand on a marker in the commit`);
t(`at least ${GUARDED_FLOOR} REPRODUCIBLE member(s) declare a bundle (the floor — a member DIRECTORY deleted is invisible to any per-member check, and a phantom one must not satisfy it)`,
  reproducible >= GUARDED_FLOOR, true);
/* R24: the one exemption is a container member with no Worker bundle, stated by its own marker; a marker that merely
   drops its `bundle` block is still named here. */
t("every discovered member declares one — a member with no `bundle` block is NAMED, never silently unguarded",
  members.filter((m) => !m.bundle && isGuarded(m)).map((m) => m.name), []);

/* ---- R46: EVERY BUNDLE BUILT AFRESH, IN MEMORY, before anything else in this file builds ----------------------- */
/** One bundle built afresh from this checkout, and the manifest its build would write; nothing is written.
 *  @typedef {{built: Built, manifest: Manifest}} Fresh */
const plane = planeMember(REPO_ROOT);
const buildable = [...bundledIn(members), plane];
/** @type {Map<string, Fresh>} */
const freshOf = new Map([]);
/** @type {Map<string, string>} the members whose fresh build could not run here, and why */
const skipped = new Map([]);
for (const m of buildable) {
  try {
    const built = await buildMember(m, { write: false });
    freshOf.set(m.name, { built, manifest: manifestFrom(m, built) });
  } catch (e) {
    /* SKIPPED LOUDLY AND BY NAME only where the member's dependencies are not installed here (D-93's treatment);
       any other build that fails is a failure. */
    const uninstalled = existsSync(join(m.abs, "package-lock.json")) && !existsSync(join(m.abs, "node_modules"));
    if (uninstalled) skipped.set(m.name, `its dependencies are not installed here (run \`npm ci\` in ${m.dir}/): ${firstLine(e)}`);
    else t(`R46: ${m.name}: builds afresh from this checkout`, firstLine(e), "built");
  }
}
for (const [name, why] of skipped) console.log(`  SKIP  ${name}: not built here — ${why}`);
/** The fresh build of `m`, where it ran. @param {BundledMember} m @returns {Fresh | undefined} */
const fresh = (m) => freshOf.get(m.name);

console.log("\n--- 2 · R46: TWO BUILDS FROM ONE CHECKOUT GIVE THE SAME BYTES, and the same manifest ---");
/** @type {string[]} */
const twiceRan = [];
for (const m of buildable) {
  const first = fresh(m);
  if (!first) continue;
  const second = await buildMember(m, { write: false });
  t(`R46: ${m.name}: a second build of ${m.bundle.entry} from this checkout is byte-identical to the first`,
    [second.sha256, second.bytes.length], [first.built.sha256, first.built.bytes.length]);
  t(`R46: ${m.name}: and the manifest it would write is the same`, manifestFrom(m, second), first.manifest);
  t(`R46: ${m.name}: every input the fresh manifest records carries a hash — a null sha256 would be an input nothing checks`,
    first.manifest.inputs.filter((i) => !i.sha256).map((i) => i.path), []);
  console.log(`        ${m.name}: ${first.built.bytes.length} B · sha256 ${first.built.sha256}`);
  twiceRan.push(m.name);
}
t("R46: the two-build arm ran for the plane and at least one member — an arm that never runs is not an arm",
  [twiceRan.includes("bio-plane"), twiceRan.filter((n) => n !== "bio-plane").length >= 1], [true, true]);

console.log("\n--- 2a · the fresh manifest records the inputs the build reaches, including the ones ACROSS TREES ---");
{
  /* IC-68 finding 3, asserted rather than described: the plane's sources a member reaches are inputs of its bundle,
     so a change in `bio-plane/src/` changes the member's build. Read from the FRESH manifest (R46). */
  const pdf = freshOf.get("pdf-worker")?.manifest;
  if (!pdf && skipped.has("pdf-worker")) console.log("  SKIP  pdf-worker: not built here (see above)");
  else if (!pdf) t("pdf-worker: built here, to read the manifest its build writes", false, true);
  else {
    const cross = pdf.inputs.filter((i) => i.path.startsWith("../bio-plane/")).map((i) => i.path).sort();
    t("pdf-worker's build reaches into the PLANE's source, and the manifest hashes those files too",
      cross, ["../bio-plane/src/cpu.mjs", "../bio-plane/src/pdfstructure.mjs", "../bio-plane/src/read-bounds.mjs", "../bio-plane/src/setup-words/index.mjs", "../bio-plane/src/setup-words/rows.mjs", "../bio-plane/src/subresources.mjs"]); // setup-words since the words pass (K3949): pdfstructure and subresources read their sentences by key; read-bounds since PDF-WORKER #6 quotes READ_BOUNDS (G124a, K4875)
  }
  /* T50-1 (BUNDLER #19; N1107, N1156, N1171; K3268, K3353, K3568): never a hand-listed roster of agent-worker's inputs,
     which fell behind whenever another module's job changed what it imports. R46: the manifest of one build records
     exactly the first-party files a SECOND build of the same checkout reaches, each with its size, and names the
     member's entry among them. */
  const agentMember = bundledOf(members.find((m) => m.name === "agent-worker"));
  const agent = fresh(agentMember)?.manifest;
  const reached = (await buildMember(agentMember, { write: false })).inputs
    .filter((i) => !i.path.split("/").includes("node_modules"));
  const recorded = agent?.inputs || [];
  /** @param {{path: string}} a @param {{path: string}} b @returns {number} */
  const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  t("R46: agent-worker's recorded inputs are exactly the first-party files a second build of it reaches — none missing, none extra",
    recorded.map((i) => i.path).sort(), reached.map((i) => i.path).sort());
  t("R46: and each is recorded with the size the second build read, and the member's own entry is among them",
    [recorded.slice().sort(byPath).map((i) => i.bytes), recorded.some((i) => i.path === agentMember.bundle.entry)],
    [reached.slice().sort(byPath).map((i) => i.bytes), true]);
  t("a build that reaches nothing would be the emptiest green: the record is not empty",
    recorded.length > 0, true);
  t("and it vendors nothing: the member still imports NOTHING from npm",
    (agent?.vendoredInputs || []).length, 0);

  /* CPDF-10, D-320, D-622, T4: `ocr-worker` reaches into TWO other trees — CPDF-12's renderer in `pdf-worker/src/` and
     the plane sources behind it. T50-1 (BUNDLER #19; B2/B3, OCR-WORKER #6's R23; K3268): asserted against what a second
     build reaches, never a hand list. */
  const ocrMember = bundledOf(members.find((m) => m.name === "ocr-worker"));
  const ocr = fresh(ocrMember)?.manifest;
  /** @param {ReadonlyArray<{readonly path: string}>} list @returns {string[]} */
  const ocrCross = (list) => list.map((i) => i.path).filter((p) => p.startsWith("../")).sort();
  const ocrReached = (await buildMember(ocrMember, { write: false })).inputs.filter((i) => !i.path.split("/").includes("node_modules"));
  t("R46: ocr-worker's recorded cross-tree inputs are exactly those a second build of it reaches — none missing, none extra",
    ocrCross(ocr?.inputs || []), ocrCross(ocrReached));
  t("and they reach into the RENDERER's tree and the PLANE's",
    ["../bio-plane/", "../pdf-worker/"].map((d) => ocrCross(ocr?.inputs || []).some((p) => p.startsWith(d))), [true, true]);
  t("and it vendors NOTHING — its engine is an upload part, not an npm install, so its build can never skip",
    (ocr?.vendoredInputs || []).length, 0);
}

console.log("\n--- 2b · THE UPLOAD PARTS: a member that is not a one-part upload, and the bytes its grade rests on ---");
{
  /* CPDF-10's additive arm. `ocr-worker` carries a wasm core and a language model as MODULE PARTS — Workers forbid
     compiling wasm at runtime, so there is no bundler trick that makes them one part. They are declared `external`,
     which means esbuild never sees them and they appear in NO input list: the manifest hashes them as `assets`. */
  const ocr = freshOf.get("ocr-worker")?.manifest;
  t("the member's upload parts are recorded in its fresh manifest, with a hash each",
    (ocr?.assets || []).map((a) => a.path).sort(),
    ["assets/eng.traineddata", "assets/tesseract-core.wasm"]);
  t("and every one carries a real sha256 and a byte count",
    (ocr?.assets || []).filter((a) => !a.sha256 || !a.bytes).map((a) => a.path), []);
  /* THE ENGINE'S OWN DIGESTS, and they are not this item's numbers: CPDF-15 pinned these exact bytes when it measured
     the GO verdict. The `cap` in every chain this member writes is a measurement OF these two files. */
  const byPath = Object.fromEntries((ocr?.assets || []).map((a) => [a.path, a]));
  t("the wasm core is the one CPDF-15 measured, by digest and by byte count",
    [byPath["assets/tesseract-core.wasm"]?.sha256, byPath["assets/tesseract-core.wasm"]?.bytes],
    ["3822dc6ee83d507f2bd2f83b97a3dd5dabf3ea71a9836d951602c9054615137e", 1839004]);
  t("and the language model likewise — a different model is a different measurement",
    [byPath["assets/eng.traineddata"]?.sha256, byPath["assets/eng.traineddata"]?.bytes],
    ["7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2", 4113088]);
  t("a member that declares no upload part records no `assets` key at all",
    ["agent-worker", "pdf-worker"].map((n) => {
      const f = freshOf.get(n);
      return f ? f.manifest.assets === undefined : skipped.has(n);
    }), [true, true]);
}

console.log("\n--- 3 · THE INSTALL LAYOUT NEVER REACHES THE BYTES ---");
/* BOB #29 and FLEET #4, 2026-09-23: esbuild names a module by its RESOLVED path, so a `node_modules` that is a SYMLINK
   to another checkout put `../../../../home/...` into pdf-worker's boundary comments. The flag is asserted on the
   recipe, because two builds on one layout agree with each other whether or not it is set. */
for (const m of buildable)
  t(`${m.name}: its build recipe preserves symlinks, so the install layout cannot reach the bytes`,
    optionsFor(m).preserveSymlinks, true);

console.log("\n--- 4 · THE GUARD PROVES IT CAN FAIL, on a subject this suite fully controls ---");
{
  /* A SYNTHETIC member, built and verified end to end through the SAME code path
     the real members use. This is the answer to "the two sides must genuinely
     come from different places": here the suite knows the ground truth, so a
     green that costs nothing would be visible immediately. */
  const root = mkdtempSync(join(tmpdir(), "fl9-selftest-"));
  try {
    const dir = join(root, "probe-worker");
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/dep.mjs"), "export const N = 1;\n");
    writeFileSync(join(dir, "src/index.mjs"),
      "import { N } from \"./dep.mjs\";\nexport default { fetch() { return new Response(String(N)); } };\n");
    writeFileSync(join(dir, "fleet-member.json"), JSON.stringify({
      name: "probe-worker", entry: "src/index.mjs", surface: "SURFACE", testDir: "test",
      bundle: {
        entry: "src/index.mjs", outfile: "dist/probe-worker.bundled.mjs",
        manifest: "dist/probe-worker.bundle.json", external: ["cloudflare:workers", "node:*"],
      },
    }));
    const discovered = discoverMembers(root).find((m) => m.name === "probe-worker");
    t("the synthetic member is discovered by the same walk the real ones are", !!discovered, true);
    const probe = bundledOf(discovered);

    await writeMember(probe);
    t("(a) freshly built and freshly manifested, it verifies GREEN", verifyStatic(probe).findings, []);

    /* ARM: one byte of a source moves and the artifact does not. */
    const depPath = join(dir, "src/dep.mjs");
    const before = readFileSync(depPath);
    writeFileSync(depPath, "export const N = 2;\n");
    const armed = verifyStatic(probe).findings;
    t("(b) change one SOURCE byte without rebuilding -> the guard FAILS", armed.length > 0, true);
    t("(b) and the failure NAMES the member", armed.every((f) => f.startsWith("probe-worker:")), true);
    t("(b) and NAMES the file that moved", armed.some((f) => f.includes("src/dep.mjs")), true);
    t("(b) and says it is a STALE BUNDLE, not something the reader has to decode",
      armed.some((f) => f.includes("STALE BUNDLE")), true);
    const armedFresh = await verifyFresh(probe, readFileSync(join(dir, probe.bundle.outfile)));
    t("(b) the byte-identity arm fails on the same change, independently",
      ranFresh(armedFresh).findings.length > 0, true);

    /* RESTORE, verified by CONTENT and by sha256 — never by "I wrote it back". */
    writeFileSync(depPath, before);
    t("(c) restored BY CONTENT", readFileSync(depPath).equals(before), true);
    t("(c) restored BY sha256", sha256(readFileSync(depPath)), sha256(before));
    t("(c) and the guard is GREEN again — so the red above was the CHANGE and not the harness",
      verifyStatic(probe).findings, []);

    /* ARM: the ARTIFACT itself edited. The manifest is a hash OF the artifact,
       not a second opinion about it. */
    const artPath = join(dir, probe.bundle.outfile);
    const art = readFileSync(artPath);
    writeFileSync(artPath, Buffer.concat([art, Buffer.from("//x\n")]));
    const edited = verifyStatic(probe).findings;
    t("(d) edit the ARTIFACT and the guard FAILS on its own sha256",
      edited.some((f) => f.includes("does not match its own manifest")), true);
    writeFileSync(artPath, art);
    t("(d) restored BY CONTENT", readFileSync(artPath).equals(art), true);
    t("(d) GREEN again", verifyStatic(probe).findings, []);

    /* ARM: the guard DELETED. */
    /** @type {FleetMember} */
    const noBundle = { ...probe, bundle: null };
    const gone = verifyStatic(noBundle).findings;
    const [goneFirst] = gone;   /* there when there is one */
    t("(e) a member that stops declaring a `bundle` block is NAMED, not silently dropped",
      gone.length === 1 && goneFirst !== undefined && goneFirst.startsWith("probe-worker:") && /no .bundle. block/.test(goneFirst), true);

    /* ---- CPDF-10's ARM, PROVED ON A SUBJECT THIS SUITE FULLY CONTROLS -------
     * The upload-part arm gets the same treatment every other arm here gets:
     * a synthetic member DECLARES an asset, is built, verifies GREEN, and then
     * each of the three ways an asset can go wrong is armed and must go RED.
     * A guard nobody has seen fail is a guard nobody has seen — and this one
     * guards the bytes a stated fidelity is a measurement OF. */
    mkdirSync(join(dir, "assets"), { recursive: true });
    const assetPath = join(dir, "assets/model.bin");
    writeFileSync(assetPath, Buffer.from("MODEL-v1"));
    /** The parts the member declares, as its `bundle` block holds them. @type {unknown} */
    const oneAsset = ["assets/model.bin"];
    /** @type {BundleBlock} */
    const oneAssetBundle = { ...probe.bundle, assets: oneAsset };
    /** @type {BundledMember} */
    const withAsset = { ...probe, bundle: oneAssetBundle };
    await writeMember(withAsset);
    t("(f) a member declaring an upload part builds and verifies GREEN",
      verifyStatic(withAsset).findings, []);
    const manifestOf = () => JSON.parse(readFileSync(join(dir, withAsset.bundle.manifest), "utf8"));
    t("(f) and the part is recorded with its own hash",
      manifestOf().assets, [{ path: "assets/model.bin", bytes: 8, sha256: sha256(Buffer.from("MODEL-v1")) }]);

    const assetBefore = readFileSync(assetPath);
    writeFileSync(assetPath, Buffer.from("MODEL-v2"));
    const swapped = verifyStatic(withAsset).findings;
    t("(g) SWAP the model's bytes without rebuilding -> the guard FAILS", swapped.length > 0, true);
    t("(g) naming the member, the part, and STALE BUNDLE",
      [swapped.every((f) => f.startsWith("probe-worker:")),
       swapped.some((f) => f.includes("assets/model.bin")),
       swapped.some((f) => f.includes("STALE BUNDLE"))], [true, true, true]);
    t("(g) and it says WHY it matters here — the fidelity is a measurement OF these bytes",
      swapped.some((f) => /measurement OF these bytes/.test(f)), true);
    writeFileSync(assetPath, assetBefore);
    t("(g) restored BY CONTENT", readFileSync(assetPath).equals(assetBefore), true);
    t("(g) restored BY sha256", sha256(readFileSync(assetPath)), sha256(assetBefore));
    t("(g) GREEN again — so the red above was the CHANGE and not the harness",
      verifyStatic(withAsset).findings, []);

    rmSync(assetPath);
    const missing = verifyStatic(withAsset).findings;
    t("(h) an upload part that VANISHES is staleness, not a tolerated absence — unlike a vendored dependency it is committed",
      missing.some((f) => f.includes("MISSING") && f.includes("assets/model.bin")), true);
    writeFileSync(assetPath, assetBefore);
    t("(h) restored BY sha256", sha256(readFileSync(assetPath)), sha256(assetBefore));

    /* THE ASYMMETRIC ARM, and it is the one an `inputs`-shaped check would not
       have: a member that GAINS a part the manifest never recorded. Without it
       a member could acquire an unhashed upload part simply by being rebuilt
       against an older library, and every other arm would stay green. */
    /** @type {unknown} */
    const twoAssets = ["assets/model.bin", "assets/extra.bin"];
    /** @type {BundleBlock} */
    const twoAssetBundle = { ...probe.bundle, assets: twoAssets };
    /** @type {BundledMember} */
    const gainsOne = { ...probe, bundle: twoAssetBundle };
    writeFileSync(join(dir, "assets/extra.bin"), Buffer.from("EXTRA"));
    t("(i) a member that DECLARES a part its manifest does not record is named — the direction that would otherwise fail open",
      verifyStatic(gainsOne).findings.some((f) => /records NO hash for it/.test(f) && f.includes("assets/extra.bin")), true);
    t("(i) and the mirror: a manifest recording a part the member no longer declares is named too",
      verifyStatic(probe).findings.some((f) => /no longer declares/.test(f) && f.includes("assets/model.bin")), true);
    t("(i) while the DECLARED-and-recorded member is still GREEN (over-strictness)",
      verifyStatic(withAsset).findings, []);

    /* ---- (j) M0-188's ARM — THE REMEDY A FINDING HANDS THE READER ----------
     * A gate message names the act that fixes it (`VERIFICATION.md`), and until
     * M0-188 every staleness finding here named `npm run build` in ONE member's
     * directory. **One `bio-plane/src/` edit stales THREE artifacts** (M0-178,
     * measured), so a worker who did as told rebuilt one and met the next at the
     * next gate — a red round per stale member, for a remedy that was never
     * wrong about the command, only about the SET.
     *
     * NO QUOTED ASSERTION ABOVE WAS SUPERSEDED BY THAT CHANGE, and that is
     * recorded rather than assumed: (b), (d), (g), (h) and (i) quote the
     * DIAGNOSIS half of a finding (`STALE BUNDLE`, `does not match its own
     * manifest`, `records NO hash for it`, `no longer declares`, `measurement
     * OF these bytes`), never its remedy, so all five still assert exactly what
     * they asserted before. The header's arm (8) does still say `npm run build`
     * and is CORRECT there: it is the member's own build being run legitimately,
     * not a remedy a finding hands out.
     *
     * TWO HALVES, because either alone is a green that costs too little:
     *   - BEHAVIOURAL, over findings this suite really produced from armed
     *     states above. It proves the new sentence reaches a reader.
     *   - TOTAL, over the source of `scripts/fleet-bundle.mjs`, because the
     *     behavioural half reaches only the arms this suite arms and the
     *     accepts-when is about EVERY site. **WHAT THIS MATCHER CAN SEE:** the
     *     backtick-quoted command spelling \`npm run build\` inside a template
     *     literal — which is what a finding's remedy looks like and what a plain
     *     comment does not (a comment writes the command unescaped). **WHAT IT
     *     CANNOT:** a remedy that spells the command without backticks, one
     *     assembled from variables, or one in any other file. `release-assemble.mjs`
     *     carried the same class and was NOT in this matcher's reach — named in
     *     M0-188's report rather than silently scored zero; its NO_ARTIFACT remedy
     *     names the same command since T22 (BUNDLER #5). */
    /* **THE FIRST DRAFT OF THIS ARM WAS WRONG AND ARM (10b) CAUGHT IT — recorded
     * rather than smoothed.** It selected its corpus with a filter for the
     * SENTENCE SHAPE of a remedy (/\bRun `|\band run `/) and then asserted over
     * what that filter returned. (10b) rewords one site to "Rebuild with `node
     * tools/bundles.mjs` …" — correct work in a spelling the filter did not
     * anticipate — and the site fell OUT of the corpus, taking the corpus below
     * its floor and turning a PASSING over-strictness arm red. A filter of
     * sentence shapes is the list-of-spellings defect `kickoffs/WORKER.md` names,
     * one layer in from the defect this row exists to fix. So there is no filter:
     * the arms assert over EVERY finding produced, which no rewording can move. */
    const produced = [...armed, ...swapped, ...missing, ...verifyStatic(gainsOne).findings];
    t("(j) the arms above really did produce findings — an empty corpus asserts nothing",
      produced.length >= 4, true);
    t("(j) NONE of them names the one-bundle command `npm run build` — asserted over every finding, unfiltered, so no spelling of a remedy can slip past it (M0-178's measured failure: one src edit stales three)",
      produced.filter((f) => f.includes("npm run build")), []);
    /* RE-POINTED 2026-10-01 (LEGACY-TESTS #18, T20; N442, N31): the remedy is now one constant in `fleet-bundle.mjs`
       naming `node bio-plane/scripts/bundles.mjs` (`tools/` is deleted), so the arm reads `verifyStatic`'s findings and
       never the guard's source text: the positive half, and a TOTAL over every finding produced, which is the reach the
       old source read stood in for (every site a finding can come from is armed above). */
    const REMEDY = "node bio-plane/scripts/bundles.mjs";
    t("(j) and at least four DO name `node bio-plane/scripts/bundles.mjs`, which rebuilds EVERY bundle the change staled — the positive half, so a finding that merely LOST its remedy cannot pass the arm above",
      produced.filter((f) => f.includes(REMEDY)).length >= 4, true);
    t("(j) TOTAL: every finding the armed states produced names that remedy — none is left without the act that fixes it",
      produced.filter((f) => !f.includes(REMEDY)), []);
    t("(j) and none names the retired `node tools/bundles.mjs` (N31)",
      produced.filter((f) => f.includes("tools/bundles.mjs")), []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}


console.log("\n--- 5 · the REAL members: the comparison is sensitive to their real sources ---");
for (const m of buildable) {
  const first = fresh(m);
  if (!first) { console.log(`  SKIP  ${m.name}: not built here (see above)`); continue; }
  /* One export appended to the ENTRY, IN MEMORY — nothing on disk moves. If the fresh build and a build of a CHANGED
     source came back equal, the two-build comparison would be measuring nothing. */
  const mutated = await buildMember(m, { write: false, mutateEntry: "\nexport const __fl9Probe = \"fl9 independence probe\";\n" });
  t(`R46: ${m.name}: a build of a CHANGED entry is NOT its fresh build`,
    Buffer.compare(mutated.bytes, first.built.bytes) === 0, false);
  t(`${m.name}: and the change is visible in the output, so the build really consumed it`,
    mutated.bytes.toString("utf8").includes("fl9 independence probe"), true);

  /* AND THE OTHER DIRECTION. **esbuild STRIPS ordinary comments**, so a comment-only source change produces a
     BYTE-IDENTICAL bundle — measured here, on the real member, every run. The bytes are blind to it and the manifest's
     input hashes are not. */
  const commentOnly = await buildMember(m, { write: false, mutateEntry: "\n/* fl9 comment-only probe */\n" });
  t(`R46: ${m.name}: a COMMENT-only source change bundles byte-identically to its fresh build — so the bytes alone would MISS it`,
    Buffer.compare(commentOnly.bytes, first.built.bytes) === 0, true);
  t(`${m.name}: and the manifest's input hash would NOT miss it, because the source's sha256 moved`,
    sha256(readFileSync(join(m.abs, m.bundle.entry)) + "\n/* fl9 comment-only probe */\n")
      !== first.manifest.inputs.find((i) => i.path === m.bundle.entry)?.sha256, true);
}

console.log("\n--- 6 · INSTALLABLE WITHOUT BUNDLING: one part, nothing left to resolve ---");
for (const m of buildable) {
  const first = fresh(m);
  if (!first) continue;
  const left = unresolvableSpecifiers(first.built.bytes.toString("utf8"), m.bundle.external);
  t(`R46: ${m.name}: its fresh build imports nothing a one-part upload could not resolve`, left, []);
}
{
  const agent = freshOf.get("agent-worker");
  t("agent-worker bundles to ONE file with ZERO import specifiers of any kind — the REFUSED multi-part alternative would buy nothing here",
    /(?:^|[;\n])\s*(?:import|export)[^;]*?\bfrom\s*["']/.test(agent ? agent.built.bytes.toString("utf8") : "x from \"y\""),
    false);
}

console.log("\n--- 7 · and the freshly built bytes really are a Worker: each boots under workerd from ONE part ---");
{
  /* The property `newgroup` needs, driven rather than argued. A static scan says nothing resolves; this says the
     runtime agrees. Each member exposes a GET `/version` that needs no plane and no bytes. R46: what boots is the fresh
     build, handed to workerd as text; no file in `dist/` is read. */
  /** What each member boots with beside its bundle. @type {Array<[string, {serviceBindings: {PLANE: () => Response}} | {r2Buckets: string[]}]>} */
  const boots = [["agent-worker", { serviceBindings: { PLANE: () => new Response("{}") } }],
                 ["pdf-worker", { r2Buckets: ["CAPTURES"] }],
                 ["ocr-worker", { r2Buckets: ["CAPTURES"] }],
                 /* T33-18a (K1515): the fourth member boots the same way, with its wasm part. */
                 ["sheet-worker", { r2Buckets: ["CAPTURES"] }]];
  for (const [name, extra] of boots) {
    const m = members.find((x) => x.name === name);
    if (skipped.has(name)) { console.log(`  SKIP  ${name}: not built here (see above)`); continue; }
    const first = freshOf.get(name);
    if (!m || !m.bundle || !first) { t(`${name}: present to boot`, false, true); continue; }
    const p = join(m.abs, m.bundle.outfile);
    const text = first.built.bytes.toString("utf8");
    /* CPDF-10: A MEMBER WITH UPLOAD PARTS BOOTS WITH THEM, and the modules array is how a boot expresses that. The
       parts are typed the way the PLATFORM types them at upload: `CompiledWasm` and `Data`. `modulesRoot` is the
       MEMBER directory, because the module names are the specifiers the bundle imports. */
    const assets = assetsOf(m);
    /** @param {string} rel @returns {"CompiledWasm" | "Data"} */
    const wasmType = (rel) => (rel.endsWith(".wasm") ? "CompiledWasm" : "Data");
    const mf = new Miniflare({
      ...(assets.length
        ? { modulesRoot: m.abs,
            modules: [{ type: "ESModule", path: p, contents: text },
                      ...assets.map((rel) => ({ type: wasmType(rel), path: join(m.abs, rel),
                                                contents: readFileSync(join(m.abs, rel)) }))] }
        : { modules: true, modulesRoot: "/", scriptPath: p, script: text }),
      compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
      bindings: { VERSION: "bundle-gate" }, ...extra,
    });
    try {
      /* A fresh build workerd refuses to start fails BY NAME here, never by the suite dying without its tally. */
      const res = await mf.dispatchFetch(`http://${name}/version`).then((r) => r, (e) => {
        t(`R46: ${name}: the FRESH bundle boots under workerd as one part and answers /version`, firstLine(e), [200, name]);
        return null;
      });
      if (!res) continue;
      const body = await res.json();
      t(`R46: ${name}: the FRESH bundle boots under workerd as one part and answers /version`,
        [res.status, body.name], [200, name]);
      t(`${name}: and it is the version the runtime bound, so the module really initialised`,
        body.version, "bundle-gate");
      /* CPDF-10: A MEMBER WITH UPLOAD PARTS IS ASKED WHETHER THEY ARRIVED. */
      if (assets.length)
        t(`${name}: and its upload parts really arrived — the engine reports itself loaded`,
          [body.engine_loaded, body.engine_unavailable], [true, undefined]);
    } finally { await mf.dispose().then(() => undefined, () => undefined); }   /* a runtime that never started has nothing to dispose */
  }
}

console.log("\n--- 8 · THE PLANE ITSELF (FL-10, D-298): built afresh, as every member is ---");
{
  /* D-298, measured by DIST: `dist/bio-plane.bundled.mjs` sat 114 commits stale against `src` while the battery stayed
     green. R46 ends that class: the plane's bundle is built from this checkout whenever it is needed, and here its
     fresh manifest and its sensitivity are held as the members' are. Booting it is `bundle.test.mjs`'s job. */
  const first = fresh(plane);
  t("R46: bio-plane: it builds afresh from this checkout", !!first, true);
  if (first) {
    const planeManifest = first.manifest;
    t("bio-plane: the manifest records first-party inputs for the whole plane, not a token few",
      planeManifest.inputs.length >= 40, true);
    /* N441 (LEGACY-TESTS #18, T20; K746, K758): docprofile's site recogniser, its events and handlers moved to
       site-profiles, and the plane reaches them across trees. */
    const planeInputs = planeManifest.inputs.map((i) => i.path);
    t("bio-plane: the manifest hashes site-profiles' files, which the plane reaches across trees (N441)",
      planeInputs.filter((p) => p.startsWith("../site-profiles/")).sort(),
      ["../site-profiles/events.mjs", "../site-profiles/handlers/aspnet-webforms.mjs", "../site-profiles/handlers/client-rendered.mjs",
       "../site-profiles/handlers/conservative.mjs", "../site-profiles/handlers/wordpress.mjs", "../site-profiles/index.mjs",
       "../site-profiles/recogniser.mjs", "../site-profiles/region.mjs", "../site-profiles/scan.mjs"]); // scan.mjs since SITE-PROFILES #4 (G140, K4875)
    t("bio-plane: and no input names a docprofile file that moved to site-profiles",
      planeInputs.filter((p) => /^\.\.\/docprofile\/(index|recogniser|events)\.mjs$|^\.\.\/docprofile\/handlers\//.test(p)), []);
    t("bio-plane: and vendors NOTHING — its build is runnable on any checkout, so it can never skip",
      planeManifest.vendoredInputs.length, 0);
  }
}

console.log("\n--- 9 · R31: every member's SIZE and START-UP against the fleet's budget, printed for the layer close ---");
{
  /* T42-2 (BUNDLER #14; N840, K2547): Cloudflare's limits are 64 MiB uncompressed per Worker and 1 s for the global
     scope. The budget warns past 32 MiB and fails past 48 MiB, and warns past 500 ms; each member's figures are printed
     here so BOB reports them at each layer close. The plane is measured beside the members: it is the one near a limit.
     R46: what is measured is each FRESH build, written with its upload parts into a temporary directory of its own
     (`budgetReport` reads the bundle at its outfile and imports it fresh); nothing in the repository is read or written. */
  t("R31: the budget is the one the requirement states — warn past 32 MiB, fail past 48 MiB, warn past 500 ms",
    [BUDGET.sizeWarn, BUDGET.sizeFail, BUDGET.startWarnMs], [32 * 1024 * 1024, 48 * 1024 * 1024, 500]);
  /** @type {string[]} */
  const measured = [];
  for (const m of buildable) {
    const first = fresh(m);
    if (!first) { console.log(`  SKIP  R31: ${m.name}: not built here (see above)`); continue; }
    const abs = mkdtempSync(join(tmpdir(), `r46-r31-${m.name}-`));
    try {
      mkdirSync(dirname(join(abs, m.bundle.outfile)), { recursive: true });
      writeFileSync(join(abs, m.bundle.outfile), first.built.bytes);
      for (const rel of assetsOf(m)) {
        mkdirSync(dirname(join(abs, rel)), { recursive: true });
        writeFileSync(join(abs, rel), readFileSync(join(m.abs, rel)));
      }
      const r = await budgetReport({ ...m, abs });
      console.log(`        ${r.line}`);
      for (const w of r.warnings) console.log(`  WARN  ${w}`);
      show(r.findings);
      t(`R31: ${m.name}: its fresh build's size and start-up time are both MEASURED, and its size is within the 48 MiB budget`,
        [typeof r.bytes, typeof r.ms, r.findings], ["number", "number", []]);
      if (typeof r.bytes === "number" && typeof r.ms === "number") measured.push(m.name);
    } finally { rmSync(abs, { recursive: true, force: true }); }
  }
  t("R31: every guarded member and the plane built here were measured — none left out of the figures BOB reports",
    measured, buildable.map((x) => x.name).filter((n) => !skipped.has(n)));
}

console.log("\n--- 9a · R31's NEGATIVE CONTROL: synthetic artifacts that a budget must fail, warn on, and pass ---");
{
  /* K874: the check is seen to fail on a subject this suite fully controls, on every run. Each arm names what must
     fail and what must not. */
  t("R31: past is strictly greater — 48 MiB exactly warns, one byte more fails; 32 MiB exactly passes, one byte more warns",
    [48 * MIB, 48 * MIB + 1, 32 * MIB, 32 * MIB + 1].map((n) => sizeVerdict({ dir: "x", name: "x", abs: "x", bundle: null }, n).verdict),
    ["warn", "fail", "ok", "warn"]);
  t("R31: start-up past 500 ms warns and is never a failure; 500 ms exactly passes",
    [startVerdict({ dir: "x", name: "x", abs: "x" }, 500).verdict, startVerdict({ dir: "x", name: "x", abs: "x" }, 500.5).verdict], ["ok", "warn"]);

  const root = mkdtempSync(join(tmpdir(), "r31-budget-"));
  try {
    const dir = join(root, "r31-probe");
    mkdirSync(join(dir, "dist"), { recursive: true });
    mkdirSync(join(dir, "assets"), { recursive: true });
    /* The smallest valid wasm module, and a data part: the platform hands both to the global scope ready. */
    writeFileSync(join(dir, "assets/engine.wasm"), Buffer.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]));
    writeFileSync(join(dir, "assets/model.bin"), Buffer.from("MODEL"));
    const SLOW_MS = 60, SLOW_FLOOR_MS = 50;
    const body = [
      'import { DurableObject, env as ENV } from "cloudflare:workers";',
      'import wasm from "../assets/engine.wasm";',
      'import model from "../assets/model.bin";',
      "globalThis.__r31Probe = (globalThis.__r31Probe || 0) + 1;",
      "globalThis.__r31Seen = [typeof DurableObject, typeof ENV, wasm instanceof WebAssembly.Module, model instanceof ArrayBuffer && model.byteLength];",
      /* CHANGE B2 (K2618): timed with `performance.now()`, never `Date.now()`, whose whole-millisecond truncation let
         the loop end up to 1 ms short of its figure, so a timing read back as 39.x ms failed `>= 40` on BOB's
         container. The loop now runs SLOW_MS by the same high-resolution clock the measurement uses, and the
         assertions ask for SLOW_FLOOR_MS, a margin below it: the measured window encloses the loop, so it can only
         be longer. */
      `const t0 = performance.now(); while (performance.now() - t0 < ${SLOW_MS}) { /* a slow global scope */ }`,
      "export class Probe extends DurableObject {}",
      "export default { fetch() { return new Response(\"ok\"); } };",
      "",
    ].join("\n");
    const artifact = body + "/*" + "x".repeat(4000) + "*/\n";
    writeFileSync(join(dir, "dist/probe.bundled.mjs"), artifact);
    /* `dir`, `entry` and `manifest` complete the member's kind; the budget reads none of them. */
    const probe = { dir: "r31-probe", name: "r31-probe", abs: dir,
      bundle: { entry: "src/index.mjs", outfile: "dist/probe.bundled.mjs", manifest: "dist/probe.bundle.json",
        assets: ["assets/engine.wasm", "assets/model.bin"] } };
    const size = Buffer.byteLength(artifact);

    const failing = await budgetReport(probe, { sizeWarn: 1000, sizeFail: 2000, startWarnMs: 60_000 });
    t("R31: (a) an artifact past the FAIL budget fails, naming the member, its size and the budget",
      [failing.size, failing.findings.length, failing.findings.every((f) => f.startsWith("r31-probe:")),
       failing.findings.some((f) => f.includes(`${size} B`) && /past the fleet's size budget/.test(f))],
      ["fail", 1, true, true]);
    const warning = await budgetReport(probe, { sizeWarn: 1000, sizeFail: 10 * MIB, startWarnMs: 60_000 });
    t("R31: (b) past the WARN budget only, it warns and does not fail",
      [warning.size, warning.findings, warning.warnings.length, /past the warning budget/.test(warning.warnings[0] || "")],
      ["warn", [], 1, true]);
    const within = await budgetReport(probe, { sizeWarn: 10 * MIB, sizeFail: 20 * MIB, startWarnMs: 60_000 });
    t("R31: (c) within both budgets, nothing fails and nothing warns (over-strictness)",
      [within.size, within.start, within.findings, within.warnings], ["ok", "ok", [], []]);

    const slow = await budgetReport(probe, { sizeWarn: 10 * MIB, sizeFail: 20 * MIB, startWarnMs: 10 });
    t("R31: (d) a global scope slower than its budget warns, naming the member and the time, and never fails",
      [slow.start, slow.findings, slow.ms !== null && slow.ms >= SLOW_FLOOR_MS, slow.warnings.some((w) => w.startsWith("r31-probe:") && /global scope took \d+ ms/.test(w))],
      ["warn", [], true, true]);
    t("R31: (e) the import really evaluated the artifact's global scope, with its cloudflare: names and its upload parts as the platform hands them",
      globalThis.__r31Seen, ["function", "object", true, 5]);
    const before = globalThis.__r31Probe;
    const again = await measureStart(probe);
    t("R31: (f) every measurement is a FRESH import — the global scope ran again, so no module cache can make it free",
      [again.measured, globalThis.__r31Probe, again.measured && again.ms >= SLOW_FLOOR_MS], [true, before + 1, true]);
    t("R31: (f) and the import hooks were removed after it — a cloudflare: import outside a measurement is Node's own refusal again",
      await import("cloudflare:workers").then(() => "resolved", () => "refused"), "refused");

    writeFileSync(join(dir, "dist/throws.bundled.mjs"), 'throw new Error("r31 boom");\nexport default {};\n');
    const throws = await budgetReport({ ...probe, bundle: { entry: "src/index.mjs", outfile: "dist/throws.bundled.mjs", manifest: "dist/throws.bundle.json" } });
    t("R31: (g) an artifact whose global scope throws is UNMEASURED and fails by name — never a fast start by omission",
      [throws.ms, throws.findings.length, throws.findings.some((f) => /r31 boom/.test(f) && /start-up time is unmeasured/.test(f))],
      [null, 1, true]);
    const gone = await budgetReport({ ...probe, bundle: { entry: "src/index.mjs", outfile: "dist/absent.bundled.mjs", manifest: "dist/absent.bundle.json" } });
    t("R31: (h) an artifact that is missing fails on its size and its start-up, never passes unmeasured",
      [gone.bytes, gone.ms, gone.findings.length], [null, null, 2]);
  } finally {
    rmSync(root, { recursive: true, force: true });
    delete globalThis.__r31Probe; delete globalThis.__r31Seen;
  }
}


console.log("\n--- 9 · the release is coherent: every binding names a class or service the release exports (R39; K4176) ---");
{
  /* A member bound to a class another member's bundle does not export is refused by Cloudflare at deploy (10061), so the
     release is checked here, against the bundles that would ship (built afresh, never read from source or `dist/`). Red
     by name until agent-runner exports `RemoteSession` (agent-worker's REMOTE). */
  const { findings, unchecked } = await releaseBindingFindings(buildable);
  show(findings.map((f) => f.text));
  t("R39: every service and Durable Object binding, container class and migration class of the plane and each member is exported by the release's bundles", findings.map((f) => f.text), []);
  t("R39: every bundle was built here to read its exports", unchecked.map((u) => `${u.name}: ${u.reason}`), []);
}

console.log("\n--- 10 · every freshly built fleet bundle is pure ASCII (R2; G39), and its manifest records the recipe ---");
{
  /* One character above U+007F anywhere makes V8 hold the whole script two bytes a character (36 MB of the plane's 86 MB idle). */
  for (const m of buildable) {
    const first = fresh(m);
    if (!first) continue;
    const bytes = first.built.bytes;
    let at = -1;
    for (let i = 0; i < bytes.length; i++) if ((bytes[i] ?? 0) > 0x7f) { at = i; break; }
    t(`R2: ${m.name}'s fresh bundle holds no byte over 0x7F`, at, -1);
    t(`R2: ${m.name}'s fresh manifest records the ASCII recipe`, first.manifest.recipe.ascii, { ...ASCII_RECIPE });
  }
}

console.log(`\nfleetbundles: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
