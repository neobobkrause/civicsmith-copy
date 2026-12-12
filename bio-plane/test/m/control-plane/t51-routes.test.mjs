/* control-plane R2, R26, R29 (fix round 3; K4364, K4371): the acts and reads the lower layers add in fix round 3 are routed through the
   door like every declared op: each is a route of its owner's own map, is declared by its owner (`op-declarations` R80), and reaches the
   store's route of its own name with each declared stamp set from the session and none taken from the caller, every machine credential an
   op's row refuses refused before any store request, and the owner's refusal answered as given. The ops are the five the START names
   (`officeconfirm`, `scanmirror`, `moneysets`, `captureseenin`, `remindersfor`); everything else about each is read from its owner's
   declaration (K3268), never typed here. A test that needs a declaration its owner has not merged yet is red by name. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { O } from "./harness.mjs";
import { routesForSessions } from "./door-routes.mjs";

const { OPS } = O;
const { entitiesOps } = await import("../../../src/entities/index.mjs");
const { fileSafetyOps } = await import("../../../src/file-safety/index.mjs");
const { moneyOps } = await import("../../../src/money/index.mjs");
const { captureOps } = await import("../../../src/capture/index.mjs");
const { actionClocksOps } = await import("../../../src/action-clocks/index.mjs");

const here = new URL("http://do/");
/* no instance: a map is only listed here, and no arm of it is run (as store-assembly's tests list the maps) */
const NO_INSTANCE = /** @type {never} */ (null);
/* capture R115: an empty stand-in for capture's instance, which its map sets the environment on; left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take") */
/** @param v */
const unstated = (v) => v;
/** Whether an op's row refuses every machine credential. @param {string} op @returns {boolean} */
const refusesMachines = (op) => {
  const spec = OPS[op];
  assert.ok(spec, `${op} is declared`);
  return spec.machineClasses !== undefined && spec.machineClasses.length === 0;
};

/** One op with its owner: the map its owner serves it from, and that map's member of the op's own name.
 *  @param {string} op @param {string} owner @param {() => object} map @param {() => unknown} served @returns {Promise<void>} */
async function routed(op, owner, map, served) {
  assert.equal(typeof served(), "function", `${owner}: the owner's map serves ${op}`);
  assert.equal(Object.hasOwn(map(), `${op}-nonesuch`), false, "a name the owner does not serve is no route");
  assert.ok(Object.hasOwn(OPS, op), `${op} is declared by its owner (${owner}) in the plane's op table`);
  await routesForSessions([op], () => ({}), { refuseMachines: () => refusesMachines(op) });
}

test("R2, R26, R29 (K4364, K4371; entities R64): `officeconfirm` is a route of its owner's map, is declared, and is routed through the door with its declared stamps set from the session and none taken from the caller; the machine credentials its row refuses reach no store (control: a name the owner does not serve is no route)", async () => {
  await routed("officeconfirm", "entities R64", () => entitiesOps(NO_INSTANCE, here, null), () => entitiesOps(NO_INSTANCE, here, null).officeconfirm);
});

test("R2, R26, R29 (K4364, K4371; file-safety R49): `scanmirror` is a route of its owner's map, is declared, and is routed through the door with its declared stamps set from the session and none taken from the caller; the machine credentials its row refuses reach no store (control: a name the owner does not serve is no route)", async () => {
  await routed("scanmirror", "file-safety R49", () => fileSafetyOps(null, here, null, {}), () => fileSafetyOps(null, here, null, {}).scanmirror);
});

test("R2, R26, R29 (K4364, K4371; money R28): `moneysets` is a route of its owner's map, is declared, and is routed through the door with its declared stamps set from the session and none taken from the caller; the machine credentials its row refuses reach no store (control: a name the owner does not serve is no route)", async () => {
  await routed("moneysets", "money R28", () => moneyOps(NO_INSTANCE, here, null), () => moneyOps(NO_INSTANCE, here, null).moneysets);
});

/* capture R115: a map handed the store's environment sets it on its owner (an empty stand-in lists the routes) */
test("R2, R26, R29 (K4364, K4371; capture R101): `captureseenin` is a route of its owner's map, is declared, and is routed through the door with its declared stamps set from the session and none taken from the caller; the machine credentials its row refuses reach no store (control: a name the owner does not serve is no route)", async () => {
  await routed("captureseenin", "capture R101", () => captureOps(unstated({}), here, null, {}), () => captureOps(unstated({}), here, null, {}).captureseenin);
});

test("R2, R26, R29 (K4364, K4371; action-clocks R26): `remindersfor` is a route of its owner's map, is declared, and is routed through the door with its declared stamps set from the session and none taken from the caller; the machine credentials its row refuses reach no store (control: a name the owner does not serve is no route)", async () => {
  await routed("remindersfor", "action-clocks R26", () => actionClocksOps(NO_INSTANCE, here, null), () => actionClocksOps(NO_INSTANCE, here, null).remindersfor);
});
