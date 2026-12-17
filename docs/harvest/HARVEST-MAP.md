# Civicsmith harvest map

Written 16 December 2026 from `neobobkrause/civicsmith-copy` at commit `b356b42` (main, 4 December 2026). Revised the same day after Bob's review of the open calls, and again after Bob's first architecture notes. This is an analysis, not a decision: every mode, wave and target below is a proposal for Bob to accept, change or strike.

**What changed in this revision**

- A **substrate tier** is added between content and understanding. It holds the bodies of knowledge an investigation traverses (time, money, law, organisations, ties and others). The earlier map deferred most of them; 19 modules move out of "later" into two new waves, S1 and S2.
- A **construct contract** joins the kernel, so that every substrate construct has one shape.
- **File safety** moves into the capture wave, as part of the capture boundary.
- **Capture and acquisition** become two halves of one intake package, named in Bob's sense.
- The **assistant** stays after the spine in build order, but the kernel's op contract now carries the requirement that the interface and an assistant are two clients of the same ops.
- `standards` moves out of the Action layer into the substrate.
- A wrong note is corrected: `publication` is not in an import cycle.
- Eight diagrams are added.

**Third revision, 17 December, after Bob's notes on standards and policies**

- **Standards** and **policies** are constructs of their own, beside laws and judgments. The old `standards` module covers all four under one word, so it now splits four ways and its mode changes from RESHAPE to REDESIGN.
- The eight figures are redrawn as SVG files in `figures/`, with one colour per tier throughout. `figures/build_figures.py` regenerates them.

**Fourth revision, 17 December, after Bob's notes on tables and on the assistant**

- **Tables and interface width.** A package's tables are implementation detail by default. Exposing one widens the interface and must be justified and declared in the contract.
- **The assistant is a package with four jobs**, not only a second client: a provider-neutral interface, a provider catalogue, the move between a member's own AI account and a project's or the group's, and the routing of work to a member or an AI.
- A proposed eleventh kernel package, `kernel/work`, holds the routing contract so that lower packages never import the assistant. Figure 9 is added.

## 1. What the measurements say

The old tree is not a tangle. Its layering is real, and that is why a harvest is possible at all. What stops it scaling is four kinds of coupling the folder structure does not show.

| Measurement | Result |
|---|---|
| Modules registered in `build/modules.json` | 178, in 11 layers |
| Source lines owned by those modules | 435,503 (about 34K of them a generated word table) |
| Test lines owned by those modules | 639,663 |
| Imports that reach a higher layer | 0 |
| Import cycles between modules, and source imports of a later module in the order | 0 |
| Test files that statically import a later module | 3 of 3,605 |
| Test files that start a Worker runtime (Miniflare) | 154, in 34 modules |
| Test files that spawn a child process | 102, in 40 modules |
| Test lines owned by the last composition modules | `control-plane` 22,760 for 3,006 of source; `store-assembly` 11,793 for 3,780; `plane` 8,225 for 371 |
| Runtime packages from npm | none; Node and Cloudflare built-ins only |
| Tables in the one SQLite database | 624, owned by 86 modules |
| Modules that issue SQL against a table another module owns | 77, across 340 module-and-table pairs |
| Places that read `record-core`'s tables directly | 102 |
| Modules below the interface that import the interface's word list | 137 of 141 |
| Modules imported by the test world (`store-assembly`) | 117 |
| Median exports from a module's `index.mjs` | 23 (widest: `case-grammar`, 210) |
| Median code a module transitively imports | about 116K lines, leaving the word list out |

The cross-table count comes from pattern matching on SQL keywords, not a parser, so treat it as an estimate. It may overcount where a table has a common name such as `events` or `content`. The store contract and the substrate tier both lean on this number, so it should be measured properly before either is fixed.

The four couplings:

1. **The shared database.** Every module is handed the same SQLite handle. "Each module owns its tables" is a convention, and 77 modules break it. A module cannot be understood, tested or changed without knowing the tables of the modules it reads. The storage engine is also unabstracted: about 1,675 direct `sql.exec` calls in 168 source files.
2. **The word list at the bottom.** Refusals are localised where they are raised, so pure libraries such as the PDF reader import the interface's 34K-line word table. This one edge puts the interface underneath everything.
3. **Central registries at the top.** The op table, the capability table, the act pre-flight, the feed producers, the answer envelope and the test world each import most of the product in order to enumerate it. Adding one capability means editing six central modules.
4. **Tests that reach the whole product.** The source order is clean, so the circularity Bob describes is in the tests: early modules prove themselves by starting the built plane or a child process, which no import shows, and the composition modules at the end of the order hold tens of thousands of lines of tests for modules before them.

All four have the same cure: the dependency points the other way. A package declares what it offers and registers it; nothing central imports it.

**Figure 1. The four couplings today, and how each is turned round.** The numbers match the list above.

![Two panels. Today: module tests boot the whole product, central registries import most of it, 77 modules query tables they do not own, and 137 of 141 import the interface word list. Target: a package is tested alone, reaches only its own tables through the store contract, registers with the kernel, and has words bound to its codes at the edge.](figures/fig-1-couplings.svg)

## 2. The target shape

The first version of this section was my own reading, formed before hearing Bob's. This version reconciles it with Bob's first architecture notes of 16 December. More notes are to come.

### The chain the product is built on

Bob's statement of what rests on what:

> Actions are based on cases. Cases are based on investigations. Investigations are based on understanding. Understanding comes from meaning. Meaning comes from content. Content comes from documents.

The constructs (time, money, law and the rest) are the primary source substrate of meaning, and understanding comes from traversing them.

**Figure 2. Bob's chain, and the substrate constructs meaning is held in.** The small print under each step names the packages that carry it.

![A chain of seven steps: documents, content, meaning, understanding, investigations, cases, actions. Meaning is held in ten substrate constructs: time, money, laws and regulations, standards, policies, judgments, organisations, ties, entities and analysis. Understanding comes from traversing them.](figures/fig-2-chain.svg)

| Step in the chain | Packages in this map | Waves |
|---|---|---|
| Documents | `intake/capture` (transfer, file safety, provenance receipts) | 2 |
| Content | `intake/acquisition` (the reading ladder), `slice/content` | 3 |
| Meaning | the substrate constructs | 4, S1, S2 |
| Understanding | `substrate/traverse`, `slice/find`; later `slice/understanding` | 4, S1, later |
| Investigations | `slice/inquiry` | 5 |
| Cases | `slice/publication`, `slice/bias`, `slice/public-read` | 6 |
| Actions | `slice/action` | action |

Two points here are mine and unconfirmed. First, the old tree has a layer it calls Understanding (`intent`, `investigation`, `reevaluation`); I have left it deferred and mapped Bob's "understanding" to traversal and find, which may not be what he means. Second, the old `inquiry` module stands for Bob's "investigations".

### The tiers

**Figure 3. The five tiers and their packages.** A package may import from any tier below its own, never from one above. The colours here mark the same tiers in every later figure.

![Five stacked tiers, imports pointing down only: edges, slices, substrate, kernel, foundations, each with its packages.](figures/fig-3-tiers.svg)

