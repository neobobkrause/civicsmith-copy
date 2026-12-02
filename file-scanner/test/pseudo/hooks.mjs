const PSEUDO = 'pseudo:setup-words';
const SOURCE = `export const WORD_ROWS = []; export const WORDS_COMMIT = 'pseudo';
export const hasWord = () => true;
export const word = (key) => '\\u27e6' + key + '\\u27e7';
export const localize = (id, en, vars = {}) => en.replace(/\\{(\\w+)\\}/g, (_, n) => vars[n]) + ' \\u27e6' + id + '\\u27e7';`;

/** @import { Resolved, ResolveContext } from '../stubs/loader.mjs' */
/** @typedef {{ format?: string | null, source?: string | ArrayBuffer | Uint8Array | null, shortCircuit?: boolean }} Loaded a module's source, as a load hook answers it */
/** @typedef {{ conditions?: string[], format?: string | null, importAttributes?: { [key: string]: string } }} LoadContext what a load hook is told beside the URL */

/** @param {string} specifier @param {ResolveContext} context
 *  @param {(specifier: string, context: ResolveContext) => Promise<Resolved>} next the next hook's resolution @returns {Promise<Resolved>} */
export async function resolve(specifier, context, next) {
  const r = await next(specifier, context);
  return r.url.endsWith('/bio-plane/src/setup-words/index.mjs') ? { url: PSEUDO, shortCircuit: true } : r;
}
/** @param {string} url @param {LoadContext} context
 *  @param {(url: string, context: LoadContext) => Promise<Loaded>} next the next hook's load @returns {Promise<Loaded>} */
export async function load(url, context, next) {
  return url === PSEUDO ? { format: 'module', source: SOURCE, shortCircuit: true } : next(url, context);
}
