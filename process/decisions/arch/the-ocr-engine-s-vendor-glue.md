### Subject: The OCR engine's vendor glue
Decision: `ocr-worker/src/tesslib.mjs`, tesseract-wasm's own emscripten glue that `ocr-worker/scripts/embed-tesslib.mjs` generates with its two anchored patches, is left out of the language reader by the process config's `exclude`, as vendored code and `case-checker`'s generated program are. It stays committed and owned by `ocr-worker`, changing only by its generator, as the decision "Committed built files" says. `ocr-worker`'s imports of it are read as imports from outside the product, so its own code states the types it takes from `createOCREngine`.
Why: the file is a vendor's code that no job may edit, so its 783 places could never be converted, and listing them saves no notice. Raised by ocr-worker #8 (PR 1799).
Decided: 2 Dec 2026.

