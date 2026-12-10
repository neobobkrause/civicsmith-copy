/* GATE: never-cache (history) — M0-126, BOB #30 (TREE-SHARING §3a condition 1): its verdict reads git show of released commits' RELEASE.json, which no
   result key can name; traced 2026-09-23.
   READS NO LIVE REF — M0-136, 2026-09-23. What it reads: `git show <commit>:release/…` for the commit ids NAMED in
   `RELEASES` below (36 calls a run, 18 full 40-hex ids — content-addressed, so the same bytes in every clone that has
   them), and nothing of `origin/*`, `coord`, `FETCH_HEAD` or `ls-remote`; no fetch. HOW CHECKED: this file and the two
   modules it imports (`../stdio.mjs`, `../sandbox.mjs`; the plane bundle it boots is read from git, not imported) grepped
   for `execFileSync`/`spawnSync`/`git` and for those ref tokens — one site, `gitShow`; and the suite run with a logging
   `git` first on PATH: every call is `show <named id>:release/…`. The CLOCK: the plane it boots under miniflare reads the
   wall clock as every plane suite does; no arm here compares a date. */
/* NEGATIVE CONTROL: `node test/migrate-released.control.mjs [arm]` from `bio-plane/` re-ran every arm in one step (the driver was deleted in T20; what follows is the record of its run). DECLARED BEFORE ARMING, then MEASURED 2026-09-18 by the REC-143 worker, every restore sha256 MATCH / content IDENTICAL: (a) `baseline` — nothing armed -> green: MEASURED 201 pass, 0 fail. (b) `alterafter` — THIS EXACT BUG: the pre-schema `addColumns()` removed, so the additive list runs only AFTER the schema, as it did in 0.59.0-0.63.0 -> every store 0.58.0 wrote (born on 0.58.0, and each of the five 0.58.0 -> withdrawn -> 0.58.0 paths) FAILS naming `no such column: content_id`; MUST NOT FAIL: section 0, section 1 (the released bytes still match their manifests), and the five stores BORN on 0.59.0-0.63.0, whose tables already carry the column. MEASURED 135 pass, 66 fail, the one engine error in any `got` line `no such column: content_id`, and NO failure outside the six 0.58.0-written stores — as declared. (c) `nosecondpass` — the post-schema `addColumns()` removed -> a FRESH store bricks (the post-schema `bundles_<col>` indexes meet a `bundles` with none of its list-only columns), so section 0's reference FAILS: MEASURED 176 pass, 25 fail, engine error `no such column: schema_id`; the three section-0 assertions, plus two per migrated store (`no table a fresh store lacks`, against the empty reference, and `op=selftest`, whose scratch store is a fresh one). The fix is two passes and each is load-bearing. (d) `percolumn` — OVER-STRICTNESS: a DIFFERENT correct fix, only the three sweep-found columns added before the schema (the per-column special case this item declined) -> MUST PASS, because the suite tests what a store does and not how `#migrate` is spelled: MEASURED 201 pass, 0 fail. FIRST RUN, RECORDED RATHER THAN SMOOTHED: the driver's engine-error scan read the WHOLE output and named `no such column: content_id` on the BASELINE — the suite's own labels on the upgrade-path REPRODUCTION assertions quote the error they reproduce. It now reads `got` lines only. (e) `firstbootalways` and (f) `firstbootnever` — THE D-436 BOOT ARM, DECLARED BEFORE ARMING by DIST #4 on 2026-09-22, at 13 RELEASES rows (0.70.0 added) and so 18 migrated stores (13 born on a release, 5 withdrawn paths): (e) the first-boot witness forced TRUE -> every store a released plane wrote records the bound name at the current plane’s boot -> FAILS the two D-436 assertions per migrated store, 36 in all, and NOTHING ELSE: declared 321 pass, 36 fail; (f) the witness forced FALSE -> a store born on the current plane records nothing -> FAILS section 0’s D-436 POSITIVE arm ALONE: declared 356 pass, 1 fail. The other arms move by arithmetic, declared: baseline 357 pass, 0 fail (320 = 303 + the 0.70.0 row’s 17, then +1 fresh arm and +2 per migrated store); alterafter 279 pass, 78 fail (254/66 with the row, then the six 0.58.0-written stores that brick FAIL both new assertions, +12, and the other twelve and the fresh arm pass, +25). MEASURED 2026-09-22 by DIST #4 with the driver, every restore sha256 MATCH (store.mjs ceecd020…), each AS DECLARED: baseline 357 pass, 0 fail; alterafter 279/78 (the six 0.58.0-written stores, 13 assertions each, engine `no such column: content_id`); firstbootalways 321/36, the 36 D-436 assertions ALONE (18 stores x first and second boot); firstbootnever 356/1, the POSITIVE arm ALONE; and, undeclared but measured, nosecondpass 317/40 (REC-143’s structure at 18 stores — the three section-0 assertions and two per migrated store — plus the positive arm, whose fresh store bricks) and percolumn 357/0, the over-strictness arm still PASSING. */
/* REC-143 — A STORE WRITTEN BY A RELEASED PLANE BOOTS ON THIS ONE.
 *
 * WHY THIS SUITE EXISTS. Every release from 0.59.0 to 0.63.0 BRICKED an existing
 * store: `#migrate` ran the whole schema before its additive ALTER list, the schema
 * carried an index on a column only that list adds, and on a store created before
 * the column existed the index threw inside `blockConcurrencyWhile`. The Durable
 * Object then answered nothing. **The battery never saw it because every suite
 * builds a FRESH store**, and a fresh store gets every column from CREATE TABLE.
 * DIST found it live on biosmoke7, at 0.62.0.
 *
 * SO THE FIXTURE IS THE RELEASED PLANE ITSELF, NOT A SCHEMA SOMEBODY TYPED. For each
 * release a group may hold, the SIGNED BUNDLE is read out of git at the commit that
 * carries that release's manifest, its sha256 is checked against the manifest's own
 * `sha256`, and THAT plane builds and writes the store. Then the current plane boots
 * on the same storage. A suite that built the old shape by hand could agree with
 * itself for free; the released bytes cannot, because nobody here chose them.
 *
 * WHAT IT ASSERTS, per release: (1) the old plane made a store and wrote rows into
 * it; (2) the current plane ANSWERS on that store — `op=bootstrap`, `op=stats` and
 * `op=audit` all reach the Durable Object, and `op=selftest` answers; (3) the
 * migrated store has EXACTLY THE SHAPE A FRESH ONE HAS — every table, every column
 * (read with `table_xinfo`, so a generated column is seen), every index and trigger
 * a fresh store holds, and no table a fresh store lacks; (4) the rows the old plane
 * wrote survive, value for value; (5) a SECOND boot is clean.
 *
 * Property (3) is the general form of the sweep: it catches an ALTER-added column a
 * schema statement depends on (this defect), AND the reverse — a column the schema
 * assumes that nothing ever adds to an old table — with no list anybody maintains.
 *
 * WHAT IT CANNOT SEE: a store shape no release in RELEASES produced (a store born on
 * a release before 0.58.0 and never upgraded is not driven here — 0.58.0 is the last
 * release known to boot, so it is the floor a group can be standing on), and data
 * semantics beyond the rows seeded below. AND THE REFERENCE IS BUILT BY THE CODE UNDER
 * TEST: a defect that left a fresh store and a migrated one lacking the SAME thing
 * would compare equal here. That half is every other suite's, which all build fresh.
 *
 * TWO PATHS PER STORE A GROUP MAY HOLD. Sections 2-7: a store BORN on each release.
 * Sections 8-12: the path a group actually walked — born on 0.58.0, upgraded to a
 * withdrawn release (whose own bytes must brick it, the reproduction), rolled back to
 * 0.58.0 as DIST rolled biosmoke7 back, then upgraded to this plane.
 */
