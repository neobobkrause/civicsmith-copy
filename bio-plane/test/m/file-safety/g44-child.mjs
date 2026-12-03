/* A child process for g44-large.test.mjs: holds one file as a capture in file-safety's own world and asks for its safe view under
   the old-space limit its parent sets. Answers the idle heap, and the answer (when under 300 KB, else its size). Not a test.
     node --expose-gc --max-old-space-size=N g44-child.mjs <file> <idle|view> */
import { readFileSync } from "node:fs";
import { filedWorld } from "./fixture.mjs";
import { fileSafetyOps } from "../../../src/file-safety/index.mjs";

const [file, job] = process.argv.slice(2);
/** Whether a value is a function, which `gc` called with nothing is. @param {unknown} f @returns {f is () => unknown} */
const isCollector = (f) => typeof f === "function";
/* the collector `--expose-gc` puts on the global object, read as the global's own member */
/** @type {{value?: unknown}} */
const exposed = Object.getOwnPropertyDescriptor(globalThis, "gc") ?? {};
const gc = exposed.value;
const w = filedWorld();
if (file === undefined) throw new TypeError("The \"path\" argument must be of type string. Received undefined");
const sha = await w.capture(new Uint8Array(readFileSync(file)));
if (!isCollector(gc)) throw new ReferenceError("gc is not defined");
gc(); gc();
const idleMB = process.memoryUsage().heapUsed / 1e6;
/** @type {unknown} */
let answer = null;
let peakMB = idleMB;
if (job === "view") {
  const timer = setInterval(() => { peakMB = Math.max(peakMB, process.memoryUsage().heapUsed / 1e6); }, 2);
  const ops = fileSafetyOps(w.fs, new URL(`http://x/safeview?capture=${sha}&viewer=member:m1`), {}, w.env);
  if (!ops.safeview) throw new TypeError("safeview is not a function");
  const r = await ops.safeview();
  clearInterval(timer);
  const text = r instanceof Response ? JSON.stringify({ response: r.status }) : JSON.stringify(r);
  answer = text.length < 300_000 ? JSON.parse(text) : { bytes: text.length };
}
process.stdout.write(JSON.stringify({ idleMB, peakMB, answer }));
