/* bundler: what its items accept, at its interface. buildMember builds a descriptor that is only a directory and a
 * bundle block (R2, R3); bundledMember hands writeMember its member (R5); limitsReadBack takes a read-back of any
 * shape (R15). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildMember, bundledMember } from "../../../../scripts/fleet-bundle.mjs";
import { limitsReadBack } from "../../../../scripts/derive-bindings.mjs";
/** @import { FleetMember, BundleBlock } from '../../../../scripts/fleet-bundle.mjs' */

/** A fixture member's folder, in a temporary folder of its own, with one entry importing an external package.
 *  @returns {{root: string, abs: string}} */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "bundler-stated-"));
  const abs = join(root, "probe");
  mkdirSync(join(abs, "src"), { recursive: true });
  writeFileSync(join(abs, "src/index.mjs"), [
    "import { dep } from 'fakedep';",
    "export const A = 'a' + dep;",
    "export default { fetch() { return new Response(A); } };",
    "",
  ].join("\n"));
  return { root, abs };
}

test("R2, R3: buildMember builds a descriptor of only a directory and a bundle block, with a frozen externals list, to the bytes of the same fleet member, and writes nothing", async () => {
  const { root, abs } = fixture();
  try {
    const external = Object.freeze(["fakedep"]);
    const alone = await buildMember({ abs, bundle: { entry: "src/index.mjs", outfile: "dist/probe.mjs", external } });
    /** @type {FleetMember & {bundle: BundleBlock}} */
    const member = { dir: "probe", name: "probe", abs,
      bundle: { entry: "src/index.mjs", outfile: "dist/probe.mjs", manifest: "dist/probe.json", external: ["fakedep"] } };
    const full = await buildMember(member);
    assert.ok(alone.bytes.length > 0);
    assert.equal(alone.sha256, full.sha256, "a bare descriptor builds the same bytes as the member");
    assert.match(alone.bytes.toString("utf8"), /from\s*"fakedep"/, "the declared external stays an import");
    assert.deepEqual(alone.inputs.map((i) => i.path), ["src/index.mjs"]);
    assert.equal(existsSync(join(abs, "dist")), false, "no write was asked for, so nothing is written");
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("R5: bundledMember hands back a copy of the member with its bundle block, and null for a member that declares none", () => {
  /** @type {BundleBlock} */
  const bundle = { entry: "src/index.mjs", outfile: "dist/w.mjs", manifest: "dist/w.json" };
  /** @type {FleetMember} */
  const member = { dir: "w", name: "w", abs: "/fleet/w", entry: "src/index.mjs", bundle };
  const got = bundledMember(member);
  assert.ok(got);
  assert.notEqual(got, member, "a copy, never the member itself");
  assert.deepEqual(got, member);
  assert.equal(got.bundle, bundle);
  /** @type {FleetMember} */
  const container = { dir: "c", name: "c", abs: "/fleet/c", kind: "container", image: { dockerfile: "Dockerfile" } };
  assert.equal(bundledMember(container), null);
  assert.equal(bundledMember({ ...container, bundle: null }), null);
});

test("R15: limitsReadBack takes a read-back of any shape: anything but an object could not be read, an object without a stated limits.subrequests states none", () => {
  const want = { subrequests: 500 };
  for (const s of ["x", 5, true, null, undefined, () => ({ limits: { subrequests: 500 } })]) {
    const v = limitsReadBack(s, want);
    assert.equal(v.verdict, "UNDETERMINED", String(s));
    assert.match(v.why, /could not be read/);
  }
  for (const s of [{}, { limits: null }, { limits: "500" }, { limits: {} }, { limits: { subrequests: null } }, []]) {
    const v = limitsReadBack(s, want);
    assert.equal(v.verdict, "UNDETERMINED", JSON.stringify(s));
    assert.match(v.why, /state no limits\.subrequests/);
  }
  assert.equal(limitsReadBack({ limits: { subrequests: "500" } }, want).verdict, "MISMATCH", "a number stated as text is not the number sent");
  assert.deepEqual(limitsReadBack({ limits: { subrequests: 500 }, other: 1 }, want), { verdict: "MATCH", why: "limits.subrequests 500 read back" });
});