import "../stdio.mjs";                 /* D-282: a suite's own exit must not discard the suite's own output */
import "../sandbox.mjs";               /* D-186: owns $TMPDIR for this process and removes it on exit */
import { Miniflare } from "miniflare";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { createHash } from "node:crypto";
/** @import { Response } from "miniflare" */

/* ------------------------------------------------------------------ reading what the planes answer
 *
 * The planes' answers and the store's rows are this module's own (R2: what its own door answers its tests): read member
 * by member, as the plain reads they replace read them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let here = v;
  for (const k of path) {
    if (here === null || here === undefined) throw new TypeError(`Cannot read properties of ${here} (reading '${k}')`);
    here = isMembers(here) ? here[k] : undefined;
  }
  return here;
};
/** `v?.k`: null or undefined reads undefined. @param {unknown} v @param {string} k @returns {unknown} */
const atOpt = (v, k) => (v === null || v === undefined ? undefined : at(v, k));
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** A list the code below walks or maps; anything else throws a TypeError, as walking it did.
 *  @param {unknown} v @param {string} what @returns {unknown[]} */
const listOf = (v, what) => {
  if (!isList(v)) throw new TypeError(`${what} is not iterable`);
  return v;
};
/** What `sha` hashes: a text or bytes; anything else throws a TypeError, as hashing it did.
 *  @param {unknown} v @returns {string | Uint8Array} */
