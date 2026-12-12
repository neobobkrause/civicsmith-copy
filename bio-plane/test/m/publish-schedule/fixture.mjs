/* publish-schedule's test world: `publication`'s own world (its fixture, an earlier module's; the map's §7), with this
   module created on the same host over the same storage, record, membership, publication and clock, as the plane builds
   it after `publication`. `ps` is this module's instance; `scheduleOp` runs its ops as the plane's op map does (the control
   plane's `by` and `viewer` stamps in the query, the body as JSON). The group's zone is the test profile's
   (`jurisdictions` R41, America/Halifax, three hours behind UTC in October). */
import { planeWorld, V, SIG, KEY, NOW, MACHINE, infoMd } from "../publication/fixture.mjs";
import { publishScheduleOf, publishScheduleOps } from "../../../src/publish-schedule/index.mjs";

export { V, SIG, KEY, NOW, MACHINE, infoMd };

/** @import { PublishSchedule, PublicationDoors } from "../../../src/publish-schedule/index.mjs" */
/** @import { MoveAnswer, EditionsAnswer } from "../../../src/publish-schedule/schedule.mjs" */
/** @typedef {"publishatmove" | "publishatcancel" | "publishschedule"} ScheduleOpName */
/** The op runner this world gives: the control plane's query and the body as JSON.
 *  @typedef {(name: ScheduleOpName, query?: {[key: string]: string | number | null | undefined}, body?: unknown) => MoveAnswer | EditionsAnswer} ScheduleOp */
/** `publication`'s test world with this module's instance and its ops. @typedef {ReturnType<typeof planeWorld> & {ps: PublishSchedule, scheduleOp: ScheduleOp}} ScheduleWorld */

/** @param {object} [opts] publication's world's options @returns {ScheduleWorld} */
export function world(opts = {}) {
  /* publication's world, which this module's test world extends with `ps` and `op` below (the same object). */
  const w = /** @type {ScheduleWorld} */ (planeWorld(opts));
  w.ps = publishScheduleOf(w.host, { storage: w.st, record: w.record, membership: w.membership,
                                     publication: /** @type {PublicationDoors} */ (w.p), now: () => w.clock.now });
  /** @type {ScheduleOp} */
  w.scheduleOp = (name, query = {}, body = null) => {
    const url = new URL(`http://do/${name}`);
    for (const [k, v] of Object.entries(query)) if (v != null) url.searchParams.set(k, String(v));
    return publishScheduleOps(w.ps, url, body)[name]();
  };
  return w;
}
