// The fleet manifest's one image (R7): an install names the image only by its digest.
import { readFileSync } from 'node:fs';

/** @typedef {typeof import('../fleet-member.json')} FleetManifest the member's own `fleet-member.json`, as written */
/**
 * @typedef {Object} ManifestImage the manifest's image, as `imageReference` checks it
 * @property {unknown} [repository]
 * @property {unknown} [digest]
 */
/**
 * @typedef {Object} ImageManifest a manifest, as `imageReference` checks it
 * @property {ManifestImage | null} [image]
 */
export const MANIFEST_URL = new URL('../fleet-member.json', import.meta.url);
/** @returns {FleetManifest} the module's own file, read as JSON */
export const readManifest = () => /** @type {FleetManifest} the module's own file (R2) */ (JSON.parse(readFileSync(MANIFEST_URL, 'utf8')));
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const REPOSITORY = /^[a-z0-9.-]+(:[0-9]+)?\/[a-z0-9._/-]+$/;

export class ImageNotPinned extends Error {
  /** @param {string} detail */
  constructor(detail) {
    super(detail);
    /** @type {'IMAGE_NOT_PINNED'} */
    this.code = 'IMAGE_NOT_PINNED';
  }
}

/**
 * @param {ImageManifest | null | undefined} manifest
 * @returns {string} `<repository>@<digest>`
 * @throws {ImageNotPinned} when the manifest names no repository or no sha256 digest
 */
export function imageReference(manifest) {
  const img = manifest && manifest.image;
  if (!img || typeof img.repository !== 'string' || !REPOSITORY.test(img.repository) || img.repository.includes('@'))
    throw new ImageNotPinned('the manifest names no image repository');
  if (typeof img.digest !== 'string' || !DIGEST.test(img.digest))
    throw new ImageNotPinned('the image has no sha256 digest yet; the release writes it when it publishes the image');
  return `${img.repository}@${img.digest}`;
}