**Foundations.** Pure packages that take bytes or values and return results. No storage, no clock, no words. Formats, recognisers, civil time, calculation, signatures, jurisdiction profiles, and the fleet workers. These are not Bob's constructs: a construct has tables, sources and record types of its own; a foundation has none.

**Kernel.** Several small packages, not one:

| Package | Owns | Drawn from |
|---|---|---|
| `kernel/grammar` | ids, canonical JSON, front matter, the one hash | `record-grammar` |
| `kernel/store` | the database handle, migrations, transactions, id allocation, leases, history, purge; gives each package a handle that sees only its own tables, plus read access to tables another package has declared as exposed | `record-core` |
| `kernel/record` | the bundle, the one write path, the check gate with a registration seam, and a change feed | `promotion` |
| `kernel/authority` | members, capabilities, the fence, projects | `member-roster`, `membership`, `project-roster` |
| `kernel/credentials` | sessions, passwords, signer keys | `credentials` |
| `kernel/provenance` | the register and receipts | `provenance` |
| `kernel/ops` | how a package declares an act: which classes of caller may call it, its grade, its answer shape, its refusal codes; admission and dispatch | `op-declarations`, `op-capabilities`, `op-grades`, `admission`, `answer-envelope`, `store-door`, `store-request`, `control-plane` |
| `kernel/construct` | what a substrate construct declares: its record and relationship kinds, how its records cite and grade, what it publishes for traversal and for find | `connection-grammar` |
| `kernel/work` | how a package asks for a piece of work without knowing whether a member or an AI will do it; routes register here | new; nothing in the old tree was found doing this |
| `kernel/scheduler` | one alarm, consumers register | `scheduler` |
| `kernel/instance` | which group, which profiles | `instance-setup` |

**Substrate.** One package per construct. Each owns its tables and its document kinds, derives its records from content with a citation and a grade, and publishes typed reads as functions. Its tables are private unless it declares one exposed. `substrate/traverse` is the one read across all of them.

