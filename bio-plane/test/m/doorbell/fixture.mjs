/* doorbell's test fixture: capture's own (a Durable Object storage stand-in over node:sqlite, record-core's,
   membership's and credentials' tables, provenance's read contract, an evidence bucket and the providers' stand-ins;
   `test/m/capture/fixture.mjs`, which this module may import, capture being earlier in the order), with this module's
   instance made over the same storage and capture's instance (`doorbellOf(ctx, {capture})`, R25). `c` is the doorbell;
   `cap` is capture, which since its T43 delete (K625, N849) declares none of the doorbell's tables. */
import { fresh as captureFresh } from "../capture/fixture.mjs";
import { doorbellOf } from "../../../src/doorbell/index.mjs";
/** @import { DoorbellCapture } from '../../../src/doorbell/index.mjs' */
export { sha, storage, bucket, governor, provenance, receipt, register, network, H } from "../capture/fixture.mjs";

/* A fresh doorbell over a fresh store; `opts` goes to capture's fixture (env, evidence, gov, prov). */
export function fresh(opts = {}) {
  const f = captureFresh(opts);
  /* capture states no kinds yet: its instance is handed over as the doorbell reads it (R25's parts), until capture's
     conversion states its own (waits on capture). */
  const capture = /** @type {DoorbellCapture} */ (/** @type {unknown} */ (f.c));
  const c = doorbellOf({ storage: f.s }, { capture });
  return { ...f, cap: f.c, c, ctx: { storage: f.s } };
}
