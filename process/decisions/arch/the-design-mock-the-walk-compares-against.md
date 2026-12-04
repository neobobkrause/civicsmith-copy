### Subject: The design mock the walk compares against
Decision: journey-check's design comparison (its `design.mjs`, R6 and R21) reads the design mock `docs/development/ux-substrate/layouts.html` from the checkout being walked, at the same commit as the build, and no longer reads it from git at `interface-assets`' `ASSETS_COMMIT`. R6 and R21 are reworded to say so. `interface-assets` keeps `ASSETS_COMMIT` for its own generated assets, as the decision "Committed built files" left it.
Why: `ASSETS_COMMIT` (2a64c5ae77) is not in this repository, and the required run checks out one commit, so a `git show` of it fails in every module that runs the walk's tests. The checkout's `layouts.html` is the design as it stands, which is what a walk is measured against (build text 3, section 3); the UX lane owns it, and a change to it is a change to the design the walk follows.
Decided: 23 Nov 2026.

