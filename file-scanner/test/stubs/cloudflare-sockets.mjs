// `cloudflare:sockets` under Node: the bundle's TCP door, recorded so a test can see where it would have dialled.
/** @import { SocketAddress, SocketOptions } from '../../src/store.mjs' */
/** @typedef {{ address: SocketAddress, options: SocketOptions | undefined }} Dialled one connection the bundle asked for */
/** @type {Dialled[]} each connection the bundle asked for, in order */
export const dialled = [];
/** @param {SocketAddress} address @param {SocketOptions} [options] @returns {never} */
export function connect(address, options) { dialled.push({ address, options }); throw new Error('no sockets under test'); }
