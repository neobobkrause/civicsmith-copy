// `cloudflare:workers` as the runtime gives it, for loading the Worker bundle under Node: the base classes the
// container library extends, each keeping its `ctx` and `env`.
export class DurableObject {
  /** @param {object} ctx the instance's state, as the runtime gives it @param {object} env the Worker's bindings */
  constructor(ctx, env) {
    /** @type {object} the instance's state */
    this.ctx = ctx;
    /** @type {object} the Worker's bindings */
    this.env = env;
  }
}
export class WorkerEntrypoint {
  /** @param {object} ctx the invocation's context, as the runtime gives it @param {object} env the Worker's bindings */
  constructor(ctx, env) {
    /** @type {object} the invocation's context */
    this.ctx = ctx;
    /** @type {object} the Worker's bindings */
    this.env = env;
  }
}
