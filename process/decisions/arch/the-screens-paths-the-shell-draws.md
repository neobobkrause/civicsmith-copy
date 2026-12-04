### Subject: The screens' paths the shell draws
Decision: interface-shell's R8, R28 and R54 take each screen's path from `docs/development/ux-substrate/screens/mock-shell.js`' `PATH` in the same checkout as the code, and no longer at the commits `3f40899950`, `a0fab7abf0`, `f90b187c7b` and `4664e8efd4`. The paths each names stay as written. Where the checkout's `PATH` and the shell differ (measured on 25 Nov: `imported` only, under R28), interface-shell's job reports it, and ARCH judges whether the code or the design page is wrong, as for any difference from the Screens pages.
Why: none of those commits is in this repository and the required run checks out one commit, so the tests' `git show` fails in every run; the checkout's mock is the design as it stands, which the UX lane owns (the decision "The design mock the walk compares against"). Measured by interface-shell #2: against the checkout's file R8 and R54 pass.
Decided: 25 Nov 2026.

