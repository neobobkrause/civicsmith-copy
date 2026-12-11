### Subject: A module's tests read only its own files
Decision: where a module's folder holds files the module list gives to another module (as `bio-plane/src/screens-investigate/` holds screens-people's), the module's tests read only its own files there, never the whole folder by path; the other module offers no folder accessor for it. Each module's keys and classes are proved by its own tests. screens-investigate's `common.test.mjs:151` and `fold.test.mjs:77` are corrected so by its next job.
Why: screens-people #3 (pull request 2278) found the two tests reading the whole folder, an S5 place naming screens-people. An accessor would put `node:fs` into screen code that is served to the page and the Worker, which the screens must not carry.
Decided: 11 Dec 2026.
