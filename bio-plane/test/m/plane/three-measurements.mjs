/* plane's tests' own helper for a bar on real elapsed time (ARCH's job block, the eighth). A case that asserts such a bar against a real plane (workerd under
   Miniflare, a child process) proves the plane's behaviour (R24 and its kin), not the load of the machine the tests run on, and the module's run executes its
   file among many others. So the measurement is taken up to three times, one after the other: the case passes on the first measurement that meets its bars
   exactly as they are, and fails only when none of the three does. No bar's figure is changed by it, and nothing but the bar is tried again: an assertion that
   is not the bar (a status, the answer's content) is made by `measure` itself and fails the case at the first measurement, as it did.
   Each measurement must be a real one: `measure` is handed which it is (0, 1 or 2), so that it can make an input the plane has not seen yet (a document
   already held, or an answer already cached, would not be worked again). The helper prints nothing: the case prints each measurement, saying which it is. */
import assert from "node:assert/strict";

/** How many measurements a bar on real elapsed time is given. */
export const MEASUREMENTS = 3;

/** The first of up to three measurements that meets every bar; the case fails, naming what each measurement missed, when none does.
 *  @template T what one measurement holds
 *  @param {(nth: number) => Promise<T>} measure takes one measurement, the `nth` (0, 1 or 2); its own assertions are not tried again
 *  @param {(measurement: T, nth: number) => string | null} verdict null when the measurement meets every bar, or a sentence naming the bar it missed
 *  @returns {Promise<T>} the measurement that met every bar */
export async function firstOfThree(measure, verdict) {
  /** @type {string[]} what each measurement that missed a bar says */
  const missed = [];
  for (let nth = 0; nth < MEASUREMENTS; nth++) {
    const measurement = await measure(nth);
    const miss = verdict(measurement, nth);
    if (miss === null) return measurement;
    missed.push(miss);
  }
  return assert.fail(`none of three measurements met its bars: ${missed.join("; ")}`);
}