const hashable = (v) => {
  if (typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError(`The "data" argument must be of type string or an instance of Buffer, TypedArray, or DataView. Received ${v}`);
};

const LEGACY_DIR = new URL("../", import.meta.url);   /* moved to test/system/ (K612): its relative reads resolve from bio-plane/test/ */
const ROOT = fileURLToPath(new URL("..", LEGACY_DIR));
/** @param {string} f */
const SRC = (f) => fileURLToPath(new URL("../../src/" + f, import.meta.url));

let pass = 0, fail = 0;
/** @param {string} label @param {unknown} got @param {unknown} want */
const t = (label, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${ok ? "" : `\n         want ${JSON.stringify(want)}\n         got  ${String(JSON.stringify(got)).slice(0, 1500)}`}`);
  ok ? pass++ : fail++;
};
/** @param {unknown} v */
const sha = (v) => createHash("sha256").update(hashable(v)).digest("hex");
const NOW = "2026-09-18T00:00:00Z";

/* THE RELEASES A GROUP MAY HOLD. 0.58.0 is the last release that boots an existing
   store and the one DIST rolled back to; 0.59.0-0.63.0 are the five WITHDRAWN from
   `release/` (d86b27ea). Pinned by COMMIT rather than by tag, because a clone need not
   carry tags and a tag can be moved; the commit named is the one whose `release/`
   holds that version's manifest. 0.58.0 is `db7589b8`, the manifest commit the row
   names — its bundle is byte-identical to the one at the `v0.58.0` tag (9ed18019),
   measured 2026-09-18. */
/** @type {[string, string][]} each release's version and the commit whose `release/` holds it */
const RELEASES = [
  ["0.58.0", "db7589b80c1d126e8d6345033b70319ef9d1e3a2"],
  ["0.59.0", "c53d9d926368ba75275bc2f641a9d337690914bb"],
  ["0.60.0", "76b2a5c64ebd99a944b7a10d28b620390997d95e"],
  ["0.61.0", "b57b8de21382163a2d73ef319ee481ae7418854c"],
  ["0.62.0", "2773ee2751bc0b3a54c755d177d9280e83535760"],
  ["0.63.0", "3d941c08b2aba5bfa9b639575159b59b3d21ec37"],
  /* 0.64.0: the first release that boots every store above, deployed and live-verified
     2026-09-19; the commit is dist/cut-0.64.0's cut, whose release/ holds it (DIST). */
  ["0.64.0", "a8bc9d91eca9f6f30aff2133f608ad423dc5e411"],
  /* 0.65.0: deployed and live-verified 2026-09-19 (REC-145 and D-431 disclosure closings,
     REC-141 + UI-66); the commit is dist/cut-0.65.0's cut, whose release/ holds it (DIST).
     It boots every store above, so it belongs in RELEASES and NOT in WITHDRAWN. */
  ["0.65.0", "22a72fa1454e4f801fd78d486c111a86f69452a9"],
  /* 0.66.0: deployed and live-verified 2026-09-19 (REC-152 and REC-153, two AUTHORITY
     closings, REC-152 also DISCLOSURE); the commit is dist/cut-0.66.0's cut, whose
     release/ holds it (DIST). It boots every store above: RELEASES, NOT WITHDRAWN. */
  ["0.66.0", "75069c8115f09821688722825ebf9fb10029891a"],
  /* 0.67.0: deployed and live-verified 2026-09-19 (REC-151, an AUTHORITY/DISCLOSURE
     closing: op=allocid refuses every gated prefix, ids mint opaque); the commit is
     dist/cut-0.67.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.67.0", "527257198d5026325bb8653f3b3bd6b7cde80fde"],
  /* 0.68.0: deployed and live-verified 2026-09-20, the first BATCH (IC-55 / D-270+UI-72,
     IC-166 / REC-135, IC-167 / REC-146); the commit is dist/cut-0.68.0's cut, whose
     release/ holds it. It boots every store above: RELEASES, NOT WITHDRAWN. */
  ["0.68.0", "49c4b400ab87bb52821a1eef19d8109a02d2778b"],
  /* 0.69.0: deployed and live-verified 2026-09-21 (D-136 / IC-168, a CUT NOW: the §4.7
     vote and §4.9 capability edit an operator token could forge); the commit is
     dist/cut-0.69.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.69.0", "37d5680859f94f22623fdea1b34b99a2550c518e"],
  /* 0.70.0: deployed and live-verified 2026-09-21 (REC-156 / IC-171, a CUT NOW: the §4.7
     endorsement op=memberadd let a caller forge); the commit is dist/cut-0.70.0's cut, whose
     release/ holds it. RELEASES, NOT WITHDRAWN. It is the LAST release before D-436 (IC-172),
     so its store is the one the D-436 boot arm below most needs: a group standing on it now. */
  ["0.70.0", "072bb9f3a414af8c4ff05ae9ddc443aa0f88454a"],
  /* 0.71.0: deployed and live-verified 2026-09-22 (a BATCH: D-436 / IC-172, the producing group
     recorded once per store, and D-434); the commit is dist/cut-0.71.0's cut, tag v0.71.0, whose
     release/ holds it. RELEASES, NOT WITHDRAWN. The FIRST release that records a producing group,
     so its store is the first the boot arm meets already holding one. */
  ["0.71.0", "9439431e0462522a52c46932985c3ad2eebcf1c7"],
  /* 0.72.0: deployed and live-verified 2026-09-23 (REC-165 / IC-176, a CUT NOW: a production names only a
     RUNNING run its caller holds); the commit is dist/cut-0.72.0's cut, whose release/ holds it. RELEASES,
     NOT WITHDRAWN. It records a producing group at a store's first boot, as 0.71.0 does. */
  ["0.72.0", "b942d97308195a644f5c2ecb3ba79967ce7548ef"],
  /* 0.73.0: deployed and live-verified 2026-09-23 (REC-168 / IC-178, a CUT NOW: op=capturerequest names a run
     its caller holds); the commit is dist/cut-0.73.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.73.0", "d25684919e6748b92acbc080bca8dc2141273c44"],
  /* 0.74.0: deployed and live-verified 2026-09-23 (D-442 / IC-179, a CUT NOW: publishing writes nothing on a
     member finding); the commit is dist/cut-0.74.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.74.0", "cacebb12b7b42f4825238348c4f1e834e9a2c168"],
  /* 0.75.0: deployed and live-verified 2026-09-23 (D-85 / IC-181, a CUT NOW: an `ai` credential opens a question
     only inside a RUNNING run it holds); the commit is dist/cut-0.75.0's cut, whose release/ holds it. RELEASES. */
  ["0.75.0", "90bd64518626f0f146660a128738c24685a4a501"],
  /* 0.76.0: deployed and live-verified 2026-09-23 (REC-169 / IC-184, a CUT NOW; with D-116, REC-170, DIST-6); the
     commit is dist/cut-0.76.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.76.0", "4494f725e017b557336902012b263c49b29afe5e"],
  /* 0.77.0: deployed and live-verified on biosmoke7 2026-09-23 (REC-171 / IC-186, a CUT NOW); its pointer was HELD
     (never offered to groups) until REC-173, but biosmoke7's stores booted on it. The commit is dist/cut-0.77.0's cut. */
  ["0.77.0", "6b0beb8e7d321fe96d64de5e5b3aefa291b41599"],
  /* 0.78.0: deployed and live-verified on biosmoke7 2026-09-23 (REC-172 / IC-188, a CUT NOW; carried REC-171, REC-173,
     REC-174); its pointer landed at 38b49c50. The commit is dist/cut-0.78.0's cut, whose release/ holds it. */
  ["0.78.0", "dfe9858c89810a49422ee071c4f0bf92c0c2f297"],
  /* 0.79.0: deployed and live-verified on biosmoke7 2026-09-24 and distributed to groups; the commit is
     dist/cut-0.79.0's cut, whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.79.0", "dd324152c9d999b9a0cc8cadc99947c15bebdd88"],
  /* 0.80.0: deployed to biosmoke7 2026-10-06 (K1717) and NOT distributed (K1718, K1759), but biosmoke7's store
     migrated and was written on it, as 0.77.0's was; the next release boots on that store. The commit is
     dist/cut-0.80.0's cut (never merged to main), whose release/ holds it. RELEASES, NOT WITHDRAWN. */
  ["0.80.0", "e34406635f65c9c64c86e963e94d73ec7ae61f1c"],
  /* 0.81.0: deployed to biosmoke7 2026-10-08 (K2110) and not distributed; biosmoke7's store migrated and was written
     on it, so 0.82.0 boots on that store. The commit is dist/cut-0.81.0's re-signed cut (K1922), whose release/ holds it. */
  ["0.81.0", "23cc7807f79db86dd0229824abf0fd5936cde943"],
  /* 0.82.0: deployed to biosmoke7 2026-10-12 (K2943) and not distributed; biosmoke7's store migrated and was written
     on it, so 0.83.0 boots on that store. The commit is dist/cut-0.82.0's signed cut (K2938, K2939), whose release/
     holds it. */
  ["0.82.0", "ff78c6607f039557ccea90c039e5e1346e33caf5"],
  /* 0.83.0: deployed to biosmoke7 2026-10-12 (K3048) and not distributed; biosmoke7's store migrated and was written
     on it, so 0.84.0 boots on that store. The commit is dist/cut-0.83.0's signed cut (K3048), whose release/ holds it. */
  ["0.83.0", "add6de3bde7bbb0c65c1dc55cf72406a994d371a"],
  /* 0.84.0: deployed to biosmoke7 2026-10-14 (K3237) and not distributed; biosmoke7's store migrated and was written
     on it, so 0.85.0 boots on that store. The commit is dist/cut-0.84.0's signed cut with the installer's embed
     (K3235), whose release/ holds it. */
  ["0.84.0", "396d992d316a9a61e1127ae801be5a5805f4bce9"],
  /* 0.85.0: deployed to biosmoke8 2026-10-14 to 2026-10-16 (K3569, K3581) and not distributed; biosmoke8's store migrated and
     was written on it, so 0.86.0 boots on that store. The commit is dist/cut-0.85.0's signed cut with the installer's
     embed (step 8), whose release/ holds it. */
  ["0.85.0", "1053faa726f56a1e322ff64ad9243eb0adab6e90"],
  /* 0.86.0: deployed to biosmoke8 from 2026-10-20 (K4176, K4178) and the release installed by the installer since; biosmoke8's
     store migrated and was written on it, so 0.87.0 boots on that store. The commit is dist/cut-0.86.0's signed cut with the
     installer's embed, whose release/ holds it. */
  ["0.86.0", "1a1715414958c6d99ca2ecd14b320b360266149f"],
];
/** @param {string} commit @param {string} path */
const gitShow = (commit, path) =>
  execFileSync("git", ["show", `${commit}:${path}`], { cwd: ROOT, maxBuffer: 64 << 20 });
/* Whether this checkout HOLDS a release's commit (`git cat-file -e`, which reads the object store and no ref). A release cut
   on a branch that was never merged (0.77.0, 0.80.0) is in no clone made from the main line, and no fetch here can bring it:
   that release is printed as NOT READ below and is no failure (ARCH's decision "Stores written by past releases", as rewritten
   10 Dec 2026). A release whose commit is held is read and tested as before, and its unreadable bundle is still a failure. */
/** @param {string} commit @returns {boolean} */
const holds = (commit) => {
  try { execFileSync("git", ["cat-file", "-e", `${commit}^{commit}`], { cwd: ROOT, stdio: "ignore" }); return true; }
  catch { return false; }
};

const TOK = { ADMIN_TOKEN: "adm-rec143-migrate-fixture", MEMBER_TOKEN: "mem-rec143-migrate-fixture",
              PROBE_TOKEN: "prb-rec143-migrate-fixture", AI_TOKEN: "ai-rec143-migrate-fixture" };

/* A probe beside the plane, so the store's own SQLite can be read. It subclasses the
   plane's Store and adds ONE route; every other request is the plane's own. The
   class name is the same for the old plane and the new, so both address ONE store. */
/** @param {string} planeSpec @param {string} storeSpec */
const probe = (planeSpec, storeSpec) => `
import worker from ${JSON.stringify(planeSpec)};
import { Store } from ${JSON.stringify(storeSpec)};
export class ProbeStore extends Store {
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/rawsql") {
      const { sql, args = [] } = await req.json();
      /* The released planes' Store held \`this.sql\`; the current one (plane R1, T51) reads its SQLite as \`this.ctx.storage.sql\`. */
      try { return Response.json({ ok: true, rows: [...(this.sql ?? this.ctx.storage.sql).exec(sql, ...args)] }); }
      catch (e) { return Response.json({ ok: false, error: String(e && e.message || e) }); }
    }
    return super.fetch(req);
  }
}
export default {
  async fetch(req, env, ctx) {
    if (new URL(req.url).pathname === "/rawsql")
      return env.STORE.get(env.STORE.idFromName("bio")).fetch(req);
    return worker.fetch(req, env, ctx);
  },
};
`;
/* D-436 (IC-172) — THE INSTALLER'S NAME IS BOUND, AS EVERY INSTANCE BINDS IT. Added by DIST #4 on
   2026-09-22, the cut that ships D-436. The current plane records a store's producing group ONCE, at
   the store's first boot, from INSTANCE_NAME (decision (a)), and a store that ALREADY held the schema
   records NOTHING at boot even with the name bound (decision (b)) — because an instance's worker name
   need not be its group's slug: this project's own instance is the worker `biosmoke7` and its group is
   `believe-in-oakland`. Every released plane below ran with INSTANCE_NAME bound (it names the user
   agent), and the deploy that ships D-436 boots every such store with it still bound. A store that
   recorded the worker name at that boot could never be seeded with its group: the seed is write-once
   (C-64.3). IC-172 states what its own suite cannot see — "no pre-D-436 build is cut" — and every row
   in RELEASES is one. So the name is bound for the old planes and the current one alike, and
   `verifyCurrent` asserts the store records nothing; section 0 asserts the positive half on a fresh
   store, so the absence is not an artifact of the binding going unread. A worker name, not a group's. */
const INSTANCE = "released-store-worker";
/* The first release that records a producing group at a store's first boot (D-436, IC-172). */
/** @param {string} v */
const recordsGroup = (v) => { const [a, b, c] = v.split(".").map(Number); return Number(a) > 0 || Number(b) > 71 || (b === 71 && Number(c) >= 0); };
/** @param {string} scriptPath @param {string} script @param {string} persist @param {string} version */
const boot = (scriptPath, script, persist, version) => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath, script,
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "ProbeStore", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ...TOK, VERSION: version, INSTANCE_NAME: INSTANCE },
  defaultPersistRoot: persist,
});
/** @param {string} persist */
const bootCurrent = (persist) =>
  boot(SRC("rec143-migrate-probe.mjs"), probe("./plane/index.mjs", "./plane/index.mjs"), persist, "current");   /* T12 B6, 2026-09-29 (K414, INSTANCE-SETUP #1 J5): the store as the plane starts it, instance-setup registering promotion's producingGroup */

/* A RESPONSE THAT IS NOT JSON IS AN ANSWER, NOT A CRASH — `content-chain-kind`'s rule:
   a bricked Durable Object answers with an error page, and `.json()` on it would end
   the module with no tally, which names nothing. */
/** @param {Response} res @returns {Promise<unknown>} */
const asJson = async (res) => { const txt = await res.text();
  // fixtures-own: harness the test's own report of a body that is not JSON (a bricked object's error page), made at the transport, never a module's answer
  try { return JSON.parse(txt); } catch { return { ok: false, status: res.status, error: `non-JSON ${res.status}: ${txt.slice(0, 300)}` }; } };
/* HOW A CREDENTIAL TRAVELS (admission R5, R20; K2166). A RELEASED plane is driven as it shipped: its credential in the
   address (`?token=`), the member binding its default. The CURRENT plane reads a credential only from the
   `Authorization` header, never the address, and retires the shared member key (`MEMBER_TOKEN_RETIRED`), so a call the
   released planes made with the member binding is made with the administrator's binding, in the header. */
/**
 * A plane's door as this suite drives it: raw SQL on the probe's store, an op read and an op posted, each answer read
 * as unknown.
 * @typedef {{raw(sql: string, ...args: unknown[]): Promise<unknown>, get(op: string, qs?: string, tok?: string): Promise<unknown>,
 *   post(op: string, body: unknown, tok?: string): Promise<unknown>}} Client
 */
/** @param {Miniflare} mf @param {{current?: boolean}} [o] @returns {Client} */
const client = (mf, { current = false } = {}) => {
  const MEMBER = current ? TOK.ADMIN_TOKEN : TOK.MEMBER_TOKEN;
  /** What a call sends past its credential: none (a GET), or a method and a body.
   *  @param {string} op @param {string} qs @param {string | undefined} tok @param {{method: string, body: string}} [init] */
  const call = (op, qs, tok, init) => {
    const t = tok === undefined ? MEMBER : tok;
    if (!current) {
      const url = `http://x/api/?op=${op}&token=${t}&${qs}`;
      return init === undefined ? mf.dispatchFetch(url, {}) : mf.dispatchFetch(url, { method: init.method, body: init.body });
    }
    const url = `http://x/api/?op=${op}&${qs}`;
    if (!t) return init === undefined ? mf.dispatchFetch(url, {}) : mf.dispatchFetch(url, { method: init.method, body: init.body });
    return init === undefined ? mf.dispatchFetch(url, { headers: { authorization: `Bearer ${t}` } })
      : mf.dispatchFetch(url, { method: init.method, body: init.body, headers: { authorization: `Bearer ${t}` } });
  };
  return {
    raw: async (sql, ...args) => asJson(await mf.dispatchFetch("http://x/rawsql",
      { method: "POST", body: JSON.stringify({ sql, args }) })),
    get: async (op, qs = "", tok = undefined) => asJson(await call(op, qs, tok)),
    post: async (op, body, tok = undefined) => asJson(await call(op, "", tok, { method: "POST", body: JSON.stringify(body) })),
  };
};
/** @param {unknown} r */
const errOf = (r) => r && (at(r, "error") || at(r, "reason") || at(r, "code")) ? String(at(r, "error") || at(r, "reason") || at(r, "code")) : null;
/* op=instancegroup's answer, unwrapped as instance-group.test.mjs's `rP` does; null-tolerant, so a
   store that answers nothing NAMES the assertion instead of ending the module on a TypeError. */