| Bob's construct | Package | Old modules | Wave |
|---|---|---|---|
| (the axis every construct hangs on) | `substrate/entities` | `entities` | 4 |
| Ties | `substrate/ties` | `connections`, `id-spaces`; people's ties are held in `lines` today | 4, S2 |
| Time | `substrate/time` | `events`, `progressions`, `local-facts`; engine in `civil-time` | S1 |
| Money | `substrate/money` | `money`, `money-checks`, `budget-doctypes` | S1 |
| Organisational structures, roles, responsibilities, participants | `substrate/organisations` | `lines`, `people`, `roster-reader` | S2 |
| Laws and regulations | `substrate/law` | `standards` (its statute, regulation and ordinance kinds), `law-relations`, `duties`; profiles in `jurisdictions` | S2 |
| Standards | `substrate/standards` | none of its own; `standards` holds a code only as a kind of legal instrument | S2 |
| Policies | `substrate/policies` | `standards` (its "adopted policy" and "public commitment" kinds) | S2 |
| Court, regulator and agency judgments | `substrate/judgments` | `standards` (its "court decision or order" kind), `court-citations`, `court-doctypes`, and the treatment links in `law-relations` | S2 |
| (analysis, named by the canon's capability ladders) | `substrate/analysis` | `calculations`, `workbooks`, `calc-grammar`, `sheet-worker` | S2 |

**Laws, standards, policies and judgments.** Bob's definitions (17 December):

- A **standard** is a code conduct is measured against: a building code, a fire code and the like.
- A **policy** is a stated principle an administration must follow. Policies are the promises, understandings, messages and other covenants that define an administration's relationships to others, beyond the regulations and judgments it is legally bound to.

The old tree has one module for all of this, `standards`, and uses "standard" for anything a government act is measured against: statute, regulation, ordinance, court decision, adopted policy, public commitment. That is a wider sense than Bob's, and it hides the distinction that matters most to a case. My reading of what separates the four is where the binding force comes from:

| Construct | Binds because | A departure from it is |
|---|---|---|
| Laws and regulations | a legislature or rule-making body enacted it | unlawful |
| Judgments | a court, regulator or agency ordered or decided it | a breach of an order, or contrary to precedent |
| Standards | a law adopts or incorporates the code, or a contract or the administration itself commits to it | a failure to meet the code, unlawful only where a law adopted it |
| Policies | the administration gave its word | a broken promise, not an unlawful act |

A case must say which of these it is alleging, so the four are separate packages with separate record kinds. They do share one mechanical shape: an issuer, a citation, a period in force, and the question "what was in force on this date". I would put that shape in a small pure library in foundations, so the four packages share code without sharing tables. The link by which a law adopts a standard is a relationship between two constructs, which the old `law-relations` module already records as an incorporation.

Two things I have not verified: whether the old code holds regulator and agency determinations at all, or only court decisions; and how much of `standards` is the shared shape and how much is kind-specific.

**The seed of this tier.** The old tree already holds it. `connection-grammar` is a registry where each owner of a relationship kind registers, and `explore` is "the one read across every owner of a relationship", each hop cited and graded, the weakest hop governing. That is Bob's traversal, built once. The construct contract widens that registration from relationship kinds to everything a construct declares.

**Figure 4. The construct contract: four things every substrate construct does.**

![One construct cites content, registers its kinds with kernel/construct, writes through kernel/record, and publishes typed reads to traverse and find, which inquiry uses.](figures/fig-4-construct-contract.svg)

**Slices.** Each is one capability end to end: its tables, its rules, its ops, its feed items and its screens. A slice imports kernel contracts, foundations and what the substrate publishes, and other slices only through what they publish.

**Edges.** Words, the interface shell, the composition root, distribution. The assistant is a slice: it owns tables, ops and rules of its own, and the interface presents it. They import slices; nothing imports them.

### Tables and the width of an interface

Bob's rule (17 December, clarified the same day): the aim is narrow package interfaces. The tables a package uses are implementation detail by default. Exposing one outside the package is allowed, but it widens the interface, so each exposure must be justified. An earlier draft of this section read the rule as an absolute ban; that was my overstatement.

What the rule asks of the architecture is that an exposed table is a decision, never an accident:

- **Private by default.** `kernel/store` gives each package a handle that sees only its own tables.
- **Exposure is declared in the contract.** The owning package names the table, the columns it promises to keep stable, and the reason. From then on those columns are interface: changing them is a contract change, reviewed like any other.
- **Access follows the declaration.** The store grants another package read access only to what an owner has declared, and a build check fails SQL against anything undeclared. The 340 module-and-table pairs in the old tree are the same thing done without a declaration.
- **Read-only unless argued otherwise.** I would let an exposed table be read by others and written only by its owner, so the one write path and its checks still hold. A case for shared writing would need its own justification.

The justification is ordinary engineering judgement (Bob, 17 December), weighed on the usual grounds:

| Ground | The question it asks |
|---|---|
| Interface fragility | How likely are these columns to change, and how many packages break when they do? |
| Minimum visible complexity | Does a reader of the contract now have to understand more than a function would have shown them? |
| Execution performance | Is there a measured cost that a function or a read model cannot remove? |
| Encapsulation | What rule of the owning package can a reader of the raw table now get wrong or bypass? |

The cases I would expect to pass are those where a function call per row cannot do the job: a join across many rows for find or traverse, or a bulk read for export. The usual alternatives remain, and each has its own cost: a read function (narrowest, slow for joins), or a consumer-owned read model fed by the change feed (no widening, but the data is held twice).

Two things follow whichever way a case is decided:

- **Tests obey the same line.** A package's tests set up another package's state through its contract, never by writing its rows.
- **Exposed tables bind the storage engine.** A table another package queries must stay in an engine both can reach. That is a cost to weigh when storage at scale is designed, and a reason to keep the list of exposures short.

### The assistant package

Bob's description (17 December) gives the assistant package four jobs:

| Job | What it offers | In the old code |
|---|---|---|
| A provider-neutral interface | The rest of the system asks for a model turn or a run and never names a provider | Not neutral. `agent-model` and `ai-accounts` both state that Claude is today's only provider |
| A provider catalogue | Ops the interface uses to let administrators and members choose from known providers and add to the list | Not found. I saw no provider list in the stated purposes or in a search of the three most likely modules |
| Account transition | The move from a member's own AI account to one a project or the group provides, and which account pays for an act | Built. `ai-accounts` holds a member's own, a project's and the group's accounts and chooses the one an act uses; `ai-use` holds spend and limits |
| Routing | Functions other packages use so that an operation is presented to a member or handed to an AI, without the asking package knowing which | Not found as a general mechanism. `affordances` says which acts exist for a caller, and `queue` and `tasks` present work to members, but I saw nothing that chooses between a member and an AI |

This is from the modules' stated purposes and one search, not a reading of the code. Bob expects much of this design to be in the code already, so the two "not found" rows need a proper look before they are relied on.

**Where the routing contract lives.** I agree with the aim and would place the contract one tier lower than the assistant. If a substrate or kernel package calls a function in the assistant package, it imports upward, and it stops working in a group that has no assistant. So the contract belongs in the kernel, as `kernel/work`:

- A package declares a kind of work: what is asked, the shape of the answer, and which classes of actor may do it.
- Routes register. The feed registers the member route and is always present. The assistant package registers the AI route when a group enables it.
- The router picks a route for each request, using what the assistant package knows: whether AI is enabled, whether this kind of work is allowed to a machine, and whether an account can pay.
- The answer comes back through the same op either way.

The asking package stays ignorant of the route, as Bob requires. The record does not: the canon holds that machine work is labelled and graded as machine work, so `kernel/work` stamps each answer with who did it, and the asking package never has to.

**Figure 9. A package asks for work without knowing who will do it.**

![A package asks kernel/work for a piece of work. The router sends it either to the feed and interface, where a member does it, or to the assistant, which hands it to a registered AI provider if AI is enabled, allowed for that kind of work, and an account can pay. The answer returns through the same op, labelled as member work or machine work.](figures/fig-9-work-routing.svg)

Figures 5 and 9 are the two halves of Bob's duality. Figure 5 is inbound: a member or an AI calling ops. Figure 9 is outbound: the system needing something done by one or the other.

### Two clients, one set of ops

Bob's requirement: every capability is fully reachable through the interface without AI, and an enabled assistant, from any provider, is a click away throughout. The assistant is optional and central at once.

This is a constraint on `kernel/ops` from the first contract, not a feature added later. An op declares which classes of caller may call it. The interface and the assistant call the same ops; neither has a private path. A group that never enables AI loses no capability, and a group that does gets no second architecture.

**Figure 5. The interface and the assistant are two clients of the same ops.**

![A member uses the interface and may ask the assistant. The interface, the assistant, a stranger and the scheduler each reach kernel/ops as a class of caller; admission then dispatch lead to the same ops declared by slices and constructs.](figures/fig-5-two-clients.svg)

The canon's limits on the machine (it may find, pursue, extract, check and request capture; it never touches the provenance chain, never attests, never concludes) become admission rules on the AI caller class, stated once.

### The capture boundary

Bob's threat model: Civicsmith's work threatens finances, ambitions and standing, so attempts to discredit or sabotage the record, the members and the product are to be expected from the first beta member. File safety is therefore part of how a document enters, not a neighbouring feature.

Capture and acquisition are two halves of one intake package, named in Bob's sense. Capture is the evidentiary transfer of a document into the store. Acquisition is parsing what a captured document contains. The old code uses the names differently: its `capture` and `acquisition` are both the transfer side, and its parsing is `reading-pipeline` and `extraction`.

**Figure 6. The intake package: one way in, and nothing unscanned enters the record.** This is the target shape; I have not yet read how the old `file-safety` module sequences these steps.

![A source feeds capture: bytes are held outside the record, scanned by file safety, and only on passing are hashed, stored and receipted into the provenance register. A failed scan is refused with its reason recorded. Acquisition then reads the document into graded readings, which become content.](figures/fig-6-intake.svg)

### Rules I would hold from the first commit

- A package's contract is one short file. Other packages and their sessions read the contract, never the source.
- A contract holds ops, functions, events and registrations. It holds a table only where the exposure is justified, and then the exposed columns are declared in it.
- No package issues SQL against a table it does not own unless the owner's contract declares that table exposed. A check enforces it.
- Packages return codes; words are bound at the edge.
- Central lists are assembled from registrations, never hand-written.
- Every package is fully tested by its own tests, which run alone without booting the plane. Whole-product walks live in one end-to-end package at the top, and prove only that the parts are wired.
- Storage is reached through the store package's contract, never by a raw engine call, so the engine can change with scale.
- Every capability is an op. The interface and the assistant are two clients of the same ops.
- A package that needs work done asks `kernel/work`. It never imports the assistant and never learns which route was taken.
- Nothing enters the record except through capture, and nothing passes capture unscanned.
- A construct is added by writing a package that meets the construct contract. No kernel or traversal change.
- A size budget per package, with the split made when it is reached.

## 3. Modes

| Mode | Meaning |
|---|---|
| LIFT | Move nearly as is. Remove the word-list import and the process history in comments. Port a trimmed set of tests. |
| RESHAPE | Keep the behaviour and most of the code. Redraw the boundary: narrow contract, no foreign SQL, register instead of being enumerated. |
| REDESIGN | Design the contract fresh, then fill it using the old code as reference. Used for the kernel and the central registries. |
| REBUILD | Re-specify from the canon and build fresh on the new kernel, with the old tests run as an oracle where they apply. |
| DEFER | Not in the first spine. Stays in the old repo until its turn, then gets its own mode. |
| DROP | Do not carry. The need is met another way. |

The substrate modules moved in this revision are marked RESHAPE as a default. I read each one's stated purpose but not its code, so each mode is provisional until its turn comes.

### The waves

Waves 0 to 7 with S1 are a proposed first spine. A group can install nothing yet, but a member can sign in, capture a document safely, read it, find it, hold what it says about time and money, traverse that, ask a question that rests on it, and publish a signed case, with its declared bias, that a stranger can verify. S1 exists to prove the construct contract on two unlike constructs before inquiry is built on it: time is mostly derivation over an engine, money is table-heavy with its own document kinds. S2 brings the remaining constructs one package at a time: organisations, laws, standards, policies, judgments and analysis.

Which constructs come before inquiry, and whether S2 must be complete before the first beta, are Bob's decisions; section 6 lists them.

**Figure 7. Build order.** Line counts are the old source each wave draws on.

![The first spine runs through waves 0, 1, 2, 3, 4, S1, 5 and 6, with wave 7, the interface, growing beside waves 1 to 6. After the spine come S2, the assistant, action and distribution.](figures/fig-7-build-order.svg)

**Figure 8. Old source lines by mode.** The exact figures are in the table below.

![Bar chart of old source lines by mode: LIFT 60,625 in 32 modules; RESHAPE 134,976 in 47; REDESIGN 66,367 in 18; REBUILD 32,608 in 9; DEFER 125,324 in 66; DROP 15,603 in 6.](figures/fig-8-modes.svg)

### Totals by mode

| Mode | Modules | Source lines | Test lines |
|---|---:|---:|---:|
| LIFT | 32 | 60,625 | 63,349 |
| RESHAPE | 47 | 134,976 | 210,762 |
| REDESIGN | 18 | 66,367 | 90,529 |
| REBUILD | 9 | 32,608 | 64,133 |
| DEFER | 66 | 125,324 | 185,287 |
| DROP | 6 | 15,603 | 25,603 |
| **All** | 178 | 435,503 | 639,663 |

### Totals by wave

| Wave | What | Modules | Old source lines | Old test lines |
|---|---|---:|---:|---:|
| 0 | Foundations that need nothing | 5 | 9,453 | 13,016 |
| 1 | Kernel, with the construct contract | 21 | 76,292 | 101,880 |
| 2 | Capture: evidentiary transfer, with file safety | 9 | 24,728 | 44,436 |
| 3 | Acquisition (parsing) and content | 16 | 45,615 | 62,980 |
| 4 | Find, entities and ties | 6 | 19,431 | 26,794 |
| S1 | Substrate, first two constructs: time and money, plus traversal | 6 | 9,968 | 11,774 |
| 5 | Inquiry slice | 8 | 23,762 | 38,856 |
| 6 | Publication slice, with declared bias | 11 | 31,649 | 58,299 |
| 7 | Interface shell, feed, journeys (grows with each slice) | 7 | 20,334 | 36,507 |
| S2 | Substrate, remaining constructs: organisations, law, standards, policies, judgments, analysis | 13 | 25,788 | 23,515 |
| dist | Distribution | 4 | 10,452 | 17,349 |
| assistant | Assistant and AI runs | 16 | 30,562 | 49,001 |
| action | Action layer | 14 | 34,470 | 44,164 |
| later | Everything else deferred | 36 | 57,396 | 85,489 |
| - | Dropped | 6 | 15,603 | 25,603 |

Waves 0 to 7 with S1 together draw on 261,232 old source lines and 394,542 old test lines. Adding S2 brings that to 287,020 and 418,057.

## 4. Every module

Importers and imports count other modules, from the actual import statements. Sizes are lines in files each module owns.

### Old layer 1: Foundations

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `setup-words` | 33,655 | 505 | 165 | 0 | REDESIGN | 1 | edge/words | Imported by 137 of 141 modules below the interface. Keep the word data; invert the dependency so packages return codes and words are bound at the edge. |
| `record-grammar` | 2,650 | 2,244 | 120 | 1 | RESHAPE | 1 | kernel/grammar | Ids, canonical JSON, front matter, the one hash. 60 exports and 120 importers: narrow it before anything builds on it. |
| `jurisdictions` | 3,853 | 5,341 | 40 | 2 | LIFT | 0 | found/jurisdictions | Profiles as data plus validator. |
| `civil-time` | 1,514 | 1,294 | 44 | 2 | LIFT | 0 | found/civil-time | Pure engine. |
| `calc-grammar` | 1,441 | 1,083 | 15 | 3 | LIFT | S2 | found/calc | Pure engine; comes with calculations. |
| `connection-grammar` | 709 | 957 | 18 | 3 | REDESIGN | 1 | kernel/construct | Registry where each owner of a relationship kind registers. The seed of the construct contract: widen it from "relationship kinds" to everything a construct declares. |
| `test-support` | 3,634 | 2,640 | 0 | 1 | DROP | - | - | Replace with a small test kit per package. Carry the ZIP writer only if a reader test needs it. |
| `runtime-limits` | 561 | 1,094 | 36 | 1 | LIFT | 0 | found/runtime-limits | CPU and byte accounting a Worker cannot get otherwise. |
| `signatures` | 917 | 1,901 | 14 | 1 | LIFT | 0 | found/signatures | SSHSIG and timestamp statements. |
| `bundler` | 4,525 | 6,860 | 8 | 3 | RESHAPE | dist | dist/bundler | Keep verify-what-you-ship; lean on esbuild for the rest. Its tests reach nine later modules. |
| `court-citations` | 4,535 | 398 | 1 | 1 | LIFT | S2 | found/court-citations | Vendored reporter and court data; comes with judgments. |
| `id-spaces` | 714 | 1,071 | 4 | 2 | LIFT | S2 | found/id-spaces | Pure judgement of shared identifiers; comes with ties breadth. |
| `subresources` | 1,620 | 745 | 11 | 2 | LIFT | 2 | found/html-capture | Pure over fetched bytes. |
| `ooxml` | 2,608 | 3,386 | 12 | 1 | LIFT | 0 | found/formats-container | Dependency-free ZIP and XML container reader. |
| `csv-reader` | 1,338 | 1,978 | 2 | 2 | LIFT | 3 | found/formats | Reader. |
| `office-readers` | 4,730 | 4,088 | 5 | 5 | LIFT | 3 | found/formats | DOCX, PPTX, XLSX readers. |
| `odf-reader` | 2,903 | 2,647 | 4 | 5 | LIFT | 3 | found/formats | ODT, ODS, ODP reader. |
| `pdf-reader` | 5,765 | 5,964 | 7 | 3 | LIFT | 3 | found/formats-pdf | 5.8K lines in one file; split on the way in. |
| `format-registry` | 505 | 1,373 | 6 | 5 | LIFT | 3 | found/formats | The one place a format is known; already an inversion point. |
| `text-chain` | 2,085 | 2,150 | 12 | 2 | LIFT | 3 | found/text-chain | Transcription provenance chain rules. |
| `site-profiles` | 1,127 | 971 | 2 | 2 | LIFT | 3 | found/recognisers | Host-stack recogniser. |
| `docprofile` | 1,420 | 2,209 | 10 | 3 | LIFT | 3 | found/recognisers | Content-type recogniser and layered change. |
| `doctypes` | 4,291 | 3,069 | 2 | 4 | LIFT | 3 | found/recognisers | Document kinds. |
| `legistar-reader` | 526 | 560 | 3 | 2 | LIFT | later | found/readers-civic | Comes with following and events. |
| `roster-reader` | 1,122 | 840 | 1 | 2 | LIFT | S2 | found/readers-civic | Comes with organisations. |
| `court-doctypes` | 877 | 640 | 1 | 3 | LIFT | S2 | found/readers-civic | Comes with judgments. |
| `budget-doctypes` | 1,067 | 683 | 1 | 2 | LIFT | S1 | found/readers-civic | Comes with money. |
| `image-codecs` | 3,584 | 3,953 | 2 | 2 | LIFT | 3 | found/images | Pure decoders; needed by the OCR tier. |
| `pdf-pixels` | 1,757 | 3,042 | 3 | 4 | LIFT | 3 | found/images | Page to pixels; shares a package folder with pdf-worker today, separate them. |
| `image-cover` | 1,348 | 1,766 | 2 | 3 | LIFT | later | found/images | Redaction for published copies. |
| `doc-clean` | 1,157 | 1,530 | 1 | 5 | LIFT | later | found/images | Metadata stripping for member documents. |
| `pdf-worker` | 404 | 1,121 | 0 | 4 | LIFT | 3 | fleet/pdf-worker | Already its own package. |
| `ocr-worker` | 2,183 | 2,394 | 0 | 4 | LIFT | 3 | fleet/ocr-worker | Already its own package. |
| `sheet-worker` | 968 | 1,000 | 1 | 3 | LIFT | S2 | fleet/sheet-worker | Already its own package; comes with workbooks. |
| `file-scanner` | 3,049 | 3,161 | 1 | 3 | LIFT | 2 | fleet/file-scanner | Already its own package; travels with file safety. |

### Old layer 2: Record and authority

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `member-roster` | 2,959 | 4,421 | 5 | 2 | REDESIGN | 1 | kernel/authority | One concept split three ways for size; design the authority contract once. |
| `record-core` | 2,505 | 5,393 | 99 | 2 | REDESIGN | 1 | kernel/store | The centre of the hidden coupling: other modules issue SQL at its tables from 100 places. New store hands each package only its own tables; what others need, the owner offers as functions, or as a declared and justified exposed table. |
| `membership` | 1,681 | 5,367 | 100 | 4 | REDESIGN | 1 | kernel/authority | 100 importers. See member-roster. |
| `project-roster` | 1,726 | 3,639 | 15 | 5 | REDESIGN | 1 | kernel/authority | Projects as working groups; minimal first, votes and rescue later. |
| `ai-accounts` | 2,215 | 3,847 | 13 | 4 | DEFER | assistant | slice/assistant | Comes with the assistant. |
| `credentials` | 2,799 | 5,171 | 17 | 5 | RESHAPE | 1 | kernel/credentials | Sessions, passwords, signer keys now; AI credentials and security tally later. |
| `promotion` | 4,000 | 5,248 | 48 | 6 | REDESIGN | 1 | kernel/record | The one write path and the check gate. Keep the rule, add a registration seam so slices contribute checks without the kernel importing them. |

### Old layer 3: Intake and provenance

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `host-governor` | 464 | 1,351 | 9 | 1 | LIFT | 2 | intake/capture | Small, self-contained pacing. |
| `provenance` | 3,385 | 5,835 | 43 | 7 | RESHAPE | 1 | kernel/provenance | Trust root: register and receipts. Its tables are read directly from 55 places; publish reads instead. |
| `attestation` | 603 | 1,122 | 9 | 6 | RESHAPE | 2 | intake/capture | Timestamps and co-archive. |
| `provenance-routes` | 1,233 | 1,510 | 3 | 6 | DEFER | later | intake/capture | Route reconstruction and assessment. |
| `capture-sources` | 2,909 | 3,445 | 7 | 5 | RESHAPE | 2 | intake/capture | Start with direct fetch and upload; Drive, archive and rendered pages follow. |
| `acquisition` | 4,485 | 10,031 | 13 | 17 | REBUILD | 2 | intake/capture | In the old code this is the fetch act (fetch, hash, store, receipt), not parsing. Rebuild with `capture` as the evidentiary-transfer half of the intake package. |
| `capture` | 5,027 | 10,597 | 23 | 13 | REBUILD | 2 | intake/capture | See acquisition. 24 tables. |
| `doorbell` | 1,206 | 2,509 | 7 | 6 | DEFER | later | intake/capture | Public intake without an account. |
| `file-safety` | 3,411 | 4,925 | 3 | 14 | RESHAPE | 2 | intake/capture | Part of the capture boundary by Bob's decision (16 Dec): nothing enters the record unscanned, from the first beta member. 14 imports to narrow. |
| `sources` | 1,095 | 1,847 | 8 | 6 | DEFER | later | intake/capture | Source disclosure history. |

### Old layer 4: Content

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `calibration` | 1,048 | 1,098 | 4 | 4 | DEFER | later | intake/acquisition | Engine fidelity measurements. |
| `reading-pipeline` | 4,546 | 12,085 | 2 | 9 | RESHAPE | 3 | intake/acquisition | The tier ladder: the parsing half of the intake package (Bob's "acquisition"). 88 exports; publish the ladder, hide the rest. |
| `extraction` | 4,989 | 10,623 | 22 | 15 | RESHAPE | 3 | intake/acquisition | Stores readings. Its tables are read directly from 27 places. |
| `content` | 3,988 | 5,313 | 29 | 11 | RESHAPE | 3 | slice/content | The unit everything cites. Small sharp contract: extent grammar and content address. |

### Old layer 5: Meaning, bias and retrieval

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `entities` | 2,642 | 4,370 | 32 | 11 | RESHAPE | 4 | substrate/entities | The entity axis every construct hangs its records on. Registry and aliases first; bias subject registry later. |
| `events` | 2,828 | 3,080 | 23 | 12 | RESHAPE | S1 | substrate/time | Happenings held apart from the dates documents state; timelines and three-valued sequence. |
| `lines` | 1,018 | 1,265 | 12 | 11 | RESHAPE | S2 | substrate/organisations | Structure of bodies and offices, who held each post, and people's ties, each dated, cited and graded. |
| `local-facts` | 1,516 | 1,995 | 13 | 10 | DEFER | later | substrate/time | Member confirmation of local calendar and offices; comes with deadlines. |
| `connections` | 3,081 | 4,173 | 19 | 12 | RESHAPE | 4 | substrate/ties | Member-recorded connections between records. Needed early because strength rests on the weakest connection. |
| `observation-log` | 3,128 | 2,352 | 17 | 7 | RESHAPE | 4 | slice/find | Recording that a look found nothing is core doctrine; keep it in the first spine. |
| `law-relations` | 933 | 1,140 | 2 | 4 | RESHAPE | S2 | substrate/law | How one instrument bears on another: amendment, repeal, incorporation, and later decisions' treatment of a decision. Incorporation is how a standard such as a building code comes to bind. |
| `standards` | 3,623 | 4,021 | 19 | 17 | REDESIGN | S2 | substrate/law, standards, policies, judgments | Its "standard" means anything an act is measured against: statutes, regulations, ordinances, court decisions and orders, adopted policies, public commitments. Bob (17 Dec) holds laws, standards, policies and judgments as four constructs, so this module splits four ways; the contract is designed fresh. |
| `progressions` | 2,248 | 2,753 | 11 | 14 | RESHAPE | S1 | substrate/time | Declared flows and the stages real documents thread through; missing and overdue stages derived on read. |
| `money` | 1,643 | 2,191 | 15 | 13 | RESHAPE | S1 | substrate/money | Money facts with their axes; refuses sums across axes. The table-heavy construct that proves the contract beside time. |
| `money-checks` | 1,026 | 1,336 | 4 | 8 | RESHAPE | S1 | substrate/money | Checks that raise questions, never verdicts. |
| `duties` | 2,224 | 2,479 | 13 | 18 | RESHAPE | S2 | substrate/law | Obligations, prohibitions and powers: who owes what, to whom, by when, under which authority. |
| `people` | 2,320 | 2,605 | 9 | 15 | RESHAPE | S2 | substrate/organisations | The people the record is about; never concludes about a person. |
| `explore` | 1,156 | 1,731 | 2 | 7 | RESHAPE | S1 | substrate/traverse | The one read across every registered owner, each hop cited and graded, the weakest governing. This is the traversal Bob describes; it proves the construct contract. |
| `bias` | 1,922 | 2,044 | 11 | 6 | RESHAPE | 6 | slice/bias | In the first spine by Bob's decision (16 Dec): undeclared bias is the danger, and a case should not publish without its declared lens. |
| `query-language` | 3,028 | 2,124 | 3 | 7 | RESHAPE | 4 | slice/find | Grammar and compiler; pure once it stops reading other tables. |
| `retrieval-browse` | 1,449 | 2,319 | 1 | 13 | DEFER | later | slice/find |  |
| `retrieval` | 3,177 | 5,763 | 16 | 12 | REBUILD | 4 | slice/find | Reads 22 tables owned by other modules. Rebuild as an index fed by what packages publish. |
| `calculations` | 4,281 | 5,066 | 10 | 14 | RESHAPE | S2 | substrate/analysis | Numbers a finding can rest on. The canon's ladders name analysis as its own construct. |
| `workbooks` | 1,732 | 1,907 | 2 | 8 | RESHAPE | S2 | substrate/analysis | A member's spreadsheet analysis, recomputed by a second engine. |

### Old layer 6: Inquiry and the assistant

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `inquiry-grammar` | 2,056 | 2,013 | 14 | 9 | RESHAPE | 5 | slice/inquiry | Document grammar and checks; registers with the kernel gate. |
| `accepted-work` | 263 | 863 | 10 | 6 | DEFER | later | slice/publication | Comes with case import. |
| `leg-earning` | 1,407 | 1,462 | 8 | 13 | RESHAPE | 5 | slice/inquiry | Rule engine. |
| `inquiry` | 3,851 | 6,105 | 26 | 17 | REBUILD | 5 | slice/inquiry | The central working object. Rebuild on the new kernel with the old tests as oracle. |
| `hypotheses` | 1,132 | 2,174 | 2 | 9 | DEFER | later | slice/inquiry |  |
| `steps` | 1,715 | 1,514 | 9 | 11 | DEFER | later | slice/inquiry |  |
| `citation` | 2,148 | 3,544 | 4 | 11 | REBUILD | 5 | slice/inquiry |  |
| `basis-version-grammar` | 1,128 | 970 | 1 | 6 | RESHAPE | 5 | slice/inquiry |  |
| `basis-versions` | 2,855 | 4,904 | 21 | 12 | REBUILD | 5 | slice/inquiry |  |
| `strength` | 3,081 | 4,955 | 17 | 16 | RESHAPE | 5 | slice/inquiry | Derived, never stated; mostly arithmetic over published reads. |
| `contradiction` | 3,834 | 4,469 | 11 | 15 | DEFER | later | slice/inquiry |  |
| `run-rules` | 2,486 | 1,921 | 15 | 3 | DEFER | assistant | slice/assistant | Pure; lifts when the assistant comes. |
| `ai-use` | 1,310 | 1,801 | 7 | 9 | DEFER | assistant | slice/assistant |  |
| `ai-runs` | 3,812 | 4,760 | 13 | 17 | DEFER | assistant | slice/assistant |  |
| `run-productions` | 2,239 | 2,196 | 4 | 17 | DEFER | assistant | slice/assistant |  |
| `capture-requests` | 2,599 | 3,817 | 9 | 15 | DEFER | assistant | slice/assistant |  |
| `reading-guides` | 1,156 | 1,285 | 4 | 6 | DEFER | assistant | slice/assistant |  |
| `skills` | 2,913 | 3,216 | 4 | 10 | DEFER | assistant | slice/assistant |  |
| `question-explorer` | 1,159 | 1,400 | 3 | 17 | DEFER | assistant | slice/assistant |  |
| `answers` | 1,930 | 2,358 | 9 | 12 | DEFER | assistant | slice/assistant |  |
| `agent-harness` | 1,875 | 898 | 1 | 3 | DEFER | assistant | fleet/agent | Pure control tables; lifts. |
| `agent-model` | 1,023 | 1,604 | 2 | 1 | DEFER | assistant | fleet/agent | Lifts. |
| `agent-runner` | 1,160 | 2,609 | 0 | 2 | DEFER | assistant | fleet/agent | Already its own package. |
| `agent-steps` | 1,700 | 3,087 | 1 | 6 | DEFER | assistant | fleet/agent |  |
| `agent-worker` | 2,642 | 13,687 | 0 | 7 | DEFER | assistant | fleet/agent | Already its own package; 13.7K test lines for 2.6K of source. |

### Old layer 7: Understanding

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `intent` | 2,276 | 3,238 | 7 | 13 | DEFER | later | slice/understanding |  |
| `investigation` | 1,583 | 1,274 | 5 | 15 | DEFER | later | slice/understanding |  |
| `reevaluation` | 3,469 | 5,104 | 10 | 18 | DEFER | later | slice/understanding | The kernel must still emit "what changed" from day one so this can be added without reading ten foreign tables. |

### Old layer 8: Publication

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `case-grammar` | 3,185 | 4,907 | 14 | 4 | RESHAPE | 6 | slice/publication | 210 exports, the widest surface in the tree. Decide the contract first. |
| `corpus-export` | 1,126 | 1,146 | 3 | 9 | DEFER | later | slice/publication | "A group that cannot leave can be held": small, and arguably first-spine. |
| `case-carriage` | 1,756 | 3,715 | 7 | 13 | RESHAPE | 6 | slice/publication | Fold into publication. |
| `case-tensions` | 980 | 1,090 | 9 | 10 | DEFER | later | slice/publication |  |
| `publication` | 3,842 | 6,317 | 17 | 16 | REBUILD | 6 | slice/publication | The one irreversible act. Not in an import cycle: `publication/worker.mjs` sits in this folder but belongs to `public-read`, which is what made it look like one. Separate the folders. |
| `publish-schedule` | 682 | 1,171 | 7 | 7 | DEFER | later | slice/publication |  |
| `docket` | 1,661 | 2,698 | 9 | 17 | DEFER | later | slice/publication |  |
| `public-read` | 4,220 | 11,094 | 10 | 10 | RESHAPE | 6 | slice/public-read | Unauthenticated reads; keep it a separate package with its own door. |
| `project-stage` | 381 | 605 | 3 | 6 | DEFER | later | slice/publication |  |
| `network-notices` | 1,408 | 2,056 | 6 | 13 | DEFER | later | slice/network |  |
| `case-catalogue` | 1,015 | 377 | 2 | 4 | RESHAPE | 6 | slice/publication | Well-formedness checks; registers with the gate. |
| `ratification` | 4,102 | 8,886 | 7 | 27 | REBUILD | 6 | slice/publication | Imports 27 modules. Minimal two-signature ceremony first. |
| `case-checker` | 2,243 | 3,207 | 6 | 12 | RESHAPE | 6 | tool/case-checker | A pure function a stranger can run. Keep it standalone; today it reads 14 foreign tables. |
| `case-import` | 2,701 | 4,350 | 6 | 16 | DEFER | later | slice/network | 21 tables. |
| `case-disclosures` | 2,447 | 4,225 | 4 | 28 | RESHAPE | 6 | slice/publication | Minimal disclosures in the first spine; imports 28 modules today. |
| `case-account` | 925 | 1,800 | 5 | 11 | DEFER | later | slice/publication |  |
| `case-inputs` | 1,602 | 2,586 | 7 | 11 | DEFER | later | slice/publication |  |
| `case-authoring` | 3,121 | 7,986 | 5 | 28 | REBUILD | 6 | slice/publication | Minimal preparation of a case. |
| `review` | 1,727 | 3,281 | 3 | 15 | DEFER | later | slice/publication |  |
| `case-check` | 423 | 857 | 4 | 7 | DEFER | later | slice/publication |  |

### Old layer 9: Action

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `conformance` | 2,740 | 4,425 | 10 | 19 | DEFER | action | slice/action |  |
| `consequences` | 2,140 | 2,983 | 6 | 18 | DEFER | action | slice/action |  |
| `action-grammar` | 2,578 | 2,366 | 10 | 6 | DEFER | action | slice/action | Pure grammar; lifts. |
| `action-records` | 1,049 | 1,296 | 3 | 10 | DEFER | action | slice/action |  |
| `actions` | 3,574 | 3,743 | 12 | 22 | DEFER | action | slice/action |  |
| `action-holds` | 1,315 | 2,058 | 6 | 12 | DEFER | action | slice/action |  |
| `action-clocks` | 2,162 | 2,757 | 8 | 16 | DEFER | action | slice/action |  |
| `action-replies` | 690 | 904 | 3 | 7 | DEFER | action | slice/action |  |
| `filing-templates` | 1,939 | 2,455 | 7 | 6 | DEFER | action | slice/action |  |
| `filings` | 3,822 | 5,162 | 7 | 28 | DEFER | action | slice/action |  |
| `escalation` | 2,350 | 4,194 | 7 | 13 | DEFER | action | slice/action |  |
| `action-plans` | 3,395 | 3,589 | 6 | 19 | DEFER | action | slice/action |  |
| `plan-work` | 1,427 | 1,419 | 5 | 15 | DEFER | action | slice/action |  |

### Old layer 10: Operations

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `monitoring` | 4,262 | 5,812 | 8 | 24 | DEFER | later | slice/operations |  |
| `following` | 2,359 | 3,241 | 5 | 20 | DEFER | later | slice/operations |  |
| `link-sweep` | 1,232 | 1,474 | 4 | 12 | DEFER | later | slice/operations |  |
| `scheduler` | 1,047 | 4,008 | 5 | 28 | REDESIGN | 1 | kernel/scheduler | One alarm and a consumer registry is right; today it imports 28 modules. Consumers should register with it. |

### Old layer 11: Interface and distribution

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `wizard-scripts` | 2,903 | 4,185 | 10 | 8 | DEFER | later | ui/wizards |  |
| `op-grades` | 3,689 | 3,710 | 3 | 1 | RESHAPE | 1 | kernel/ops | Each op's grade belongs beside the op that declares it. |
| `affordances` | 2,859 | 7,690 | 5 | 40 | REDESIGN | 7 | kernel/ops | Act pre-flight imports 40 modules. Each slice should declare its own acts. |
| `tasks` | 1,709 | 2,759 | 4 | 10 | DEFER | later | ui/feed |  |
| `machinery-producers` | 1,209 | 1,206 | 2 | 15 | DROP | - | - | Each slice registers its own feed items. |
| `action-producers` | 1,571 | 1,884 | 2 | 16 | DROP | - | - | Same. |
| `queue-producers` | 3,707 | 4,616 | 2 | 28 | DROP | - | - | Same; reads 10 foreign tables. |
| `notice-producers` | 1,702 | 3,464 | 2 | 25 | DROP | - | - | Same. |
| `queue` | 3,550 | 6,345 | 4 | 16 | RESHAPE | 7 | ui/feed | Feed core with a producer registry. |
| `translations` | 1,027 | 1,575 | 4 | 8 | DEFER | later | edge/words | Group translations sit on the new words package. |
| `instance-setup` | 3,884 | 6,102 | 8 | 25 | RESHAPE | 1 | kernel/instance | 24 tables; first spine needs identity and profile choice only. |
| `op-capabilities` | 927 | 128 | 1 | 0 | REDESIGN | 1 | kernel/ops | Central table of every op. Replace with per-package declaration. |
| `op-declarations` | 3,469 | 6,939 | 8 | 3 | REDESIGN | 1 | kernel/ops | 111 exports. Same. |
| `admission` | 1,653 | 3,107 | 4 | 8 | REDESIGN | 1 | kernel/ops | Who may call an op, judged before it runs: keep the rule. |
| `answer-envelope` | 903 | 1,766 | 5 | 88 | REDESIGN | 1 | kernel/ops | One answer shape is right; today it imports 88 modules to decorate refusals. |
| `store-door` | 715 | 2,171 | 1 | 20 | REDESIGN | 1 | kernel/ops |  |
| `signin-door` | 343 | 515 | 3 | 2 | DEFER | assistant | slice/assistant |  |
| `store-assembly` | 3,780 | 11,793 | 1 | 117 | DROP | - | - | Imports 117 modules to build the world. A small composition root plus per-package test kits replaces it, with its 11.8K lines of tests. |
| `store-request` | 559 | 4,184 | 1 | 8 | REDESIGN | 1 | kernel/ops |  |
| `interface-assets` | 192 | 546 | 4 | 0 | LIFT | 7 | ui/assets | Frozen design data. |
| `interface-shell` | 3,439 | 8,555 | 2 | 6 | RESHAPE | 7 | ui/shell | Page, frame, session and routing. |
| `screens-entry` | 1,198 | 2,754 | 1 | 0 | RESHAPE | 7 | ui/screens | Screens already reach the plane only through ops, which is the right boundary. Carry each with its slice. |
| `screens-wizards` | 941 | 2,301 | 1 | 1 | DEFER | later | ui/screens |  |
| `screens-settings` | 5,483 | 7,776 | 2 | 0 | RESHAPE | 7 | ui/screens | Members and account first. |
| `screens-intake` | 3,160 | 9,059 | 2 | 0 | RESHAPE | 2 | ui/screens | Travels with the intake package. |
| `screens-daily` | 4,375 | 8,012 | 1 | 2 | RESHAPE | 4 | ui/screens | Home and find; travels with the find slice. |
| `screens-inquiry` | 7,236 | 14,903 | 1 | 4 | RESHAPE | 5 | ui/screens | 7.2K lines; travels with the inquiry slice, assistant panel later. |
| `screens-investigate` | 3,618 | 7,879 | 1 | 1 | DEFER | later | ui/screens |  |
| `screens-publish` | 3,796 | 5,541 | 1 | 0 | RESHAPE | 6 | ui/screens | Travels with the publication slice. |
| `screens-action` | 5,289 | 6,813 | 1 | 1 | DEFER | action | ui/screens |  |
| `control-plane` | 3,006 | 22,760 | 1 | 34 | REDESIGN | 1 | kernel/ops | The HTTP door. 22.8K test lines against 3K of source, most of them whole-product walks. |
| `plane` | 371 | 8,225 | 0 | 24 | REDESIGN | 1 | app/plane | Composition root; should stay a few hundred lines. |
| `installer-steps` | 2,182 | 2,697 | 1 | 3 | DEFER | dist | dist/installer | Lifts when distribution comes. |
| `installer` | 3,277 | 7,174 | 0 | 7 | DEFER | dist | dist/installer | Already its own package. |
| `site` | 468 | 618 | 0 | 2 | DEFER | dist | dist/site | Trivial lift. |
| `stewards` | 879 | 853 | 0 | 2 | DEFER | later | dist/stewards |  |
| `journey-check` | 3,613 | 2,841 | 0 | 1 | RESHAPE | 7 | e2e/journeys | End-to-end walk; grows one journey per slice. |

## 5. Assets that are not code

| Asset | Size | Proposal |
|---|---|---|
| `docs/architecture/` canon | 25 files, 19K lines | The most valuable thing in the repo. Distil into one product brief plus one spec per construct, with ruling ids and amendment history removed. Keep the originals in the old repo. |
| `build/requirements/<module>.md` | 179 files, 27K lines | Mine for behaviour when a module's turn comes. Do not carry: each line is tied to old boundaries and its own history. |
| Bob's product rulings (`build/rulings-product/`, DEC series) | 9 subject files | Fold the ones still in force into the construct specs as plain statements. |
| `docs/development/ux-substrate/` and `words.json` | 133 files | Carry as design input to the interface edge. |
| Old tests | 640K lines | An oracle, not cargo. Run the relevant ones against a lifted module once, then write fewer tests named for behaviour. The 425 files named for a tranche and the 62 that boot the whole plane do not carry. |
| `build/plan`, `build/jobs`, `build/rulings.md`, `process/` | about 12,000 files | Stay in the old repo as history. |
| `docs/development/measurements/` | 76 files | Keep reachable: these are facts about real documents and platform limits that were expensive to learn. |
| Fixtures (PDFs, spreadsheets, captured pages) | several hundred files | Carry only those a ported test uses. |

## 6. Decisions and open calls

### Decided by Bob (16 December)

1. **The assistant.** The spine works without AI, and the assistant is optional. It is also central to the workflow: every capability is fully reachable through the interface, and an enabled assistant from any provider is a click away throughout. The kernel treats an AI as a class of caller from the first contract (section 2, figure 5).
2. **Declared bias.** In the first spine, in wave 6 with publication.
3. **File safety.** Crucial from the first beta member. Moved to wave 2 with the scanner, as part of the capture boundary.
4. **One authority package.** Agreed.
5. **Narrow interfaces; tables private by default** (17 December). A table may be exposed outside its package where that is justified, and the exposure is then part of the interface. The grounds are the usual ones: interface fragility, minimum visible complexity, execution performance, encapsulation.
6. **The assistant package has four jobs** (17 December): a provider-neutral interface, a provider catalogue, account transition, and routing of work between a member and an AI.
7. **Standards and policies are constructs of their own** (17 December), beside laws and judgments, in the substrate. This also settles that `standards` leaves the Action layer.

### Leaning, not yet firm

8. **Capture and acquisition.** Bob can see them packaged together. This map now shows one intake package with two halves named in his sense. I read "together" as one package family with one published contract and two parts inside, because the two halves together draw on about 26K old source lines before the readers and screens, which is past any sensible size budget for a single package.

### Open


9. **Where the routing contract lives.** Proposed here: in the kernel as `kernel/work`, with the assistant registering the AI route. Bob described the functions as the assistant package's. The behaviour is the same; the difference is which way the import points.
10. **Provider neutrality and the provider catalogue in the old code.** Not found on a light look. To be read properly.
11. **How traverse and find get their speed.** Three options: read functions per hop, their own read models fed by the change feed, or exposed tables in the constructs. To be measured on the first two constructs, and the first real test of what justifies an exposure.

12. **Storage and scale.** Still the largest kernel decision. Bob says design discussion for small, mid-sized and enterprise use is recorded in canon documents. A search of `docs/architecture/` for Iceberg, sharding, multiple Durable Objects and enterprise scale found one relevant line: a community's structure "fits one Durable Object's SQLite (10 GB)" (`BIO_Capability_Ladders_v0_1.md`, line 378). A pointer to the document is needed. The substrate tier raises the stakes: traversal joins across constructs, so the store contract must make cross-construct reads cheap without letting one construct read another's tables.
13. **Which constructs come before inquiry.** Proposed: time and money in S1, the rest in S2. And whether S2 must be complete before the first beta.
14. **A word for all four.** Laws, standards, policies and judgments are each something conduct is measured against. The old tree calls that a "standard", which now means something narrower. The Action layer's conformance work needs one word for the wider sense. I would use "norm"; Bob's call.
15. **Regulator and agency judgments.** Whether the old code holds them, or only court decisions. To check when the judgments package's turn comes.
16. **The word "construct".** The canon's System Design uses it for all 17 major parts of the system, including membership, publication and the scheduler. Bob's notes use it for the substrate bodies. This map says "substrate construct" for the second sense; a settled name is needed before the specs are written.
17. **Understanding.** Whether Bob's "understanding" is traversal and find, or also the old layer of that name (`intent`, `investigation`, `reevaluation`), which is still deferred here.
18. **Corpus export.** Recommended in the first spine; it is about 1,100 lines and guards a founding principle. Not yet answered.
19. **The cross-table SQL count.** An estimate. Measure it with a parser before the store and construct contracts are fixed.

## 7. What I did not examine

- The interface's quality and whether the deployed product works end to end.
- The `process4` and `neoprocess` repositories.
- The contents of the fixtures and the measurement files.
- Whether old tests pass in full: three modules were run (497 of 498 passed, on Node 22 rather than the pinned 26).
- The code of the AI modules. For the fourth revision I read the stated purpose of ten AI and feed modules and ran one search for provider names.
- The code of the substrate modules. For the second revision I read the stated purpose of 18 modules in `build/requirements/`, the construct table in `BIO_System_Design.md` section 3, and the import statements of `publication`, `docket` and `public-read`. Nothing else in the old tree was opened.
