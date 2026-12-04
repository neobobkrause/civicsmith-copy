### Subject: The word-table extractor
Decision: the extractor `extract(root)` in `bio-plane/src/setup-words/build.mjs`, which reads the source of every module, and setup-words' tests that run it over the real tree move to `journey-check`, the last module. Its outputs `rows.mjs` and `words-unreviewed.json` stay with `setup-words` as committed data, and `pseudo` and `callsOf`, which `journey-check` and `case-checker` import, stay at `setup-words` in a file of their own. The rows each module shows do not change.
Why: after the re-stacking it would read about 200 modules after `setup-words`, the second module. No script or workflow runs it; it runs by hand and in setup-words' own tests (lane research 24, measured).
Decided: 24 Nov 2026.