/** @param {Client} c @returns {Promise<unknown[]>} */
const groupOf = async (c) => {
  const r = await c.get("instancegroup", "", TOK.ADMIN_TOKEN);
  const g = (r && typeof r === "object" && at(r, "result") && typeof at(r, "result") === "object") ? at(r, "result") : r;
  return [atOpt(g, "ok") ?? null, atOpt(g, "group") === undefined ? errOf(g) ?? "absent" : at(g, "group"), atOpt(g, "source") ?? null];
};

/* The store's SHAPE: every table (with every column, hidden ones included), every
   index and every trigger, by name. SQLite's own and Cloudflare's internal tables
   are not the schema's and are left out. */
/** A store's shape: each table's columns by its name, and each index, trigger and view as `type:name`; or the error
 *  that kept it from being read. @typedef {{tables?: {[table: string]: unknown[]}, others?: string[], error?: unknown}} Shape */
/** @param {Client} c @returns {Promise<Shape>} */
const shapeOf = async (c) => {
  const m = await c.raw(`SELECT type, name, tbl_name FROM sqlite_master
                          WHERE name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY type, name`);
  if (!at(m, "ok")) return { error: at(m, "error") };
  /** @type {{[table: string]: unknown[]}} */
  const tables = {};
  /** @type {string[]} */
  const others = [];
  for (const r of listOf(at(m, "rows"), "m.rows")) {
    if (at(r, "type") === "table") {
      const x = await c.raw(`PRAGMA table_xinfo(${at(r, "name")})`);
      tables[String(at(r, "name"))] = listOf(at(x, "rows") || [], "x.rows").map((k) => at(k, "name")).sort();
    } else if (at(r, "type") === "index" || at(r, "type") === "trigger" || at(r, "type") === "view") others.push(`${at(r, "type")}:${at(r, "name")}`);
  }
  return { tables, others: others.sort() };
};

