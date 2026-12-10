/* plane R13 (N482, K1020; D-54): the plane's subrequest ceiling is a property of the parsed deployment config, read with
   bundler's one JSONC reader (its R11) and carried by its `deriveLimits` (its R15), sized against the widest invocation
   the plane is sized for, a capture (`subresources.SUBRESOURCE_CAP`, its R35). Checked from the parsed config and the
   imported constant, never from a comment's text. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseJsonc } from "../../../scripts/jsonc.mjs";
import { deriveLimits } from "../../../scripts/derive-bindings.mjs";
import { SUBRESOURCE_CAP } from "../../../src/subresources.mjs";
/** @import { JsonValue, JsonObject } from "../../../scripts/jsonc.mjs" */
/** @import { Limits } from "../../../scripts/derive-bindings.mjs" */

const PLANE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
/** The plane's own deployment config, parsed by bundler's JSONC reader and shaped where it is read (R2: the module's own
 *  file): an object of members, as the file is; anything else throws a `TypeError`, as reading its `limits` did.
 *  @param {JsonValue} v @returns {JsonObject} */
const configObject = (v) => { if (v === null || typeof v !== "object" || Array.isArray(v)) throw new TypeError("wrangler.jsonc is not an object of members"); return v; };
/** @returns {JsonObject} */
const config = () => configObject(parseJsonc(readFileSync(join(PLANE, "wrangler.jsonc"), "utf8"), "wrangler.jsonc"));
/** A value a member is read off, as the language reads it: anything but undefined and null. Here: a parsed value of the plane's own file, read by member (R2).
 *  @typedef {{[member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
/** `deriveLimits` of a parsed config: the config is handed as the one member `deriveLimits` reads of it, its `limits`, the
 *  value as it was parsed; a config with none (undefined or null) is handed as one that states none.
 *  @param {JsonObject} cfg @returns {Limits} */
const limitsOf = (cfg) => { const limits = get(cfg, "limits"); return isMembers(limits) ? deriveLimits({ limits }) : deriveLimits({}); };

/* The ceiling R13 states: the declared subrequest limit, once deriveLimits carries it. */
const DECLARED = 10000;
/* A capture's widest invocation: one primary fetch and up to `cap` subresource fetches, each with its write. */
/** @param {number} cap */
const captureWidth = (cap) => 2 * (1 + cap);
/* R13's margin: the ceiling is at least ten captures wide. */
/** @param {number} ceiling @param {number} cap */
const covers = (ceiling, cap) => ceiling >= 10 * captureWidth(cap);

test("R13: wrangler.jsonc, parsed as JSONC, sets `limits.subrequests` to 10000, a whole number deriveLimits carries unchanged", () => {
  const cfg = config();
  assert.equal(get(cfg, "limits", "subrequests"), DECLARED);
  assert.ok(Number.isInteger(get(cfg, "limits", "subrequests")));
  const derived = limitsOf(cfg);
  assert.equal(derived.subrequests, DECLARED, "carried unchanged into the upload's metadata");
  assert.deepEqual(keysOf(get(cfg, "limits")).filter((k) => !Object.hasOwn(derived, k)), [], "no declared limit dropped");
});

test("R13: the ceiling covers ten captures at today's SUBRESOURCE_CAP, read from the constant's export", () => {
  const ceiling = limitsOf(config()).subrequests;
  assert.ok(Number.isInteger(SUBRESOURCE_CAP) && SUBRESOURCE_CAP > 0);
  assert.ok(covers(ceiling, SUBRESOURCE_CAP),
    `${ceiling} subrequests must be at least ten times 2 × (1 + ${SUBRESOURCE_CAP}) = ${10 * captureWidth(SUBRESOURCE_CAP)}`);
});

test("R13 negative controls: a cap raised past the ceiling's margin fails the check; a config with no limit, or a limit that is not a positive whole number, is refused by deriveLimits as NO_SUBREQUEST_LIMIT", () => {
  const ceiling = limitsOf(config()).subrequests;
  /* the largest cap the ceiling covers, and the first it does not */
  const most = Math.floor(ceiling / 20) - 1;
  assert.equal(covers(ceiling, most), true);
  assert.equal(covers(ceiling, most + 1), false, "a cap raised past the margin fails");
  const { limits, ...rest } = config();
  for (const cfg of [rest, { ...rest, limits: {} }, { ...rest, limits: { subrequests: 0 } },
                     { ...rest, limits: { subrequests: 2.5 } }, { ...rest, limits: { subrequests: "10000" } }])
    assert.throws(() => deriveLimits(cfg), /NO_SUBREQUEST_LIMIT/, JSON.stringify(cfg.limits ?? null));
  /* and the config's own text, a comment changed, parses to the same figure: no comment binds it */
  const text = readFileSync(join(PLANE, "wrangler.jsonc"), "utf8").replace(/\/\/[^\n]*subrequest[^\n]*/gi, "// (comment changed)");
  assert.equal(get(parseJsonc(text), "limits", "subrequests"), get(limits, "subrequests"));
});
