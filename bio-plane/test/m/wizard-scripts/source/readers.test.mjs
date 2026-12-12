/* wizard-library: the readers of the vendored design files and of the carried generated files, and the starter of
   build-data.mjs's command (R22, R41, R42, R50), as the modules that carry and serve this data use them: by name, never
   by path. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexSync } from "../../../../src/record-grammar/sha256.mjs";
import {
  GENERATED, SOURCES, generate, designFileNames, readDesignFile, readRegistryFile, readLibraryFile, readGeneratedFile, runBuildData,
} from "../../../../src/wizard-scripts/build-data.mjs";
import { SCREEN_REGISTRY, SCREEN_REGISTRY_SOURCE } from "../../../../src/wizard-scripts/screen-registry.mjs";
import { CIVICSMITH_LIBRARY, CIVICSMITH_LIBRARY_SOURCE, CIVICSMITH_LIBRARY_ADOPTED_SOURCES } from "../../../../src/wizard-scripts/civicsmith-library.mjs";
import { FRONT_DOORS, FRONT_DOORS_SOURCE } from "../../../../src/wizard-scripts/front-doors.mjs";
import { DOORS_SOURCE } from "../../../../src/wizard-scripts/data.mjs";

/** A temporary folder for `fn`, removed after it. @param {(dir: string) => void} fn */
function scratch(fn) {
  const dir = mkdtempSync(join(tmpdir(), "wizard-library-"));
  try { fn(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** One character changed in the middle of a text. @param {string} text @returns {string} */
const flip = (text) => { const i = Math.floor(text.length / 2); return text.slice(0, i) + (text[i] === "a" ? "b" : "a") + text.slice(i + 1); };
/** The message of what `fn` throws. @param {() => unknown} fn @returns {string} */
const refusal = (fn) => {
  try { fn(); } catch (e) { assert.ok(e instanceof Error, "an Error is thrown"); return e.message; }
  return assert.fail("nothing was thrown");
};

test("R41, R50: designFileNames lists every vendored design file in name order, each file SOURCES names among them, and readDesignFile hands each one's whole text: the text whose SHA-256 the generated file made from it names", () => {
  const names = designFileNames();
  assert.deepEqual(names, [...names].sort(), "in name order");
  assert.equal(new Set(names).size, names.length, "each once");
  assert.ok(names.every((n) => /^(registry|library)(-[0-9a-f]{10})?\.json$/.test(n)), "only design files: no test file of this folder");
  for (const s of [SOURCES.registry, SOURCES.library, ...SOURCES.newer]) assert.ok(names.includes(s.file), `${s.file} is vendored`);
  for (const n of names) assert.ok(readDesignFile(n).length > 0, `${n} is read`);
  assert.equal(sha256HexSync(readDesignFile(SOURCES.registry.file)), SCREEN_REGISTRY_SOURCE.sha256, "the registry's text is the one the carried registry is generated from");
  assert.equal(SCREEN_REGISTRY_SOURCE.commit, SOURCES.registry.commit);
  assert.equal(sha256HexSync(readDesignFile(SOURCES.library.file)), CIVICSMITH_LIBRARY_SOURCE.sha256, "the library's version 1 likewise");
  assert.deepEqual(SOURCES.newer.map((s) => sha256HexSync(readDesignFile(s.file))), CIVICSMITH_LIBRARY_ADOPTED_SOURCES.map((s) => s.sha256), "and each newer library");
  assert.equal(sha256HexSync(readDesignFile(`library-${DOORS_SOURCE}.json`)), FRONT_DOORS_SOURCE.sha256, "and the front doors' library");
});

test("R41: readDesignFile, readRegistryFile and readLibraryFile refuse a name outside their bound (a path, another folder's file, a name of the other kind) by an Error naming it, and a well-formed name of a file not vendored by an Error", () => {
  for (const bad of ["", "registry", "registry.json/", "../source/registry.json", "./registry.json", "registry-4FF6CA0ED6.json", "registry-4ff6ca0ed.json", "registry-4ff6ca0ed6a.json", "readers.test.mjs", "/etc/passwd", "library.json\n"]) {
    assert.match(refusal(() => readDesignFile(bad)), /is not a vendored design file's name/, JSON.stringify(bad));
    assert.match(refusal(() => readRegistryFile(bad)), /is not a vendored registry's name/, JSON.stringify(bad));
    assert.match(refusal(() => readLibraryFile(bad)), /is not a vendored library's name/, JSON.stringify(bad));
  }
  assert.ok(refusal(() => readDesignFile("registry.json\n")).includes(JSON.stringify("registry.json\n")), "the refusal names what was given");
  assert.match(refusal(() => readRegistryFile("library.json")), /is not a vendored registry's name/, "a library is not read as a registry");
  assert.match(refusal(() => readLibraryFile("registry.json")), /is not a vendored library's name/, "nor a registry as a library");
  /* in bound, and absent */
  assert.ok(!designFileNames().includes("registry-0000000000.json"));
  assert.throws(() => readDesignFile("registry-0000000000.json"), Error);
  assert.throws(() => readRegistryFile("registry-0000000000.json"), Error);
  assert.throws(() => readLibraryFile("library-0000000000.json"), Error);
});

test("R41: readRegistryFile hands the vendored registry decoded, the carried one when no name is given: its screens are, id by id and in the file's order, the screens SCREEN_REGISTRY carries, and each earlier registry kept beside it is read by its name", () => {
  const file = readRegistryFile();
  assert.deepEqual(file, JSON.parse(readDesignFile(SOURCES.registry.file)), "the file's whole content");
  assert.deepEqual(readRegistryFile("registry.json"), file, "absent is the carried one");
  const screens = file.screens ?? [];
  assert.ok(screens.length > 0);
  assert.deepEqual(screens.map((s) => s.id), SCREEN_REGISTRY.map((s) => s.id));
  for (const n of designFileNames().filter((x) => x.startsWith("registry-"))) {
    const earlier = readRegistryFile(n);
    assert.ok((earlier.screens ?? []).length > 0, `${n} holds screens`);
    assert.ok((earlier.screens ?? []).every((s) => typeof s.id === "string" && typeof s.name === "string"), `${n}: each screen has its id and name`);
  }
});

test("R22, R42: readLibraryFile hands a vendored library decoded, version 1's file when no name is given: the library re-taken last holds every script CIVICSMITH_LIBRARY carries, by id, and the front doors' library holds the doors FRONT_DOORS carries, in the file's order", () => {
  assert.deepEqual(readLibraryFile(), JSON.parse(readDesignFile(SOURCES.library.file)), "absent is the library's version 1");
  const last = SOURCES.newer.at(-1);
  assert.ok(last);
  const file = readLibraryFile(last.file);
  assert.deepEqual(file, JSON.parse(readDesignFile(last.file)), "the file's whole content");
  const ids = (file.scripts ?? []).map((s) => s.id);
  assert.ok(ids.length > 0);
  assert.deepEqual([...ids].sort(), CIVICSMITH_LIBRARY.map((s) => s.id).sort());
  const doors = (readLibraryFile(`library-${DOORS_SOURCE}.json`).doors ?? []).map((d) => d.door);
  assert.deepEqual(doors.filter((d) => d !== "elsewhere"), FRONT_DOORS.map((d) => d.door));
});

test("R41: readGeneratedFile hands each carried generated file's committed text, which is what generate makes of the vendored design files", () => {
  const made = generate(import.meta.dirname).files;
  for (const name of GENERATED) assert.equal(readGeneratedFile(name), made[name], `${name}: the committed text is what its sources generate`);
});

test("R41: runBuildData starts build-data.mjs's command and hands back its exit code and what it wrote: --check exits 0 on the committed files saying they match, exits 1 naming the one stale file after one character of a copy is changed or the file is absent, and exits 1 saying why when a source cannot be read; without --check it writes into --out exactly what is committed", () => {
  const ok = runBuildData(["--check"]);
  assert.deepEqual({ status: ok.status, stderr: ok.stderr }, { status: 0, stderr: "" });
  assert.equal(ok.stdout, "wizard-scripts: screen-registry.mjs, civicsmith-library.mjs and front-doors.mjs match their sources\n");
  scratch((out) => {
    const wrote = runBuildData(["--out", out]);
    assert.equal(wrote.status, 0, wrote.stderr);
    assert.match(wrote.stdout, /^wrote \d+ front doors and the sixth from /);
    for (const name of GENERATED) assert.equal(readFileSync(join(out, name), "utf8"), readGeneratedFile(name), `${name}: written as committed`);
    assert.equal(runBuildData(["--check", "--out", out]).status, 0, "what it wrote passes its own check");
    for (const name of GENERATED) {
      writeFileSync(join(out, name), flip(readGeneratedFile(name)));
      const stale = runBuildData(["--check", "--out", out]);
      assert.equal(stale.status, 1, `${name}: one character changed`);
      assert.equal(stale.stdout, "");
      assert.ok(stale.stderr.includes(`${join(out, name)} is stale: line `), stale.stderr.slice(0, 300));
      assert.ok(GENERATED.filter((n) => n !== name).every((n) => !stale.stderr.includes(n)), `${name}: and no other is named`);
      writeFileSync(join(out, name), readGeneratedFile(name));
    }
    rmSync(join(out, "front-doors.mjs"));
    const gone = runBuildData(["--check", "--out", out]);
    assert.equal(gone.status, 1);
    assert.match(gone.stderr, /front-doors\.mjs is stale: the generated file is absent/);
  });
  /* an empty --from: no source can be read, and nothing is written */
  scratch((from) => {
    scratch((out) => {
      const none = runBuildData(["--from", from, "--out", out]);
      assert.equal(none.status, 1);
      assert.equal(none.stdout, "");
      assert.match(none.stderr, /^wizard-scripts build-data: .*registry\.json/);
      assert.throws(() => readFileSync(join(out, "screen-registry.mjs"), "utf8"), "nothing was written");
    });
  });
  assert.deepEqual(runBuildData(["--check"]), ok, "a second run answers the same: the runs above changed no committed file");
});