/** @param {string} id */
const infoMd = (id) => ["---",
  `id: ${id}`, "object_type: information", "schema: information@1",
  `title: "Info ${id}"`, "current_state: collected", "prior_state: null",
  `created: "${NOW}"`, `last_updated: "${NOW}"`,
  "produced_by:", "  mode: assisted", "  capability_tier: session",
  "group: believe-in-oakland", "references: []", "state_history: []",
  "annotations_open: 0",
  "reeval_pending:", "  flag: false", "  since: null", "  source: null",
  "visuals: []", "criticality: supporting", "source_status: unchanged",
  "source:", "  locator: in hand", "  authority: synthetic", `  retrieved: ${NOW}`,
  "monitoring:", "  enabled: false", "  frequency: none",
  "---", "", "## Summary", "", "A captured document.", "",
  "## Provenance Notes", "", "## Session Log", "", "## Review Notes", ""].join("\n");

/* ==================================================================== 0
 * THE REFERENCE: a store the CURRENT plane builds fresh. The shape every migrated
 * store must equal.
 * ================================================================== */
console.log("\n--- 0. the reference shape: a fresh store on the current plane ---");
const freshMf = bootCurrent(mkdtempSync(join(tmpdir(), "rec143-fresh-")));
const FRESH = await shapeOf(client(freshMf, { current: true }));
/* D-436's POSITIVE half, on the one store in this suite the current plane is BORN on: its first boot
   records the bound name. Without this, every "records NOTHING" below would pass just as well if the
   binding never reached the store — a uniformly absent answer and a correct rule look identical. */
