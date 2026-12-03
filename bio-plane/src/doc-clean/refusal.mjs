/* doc-clean: the refusal every part of the module throws and `cleanDocument` answers (R3). Its own file so that the XML
 * scanner (`xml.mjs`) and the image judge (`images.mjs`), which import each other's neighbours, share one class. */
/**
 * A refusal by name (R3): `code` names it (one of `CLEAN_REFUSALS`' keys, `IMAGE_DATA_CORRUPT`, or a strip refusal's code
 * `image-cover` answered, relayed under its own name), `detail` says what was found; the message is `code: detail`.
 */
export class CleanRefusal extends Error {
  /** @param {string} code the refusal's name @param {string} detail what was found */
  constructor(code, detail) {
    super(`${code}: ${detail}`);
    /** @type {string} */
    this.code = code;
    /** @type {string} */
    this.detail = detail;
  }
}
