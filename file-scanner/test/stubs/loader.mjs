// The same resolution as runtime.mjs, for a Node without module.registerHooks.
/** @typedef {{ url: string, shortCircuit?: boolean }} Resolved where a specifier resolves, as a resolve hook answers it */
/** @typedef {{ conditions?: string[], importAttributes?: { [key: string]: string }, parentURL?: string }} ResolveContext what a resolve hook is told beside the specifier */
/** @type {{ [specifier: string]: string }} each stubbed specifier's file */
const STUBS = { 'cloudflare:workers': new URL('./cloudflare-workers.mjs', import.meta.url).href,
  'cloudflare:sockets': new URL('./cloudflare-sockets.mjs', import.meta.url).href };
/** @param {string} specifier @param {ResolveContext} context
 *  @param {(specifier: string, context: ResolveContext) => Promise<Resolved>} next the next hook's resolution @returns {Promise<Resolved>} */
export async function resolve(specifier, context, next) {
  if (STUBS[specifier]) return { url: STUBS[specifier], shortCircuit: true };
  return next(specifier, context);
}