const FRESH_GROUP = await groupOf(client(freshMf, { current: true }));
await freshMf.dispose();
const freshTables = Object.keys(FRESH.tables || {});
console.log(`    fresh store: ${freshTables.length} tables, ${(FRESH.others || []).length} indexes/triggers/views`);
t("ARMED: the fresh reference store answered its own schema", FRESH.error ?? null, null);
/* Floored, because a shape comparison against an EMPTY reference passes for free. */
t("ARMED: the fresh reference is non-trivial (>= 80 tables, >= 100 indexes and triggers)",
  [freshTables.length >= 80, (FRESH.others || []).length >= 100], [true, true]);
t("ARMED: the fresh reference carries the three indexes the sweep found on list-added columns",
  ["index:inquiry_basis_content", "index:inquiry_basis_version_legs_content", "index:reading_text_source_cal"]
    .map((n) => (FRESH.others || []).includes(n)), [true, true, true]);
t(`D-436 POSITIVE: a store BORN on the current plane records the bound INSTANCE_NAME ('${INSTANCE}') at its first boot, `
  + "source bootstrap — so the binding reaches the store in this harness",
  FRESH_GROUP, [true, INSTANCE, "bootstrap"]);

/* ==================================================================== 1
 * THE FIXTURES: each release's SIGNED bytes, read from git and checked against the
 * manifest that release shipped with.
 * ================================================================== */
console.log("\n--- 1. the fixtures are the signed releases, read from git ---");
/** @type {{[version: string]: string}} each release's folder, by its version */
const PLANE = {};
/** @type {string[]} the releases whose commit this checkout does not hold: not read, and no failure */
const NOT_READ = [];
for (const [version, commit] of RELEASES) {
  if (!holds(commit)) {
    console.log(`  NOT READ  ${version}: this checkout does not hold its commit ${commit.slice(0, 8)}, so no store born on it is tested here`);
    NOT_READ.push(version);
    continue;
  }
  /** @type {string} the bundle as the host describes what `git show` hands back */
  let bundle;
  /** @type {unknown} */
  let manifest;
  try {
    bundle = gitShow(commit, "release/bio-plane.bundled.mjs");
    manifest = JSON.parse(gitShow(commit, "release/RELEASE.json").toString());
  } catch (e) {
    /* NOT A SKIP. A clone without this history cannot run the regression this item
       exists for, and a green run that silently did not drive it is the failure the
       old battery's named-skip rule refused. */
    t(`${version}: the released bundle and manifest are readable from git at ${commit.slice(0, 8)}`,
      String(e && at(e, "message") || e).slice(0, 200), "readable");
    continue;
  }
  t(`${version}: the fixture IS the signed release — the manifest at ${commit.slice(0, 8)} names this version, and the bytes hash to its sha256`,
    [at(manifest, "version"), at(manifest, "asset"), sha(bundle), bundle.length],
    [version, "bio-plane.bundled.mjs", at(manifest, "sha256"), at(manifest, "bytes")]);
  const dir = mkdtempSync(join(tmpdir(), `rec143-plane-${version}-`));
  writeFileSync(join(dir, "plane.mjs"), bundle);
  PLANE[version] = dir;
}
t("ARMED: every release in the list whose commit this checkout holds is a fixture", Object.keys(PLANE).length, RELEASES.length - NOT_READ.length);
/** @param {string} version @param {string} persist */
const bootRelease = (version, persist) => {
  const dir = PLANE[version];
  if (dir === undefined) throw new TypeError('The "path" argument must be of type string. Received undefined');
  return boot(join(dir, "probe.mjs"), probe("./plane.mjs", "./plane.mjs"), persist, version);
};

/* THE OLD PLANE writes the store: one document promoted THROUGH ITS OWN OP, and a
   basis leg and a version leg written in its own column set — the two tables whose
   `content_id` index bricked 0.59.0-0.63.0. Raw, because an inquiry's leg must exist
   BEFORE the migration runs and the old plane is the only writer that can put one
   there. Returns the rows the migration must preserve, read back from the old plane. */
const ROWS_Q = [
  "SELECT bundle_id, bundle_sha, current_state FROM bundles ORDER BY bundle_id",
  "SELECT bundle_id, ord, target_id, role, grade, grade_axis, grade_source, note, at FROM inquiry_basis ORDER BY bundle_id, ord",
  "SELECT bundle_id, name, ord, target_id, role, note, ground FROM inquiry_basis_version_legs ORDER BY bundle_id, name, ord",
  "SELECT count(*) AS n FROM files",
  "SELECT count(*) AS n FROM manifest",
];
let seq = 0;
/** What a seeded store holds for the current plane to keep: the document, its text as submitted and as the old plane
 *  served it, the producing group it recorded, and the rows it wrote.
 *  @typedef {{DOC: string, text: string, served: unknown, groupBefore: unknown[], rows: unknown[]}} Seeded */
