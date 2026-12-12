/* lines R14 (K1563 (1)): a program of lines' own tests, started by `owner.test.mjs` with the date to read at, so that
   its isolate holds exactly one lines instance: the default registry's owner then answers a read that names no host.
   It prints the line it recorded and the ids the read answered, as JSON. Started with no date, it does nothing. */
import { world, ANN } from "./fixture.mjs";
import { defaultRegistry } from "../../../src/connection-grammar/index.mjs";

const at = process.argv[2];
if (at) {
  const w = world();
  const o = w.ent("office", "A"), b = w.ent("body", "B");
  const id = w.say("part_of", o, b, { valid: { from: "2010-01-01", to: "2030-12-31" } });
  const r = defaultRegistry.neighbours({ owner: "lines", node: o, at, viewer: ANN, scope: null });
  console.log(JSON.stringify([id, "items" in r ? r.items.map((i) => i.id) : null]));
}
