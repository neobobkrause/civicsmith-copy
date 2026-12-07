// Resolves `cloudflare:workers` to the stub beside this file; everything else as Node resolves it.
/**
 * @typedef {Object} Resolved a resolve hook's answer, as Node's module hooks take it
 * @property {string} url
 * @property {boolean} [shortCircuit]
 */
/**
 * @param {string} specifier
 * @param {object} context what Node hands the hook, passed on unread
 * @param {(specifier: string, context: object) => Promise<Resolved>} next
 * @returns {Promise<Resolved>}
 */
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:workers') return { url: new URL('./cloudflare-workers.mjs', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