/** @param {string} label @param {string} version @param {string} persist @returns {Promise<Seeded>} */
const seed = async (label, version, persist) => {
  const mf = bootRelease(version, persist);
  /* From 0.82.0 a RELEASED plane reads its credential only from the `Authorization` header and retires the shared member
     key (admission R5, R20, K2166, shipped in 0.82.0), so it is driven as the current plane is; earlier ones as they shipped. */
  const [maj, min] = version.split(".").map(Number);
  const c = client(mf, { current: Number(maj) > 0 || Number(min) >= 82 });
  const DOC = `INFO-2026-9143-${String(++seq).padStart(2, "0")}`;
  const text = infoMd(DOC);
  const pr = await c.post("promote", {
    bundleId: DOC, base: null, snapKey: `20260918T${String(100000 + seq)}Z_${sha(label).slice(0, 8)}`,
    /* The meta's title is the document's own (`Info <id>`): 0.80.0 refuses an envelope title the document does not
       bear (C-86.3, ENVELOPE_TITLE_DISAGREES; K1901), and every earlier release takes it as the same name. */
    meta: { object_type: "information", group: "believe-in-oakland", title: `Info ${DOC}`,
            current_state: "collected", created: NOW, last_updated: NOW },
    files: [{ path: "bundle.md", text, bytes: text.length, sha256: sha(text) }], register: [] });
  /* The promotion's own verdict, inside the door's envelope when the release wraps it (`{ok, result: {ok, …}}`): the
     envelope's `ok` says only that the store answered, so it alone would arm this on a refused promotion (K1901). */
  const result = pr && at(pr, "result");
  const promoted = result && typeof result === "object" && "ok" in result ? result : pr;
  t(`${label}: ARMED — ${version} promoted a document through its own op`, at(promoted, "ok") === true ? true : errOf(promoted) ?? at(promoted, "ok"), true);
  const legs = [
    await c.raw(`INSERT INTO inquiry_basis (bundle_id,ord,target_id,target_type,role,grade,grade_axis,grade_source,note,at,ground)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?)`, "INQ-2026-9143", 0, DOC, "information", "supports",
                "B", "capture", "capture", "rec143 legacy leg", NOW, null),
    await c.raw(`INSERT INTO inquiry_basis_version_legs (bundle_id,name,ord,target_id,target_type,role,grade,grade_axis,grade_source,note,at,ground)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, "INQ-2026-9143", "v1", 0, DOC, "information", "supports",
                null, null, null, "rec143 legacy version leg", NOW, "g1"),
  ];
  t(`${label}: ARMED — ${version}'s store took a basis leg and a version leg`, legs.map((r) => at(r, "ok") ? true : at(r, "error")), [true, true]);
  /* WHAT THE OLD PLANE STORED, read through its own op — the reference the upgrade must preserve.
     Corrected by DIST #5 at the 0.72.0 cut (the 0.71.0 row): this suite compared op=file after the
     upgrade against the text it SUBMITTED, which holds only while no release rewrites a document at
     promote. 0.71.0 does: it stamps the store's recorded producing group into the bytes (measured
     2026-09-23: its op=file answers `group: released-store-worker` where the submission said
     `group: believe-in-oakland`, and every release 0.58.0-0.70.0 answers the submission unchanged).
     The claim is that the upgrade preserves the OLD PLANE's bytes, so that is what is compared. */
  const f0 = await c.get("file", `id=${DOC}&path=bundle.md`);
  const served = at(at(f0, "result") ?? f0, "text") ?? null;
  t(`${label}: ARMED — ${version} serves the document it stored through its own op=file`, typeof served, "string");
  /* D-436 on a store born on a release that ALREADY records a producing group (0.71.0 and later):
     that release recorded its bound name at the store's own first boot (decision (a)), so the
     current plane must KEEP that value — not clear it, not re-decide it. Before 0.71.0 no plane
     records one, and the current plane must record none (decision (b)). */
  /** @type {unknown[]} */
  const groupBefore = recordsGroup(version) ? await groupOf(c) : [true, null, null];
  if (recordsGroup(version)) {
    t(`${label}: ARMED — ${version} recorded its bound name at the store's own first boot (decision (a))`,
      groupBefore, [true, INSTANCE, "bootstrap"]);
  }
  const before = await shapeOf(c);
  /** @type {unknown[]} */
  const rows = [];
  for (const q of ROWS_Q) rows.push(at(await c.raw(q), "rows") ?? null);
  await mf.dispose();
  t(`${label}: ARMED — the rows ${version} wrote are there to survive (a bundle, a leg, a version leg, its files)`,
    [atOpt(rows[0], "length"), atOpt(rows[1], "length"), atOpt(rows[2], "length"), Number(atOpt(atOpt(rows[3], "0"), "n") ?? 0) > 0], [1, 1, 1, true]);
  /* Printed rather than asserted: what the old shape lacks is the migration's work
     list, and it moves with every release — the point is to SEE it. */
  /** @type {string[]} */
  const missing = [];
  for (const [tb, cols] of Object.entries(FRESH.tables || {})) {
    const had = before.tables?.[tb];
    if (!had) { missing.push(`${tb}(new table)`); continue; }
    for (const col of cols) if (!had.includes(col)) missing.push(`${tb}.${col}`);
  }
  console.log(`    ${version}'s store lacks, against a fresh current store: ${missing.join(", ") || "(nothing)"}`);
  return { DOC, text, served, groupBefore, rows };
};

/* THE CURRENT PLANE on a store somebody else wrote: it answers, it has a fresh
   store's exact shape, the rows survive, and a second boot is clean. */
/** @param {string} label @param {string} persist @param {Seeded} seeded */
const verifyCurrent = async (label, persist, { DOC, served, groupBefore, rows }) => {
  let mf = bootCurrent(persist);
  let c = client(mf, { current: true });
  const bs = await c.get("bootstrap", "", "");
  t(`${label}: op=bootstrap REACHES THE STORE — never STORE_DID_NOT_ANSWER`,
    [at(bs, "ok") !== false || errOf(bs), JSON.stringify(bs).includes("STORE_DID_NOT_ANSWER")], [true, false]);
  const up = await c.raw("SELECT 1 AS up");
  t(`${label}: the Durable Object ANSWERS — its #migrate completed (a thrown migration is named here)`,
    at(up, "ok") ? true : at(up, "error"), true);
  const st = await c.get("stats");
  t(`${label}: op=stats answers from the store`, at(st, "ok") !== false ? true : errOf(st), true);
  const au = await c.get("audit", "", TOK.ADMIN_TOKEN);
  t(`${label}: op=audit answers from the store`, at(au, "ok") !== false ? true : errOf(au), true);
  const sf = await c.get("selftest", "", TOK.PROBE_TOKEN);
  t(`${label}: op=selftest answers`, [at(sf, "ok"), at(sf, "service")], [true, "bio-plane"]);
  t(groupBefore[1] === null
      ? `${label}: D-436 DECISION (b) — the store a released plane wrote records NO producing group at the current `
        + `plane's first boot, though INSTANCE_NAME ('${INSTANCE}') is bound: only the root of trust's seed may decide it`
      : `${label}: D-436 — the group the old plane recorded at the store's own first boot is KEPT at the current `
        + `plane's first boot, unchanged: no later boot re-decides it`,
    await groupOf(c), groupBefore);

  const after = await shapeOf(c);
  /** @type {string[]} */
  const lacking = [];
  /** @type {string[]} */
  const extra = [];
  for (const [tb, cols] of Object.entries(FRESH.tables || {})) {
    const has = after.tables?.[tb];
    if (!has) { lacking.push(`${tb}(table)`); continue; }
    for (const col of cols) if (!has.includes(col)) lacking.push(`${tb}.${col}`);
  }
  for (const tb of Object.keys(after.tables || {})) if (!FRESH.tables?.[tb]) extra.push(tb);
  t(`${label}: the migrated store has EVERY table and column a fresh store has (table_xinfo)`, lacking, []);
  t(`${label}: and no table a fresh store lacks — every fold and rename completed`, extra, []);
  t(`${label}: and EVERY index and trigger a fresh store has — none weakened, none skipped`,
    (FRESH.others || []).filter((o) => !(after.others || []).includes(o)), []);
  t(`${label}: in particular inquiry_basis.content_id and its index — the column and index that bricked 0.59.0-0.63.0`,
    [after.tables?.inquiry_basis?.includes("content_id"), (after.others || []).includes("index:inquiry_basis_content")],
    [true, true]);

  /** @type {unknown[]} */
  const rowsAfter = [];
  for (const q of ROWS_Q) rowsAfter.push(at(await c.raw(q), "rows") ?? null);
  t(`${label}: every row the old plane wrote SURVIVES, value for value`, rowsAfter, rows);
  t(`${label}: and the legacy leg reads NULL for content_id — no backfill invented an extent`,
    at(await c.raw("SELECT content_id FROM inquiry_basis WHERE bundle_id='INQ-2026-9143'"), "rows"), [{ content_id: null }]);
  const got = await c.get("file", `id=${DOC}&path=bundle.md`);
  t(`${label}: THROUGH THE OP — op=file reads the old document's bytes exactly as the old plane stored them`,
    sha(at(at(got, "result") ?? got, "text") ?? String(errOf(got))), sha(served));
  await mf.dispose();

  mf = bootCurrent(persist);
  c = client(mf, { current: true });
  const again = await c.raw("SELECT count(*) AS n FROM inquiry_basis");
  t(`${label}: a SECOND boot is clean — the store answers and holds the same rows`,
    at(again, "ok") ? at(again, "rows", "0", "n") : at(again, "error"), 1);
  t(`${label}: D-436 — and a SECOND boot leaves the producing group as it found it (no later boot reads the binding)`,
    await groupOf(c), groupBefore);
  await mf.dispose();
};

/* ==================================================================== 2
 * A STORE BORN ON EACH RELEASE boots on the current plane.
 * ================================================================== */
let n = 1;
for (const [version] of RELEASES) {
  if (!PLANE[version]) continue;
  n++;
  const label = `born on ${version}`;
  console.log(`\n--- ${n}. a store ${label} boots on the current plane ---`);
  const persist = mkdtempSync(join(tmpdir(), `rec143-born-${version}-`));
  await verifyCurrent(label, persist, await seed(label, version, persist));
}

/* ==================================================================== 3
 * THE PATH A GROUP ACTUALLY WALKED: a store born on 0.58.0, UPGRADED to a withdrawn
 * release (which bricked it), ROLLED BACK to 0.58.0 (what DIST did to biosmoke7),
 * then upgraded to the current plane. The withdrawn release's boot is the
 * REPRODUCTION, driven with the released bytes: it must throw exactly what DIST saw.
 * ================================================================== */
/* ONLY THE WITHDRAWN RELEASES. This loop read `RELEASES.slice(1)`, which was true while
   every row after 0.58.0 was one of the five that bricked. It stopped being true the day
   a FIXED release joined the table: DIST added 0.64.0 (2026-09-19, as REC-143's worker
   asked for every new release), and this section then asserted that 0.64.0's own bytes
   brick a 0.58.0 store. They do not, which is the point of 0.64.0 (and was measured live
   on biosmoke7). Corrected, not exempted: the withdrawn set is NAMED, and a release that
   boots is covered by section 2 as a store source. */
/** @type {Set<string>} */
const WITHDRAWN = new Set(["0.59.0", "0.60.0", "0.61.0", "0.62.0", "0.63.0"]);
for (const [version] of RELEASES.filter(([v]) => WITHDRAWN.has(v))) {
  if (!PLANE[version] || !PLANE["0.58.0"]) continue;
  n++;
  const label = `0.58.0 -> ${version} -> 0.58.0 -> current`;
  console.log(`\n--- ${n}. ${label} ---`);
  const persist = mkdtempSync(join(tmpdir(), `rec143-path-${version}-`));
  const seeded = await seed(label, "0.58.0", persist);

  let mf = bootRelease(version, persist);
  const brick = await client(mf).raw("SELECT 1 AS up");
  const bs = await client(mf).get("bootstrap", "", "");
  await mf.dispose();
  t(`${label}: REPRODUCED — ${version}'s own bytes BRICK the 0.58.0 store: the Durable Object throws \`no such column: content_id\``,
    [at(brick, "ok"), /no such column: content_id/.test(String(at(brick, "error") || ""))], [false, true]);
  t(`${label}: and ${version}'s op=bootstrap answers STORE_DID_NOT_ANSWER, as DIST measured on biosmoke7`,
    JSON.stringify(bs).includes("STORE_DID_NOT_ANSWER"), true);

  mf = bootRelease("0.58.0", persist);
  const back = await client(mf).raw("SELECT count(*) AS n FROM inquiry_basis");
  await mf.dispose();
  t(`${label}: the ROLLBACK to 0.58.0 answers again — the failed upgrade left nothing 0.58.0 cannot read`,
    at(back, "ok") ? at(back, "rows", "0", "n") : at(back, "error"), 1);

  await verifyCurrent(label, persist, seeded);
}

/* each release's folder was made under the system's temporary folder: it is removed there, by its own name */
for (const d of Object.values(PLANE)) rmSync(join(tmpdir(), basename(d)), { recursive: true, force: true });
console.log(`\nmigrate-released: ${pass} pass, ${fail} fail${NOT_READ.length ? `, ${NOT_READ.length} release(s) not read (${NOT_READ.join(", ")})` : ""}`);
process.exit(fail ? 1 : 0);
