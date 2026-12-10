// `cloudflare:workers` as the Workers runtime gives it, for loading the Worker bundle under Node (R12): the two base
// classes the container library extends, each keeping its `ctx` and `env`.
export class DurableObject {
  /**
   * @param {object} ctx the Durable Object's state, as the runtime (here stubs/runtime.mjs `fakeCtx`) hands it
   * @param {object} env the Worker's bindings
   */
  constructor(ctx, env) {
    /** @type {object} */
    this.ctx = ctx;
    /** @type {object} */
    this.env = env;
  }
}
export class WorkerEntrypoint {
  /**
   * @param {object} ctx the entrypoint's context, as the runtime hands it
   * @param {object} env the Worker's bindings
   */
  constructor(ctx, env) {
    /** @type {object} */
    this.ctx = ctx;
    /** @type {object} */
    this.env = env;
  }
}
