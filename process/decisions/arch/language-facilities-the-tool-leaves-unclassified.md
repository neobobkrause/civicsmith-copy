### Subject: Language facilities the tool leaves unclassified
Decision: ARCH's facility list names only packages' facilities and the boundary modules; it never classifies a facility of the language or the host, which the tool classifies. A use of one the tool leaves out (`Proxy`, and a member the language's own library types `any`, such as `Reflect.get`'s answer) stays a listed place under R14 or R1, in product code as in tests, and is not converted or worked round with a cast. Such a place refers to no product module, so it tells no one. First case: op-grades' registration guard (`src/op-grades/declared.mjs`, lines 83 and 84).
Why: the tool leaves `Proxy` out of its reviewed groups on purpose, and a classification written here would overrule the tool's own; the place costs nothing, since it sends no notice. Raised by op-grades #6 (PR 1802).
Decided: 2 Dec 2026.

