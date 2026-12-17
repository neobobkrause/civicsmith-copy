# Civicsmith harvest map

Written 16 December 2026 from `neobobkrause/civicsmith-copy` at commit `b356b42` (main, 4 December 2026). Revised the same day after Bob's review of the open calls, and again after Bob's first architecture notes. This is an analysis, not a decision: every mode, wave and target below is a proposal for Bob to accept, change or strike.

**What changed in this revision**

- A **substrate tier** is added between content and understanding. It holds the bodies of knowledge an investigation traverses (time, money, law, organisations, ties and others). The earlier map deferred most of them; 19 modules move out of "later" into two new waves, S1 and S2.
- A **dimension contract** joins the kernel, so that every dimension has one shape.
- **File safety** moves into the capture wave, as part of the capture boundary.
- **Capture and acquisition** become two halves of one intake package, named in Bob's sense.
- The **assistant** stays after the spine in build order, but the kernel's op contract now carries the requirement that the interface and an assistant are two clients of the same ops.
- `standards` moves out of the Action layer into the substrate.
- A wrong note is corrected: `publication` is not in an import cycle.
- Eight diagrams are added.

**Third revision, 17 December, after Bob's notes on standards and policies**

- **Standards** and **policies** are dimensions of their own, beside laws and judgments. The old `standards` module covers all four under one word, so it now splits four ways and its mode changes from RESHAPE to REDESIGN.
- The eight figures are redrawn as SVG files in `figures/`, with one colour per tier throughout. `figures/build_figures.py` regenerates them.

**Fourth revision, 17 December, after Bob's notes on tables and on the assistant**

- **Tables and interface width.** A package's tables are implementation detail by default. Exposing one widens the interface and must be justified and declared in the contract.
- **The assistant is a package with four jobs**, not only a second client: a provider-neutral interface, a provider catalogue, the move between a member's own AI account and a project's or the group's, and the routing of work to a member or an AI.
- A proposed eleventh kernel package, `kernel/work`, holds the routing contract so that lower packages never import the assistant. Figure 9 is added.

**Fifth revision, 17 December: five open calls investigated in the old code and documents**

- **Cross-table SQL is measured**, not estimated. The headline holds, and nearly all of it is read-only and concentrated on a few kernel tables. Report and scripts are in `measurements/cross-table-sql/`.
- **Storage and scale: the design exists.** Bob's October rulings set three service levels and a record split across objects. It was in `build/`, which the handoff had classed as history.
- **File safety: the old code captures first and scans afterwards.** Figure 6 is redrawn to a receipt-first shape with a gate before use.
- **Laws, standards, policies, judgments: the canon already rules them separate dimensions**, and about four fifths of the `standards` module is one shared core. The packaging proposal changes accordingly.
- **The assistant: only account transition is built.** Provider neutrality and the catalogue are designed in a plan folder; routing between a member and an AI does not exist.

**Sixth revision, 17 December: Bob's decisions on the fifth, and a storage assessment**

- Decided: the receipt-first capture gate; work routing in the kernel; Anthropic as one provider among several; a shared core with thin layers for laws, standards, policies and judgments; tables exposed where the full set of tradeoffs justifies it.
- File safety tools, like AI providers, are chosen by each group from a catalogue.
- The October storage design is an input, not a constraint: storage is re-derived as the architecture changes. `STORAGE-ASSESSMENT.md` beside this file assesses SQLite, Iceberg and Parquet for service levels 2 and 3.

**Seventh revision, 17 December: understanding, the beta, and more decisions**

- **Understanding is defined** in Bob's words: the combined substrate of data, reasoning and experience on which members, with an optional AI, make judgments. A new wave U brings hypotheses, contradictions, re-evaluation and intent out of "later".
- **Every dimension is in before the beta.** S2 and U are now "before the beta", not "after the spine". Figure 7 is redrawn.
- **Corpus export joins the first spine**, in wave 6.
- "Norm" is the word for anything conduct is measured against.
- Storage: the SQLite starting position is accepted; background search and dependence on a Cloudflare product at levels 2 and 3 are both accepted.

**Eighth revision, 17 December: the principles read, and the split designed**

- **`PRINCIPLES.md`** states the founding principles and the ruled relationship between the machine and the member, from the canon and Bob's rulings. Bob pointed out that the map had been drawn without them. Three of the map's proposals contradicted them and are corrected: work routing, the assistant as a caller, and the description of who judges. Figures 5 and 9 are redrawn.
- **`SPLIT-DESIGN.md`** is the design pass Bob asked for. Its main finding is that the record should be split by kind of data, into five scopes, and not per project as the October design had it.

**Ninth revision, 17 December: Bob's answers on the gate, the global record, the beta and measurement**

- **The record is as global as it can be**, from documents through to understanding. A project is a focus on it, and what is strictly per project stays small.
- **Evidence and reasoning are a gate** on what goes into a work product. Design Requirement 12 may need to evolve to say so.
- **The assistant and action are in the beta.** Figure 7 is redrawn.
- **Commits in the owning scope** are favoured for the write path.
- **Measurement is disciplined:** justified, surgically scaled, and done only when the result is a unique and valued input to a material decision. The measurements proposed earlier are re-examined against that.
- **A published case stands by itself,** on its evidence and reasoning; cases are imported read-only and each finding is confirmed by recreating it; a confidential source is graded as one. All three match the canon. The declared lens is shown in a published case as a disclosure that nothing rests on, as the canon has it.
- **Confidential projects and sources stand.** The record is global by default; confidentiality until publication is a project's or a source-holder's choice.
- **The beta's scope is settled:** every dimension, understanding, the assistant, action, case import and distribution. A new wave I holds case import.
- **Design Requirement 12's new wording is approved** (`PRINCIPLES.md` section 5).
- **The open list is empty.** What remains is design work that arises as the contracts are written.
- **"Dimension" replaces "substrate construct"** throughout these documents and figures, at Bob's word. The kernel package is `kernel/dimension`. Earlier revision notes above have been reworded to match. "Construct" now means only the canon's 17 major parts of the system.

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
| Tables in the one SQLite database | 619, owned by 87 modules (measured; 5 more in `stewards`' own database) |
| Modules that issue SQL against a table another module owns | 76 of the 103 that issue any table SQL (measured) |
| Module-and-foreign-table pairs | 351 read, 1 write (measured) |
| Tables read from outside their owner | 59, owned by 27 modules; the other 560 are touched only by their owner |
| Most-read foreign tables | `bundles` (record-core) by 66 modules; `register` (provenance) by 35; `content` by 21; `captured_locators` (provenance) by 19; `files` (record-core) by 18 |
| Modules below the interface that import the interface's word list | 137 of 141 |
| Modules imported by the test world (`store-assembly`) | 117 |
| Median exports from a module's `index.mjs` | 23 (widest: `case-grammar`, 210) |
| Median code a module transitively imports | about 116K lines, leaving the word list out |

The cross-table figures were first an estimate from keyword matching. They are now measured by parsing every source file, extracting SQL, and reading table names only in table positions (`measurements/cross-table-sql/RESULT.md`). A check of 25 reported pairs against the code found 25 real. The measurement undercounts in one known way: 41 statements take their table name from a run-time registry, chiefly `record-core`'s purge engine and `corpus-export`'s pager, which reach every table declared to them.

What the measurement adds to the estimate:

- **It is almost all reading.** One foreign write exists, a one-time migration in `ai-runs`. The one write path is intact in the old code.
- **It is concentrated.** Five tables owned by `record-core`, `provenance` and `content` account for most of it. These are the kernel's own records, and they are the first candidates for either read functions or declared exposures.
- **Some modules are already clean.** `duties` reads no foreign table, and `explore` issues no SQL at all: it works entirely through the owners registered with it.
- **The declared dependencies are incomplete.** 30 of the 243 module-to-owner edges are not in the accessing module's `uses` list.
- **`record-core` already has the registration pattern.** Modules declare their tables to its purge engine (88 call sites) so it can remove rows without importing them.

The four couplings:

1. **The shared database.** Every module is handed the same SQLite handle. "Each module owns its tables" is a convention, and 76 modules break it, almost always by reading. A module cannot be understood, tested or changed without knowing the tables of the modules it reads. The storage engine is also unabstracted: about 1,675 direct `sql.exec` calls in 168 source files.
2. **The word list at the bottom.** Refusals are localised where they are raised, so pure libraries such as the PDF reader import the interface's 34K-line word table. This one edge puts the interface underneath everything.
3. **Central registries at the top.** The op table, the capability table, the act pre-flight, the feed producers, the answer envelope and the test world each import most of the product in order to enumerate it. Adding one capability means editing six central modules.
4. **Tests that reach the whole product.** The source order is clean, so the circularity Bob describes is in the tests: early modules prove themselves by starting the built plane or a child process, which no import shows, and the composition modules at the end of the order hold tens of thousands of lines of tests for modules before them.

All four have the same cure: the dependency points the other way. A package declares what it offers and registers it; nothing central imports it.

**Figure 1. The four couplings today, and how each is turned round.** The numbers match the list above.

![Two panels. Today: module tests boot the whole product, central registries import most of it, 76 modules query tables they do not own, and 137 of 141 import the interface word list. Target: a package is tested alone, reaches only its own tables through the store contract, registers with the kernel, and has words bound to its codes at the edge.](figures/fig-1-couplings.svg)

## 2. The target shape

**The objective** (Bob, 17 December): a cleaner, pared-down, more modular architecture, built around tiers with narrow interfaces and with proper isolation of, and shared access to, tables. Every proposal below is to be judged against that, and against the full set of architectural and operational tradeoffs, not against a rule applied for its own sake.

The first version of this section was my own reading, formed before hearing Bob's. This version reconciles it with Bob's first architecture notes of 16 December. More notes are to come.

### The chain the product is built on

Bob's statement of what rests on what:

> Actions are based on cases. Cases are based on investigations. Investigations are based on understanding. Understanding comes from meaning. Meaning comes from content. Content comes from documents.

The dimensions (time, money, law and the rest) are the primary source substrate of meaning, and understanding comes from traversing them.

**Figure 2. Bob's chain, and the dimensions meaning is held in.** The small print under each step names the packages that carry it.

![A chain of seven steps: documents, content, meaning, understanding, investigations, cases, actions. Meaning is held in ten dimensions: time, money, laws and regulations, standards, policies, judgments, organisations, ties, entities and analysis. Understanding, which is data, reasoning and experience brought together, comes from traversing them.](figures/fig-2-chain.svg)

| Step in the chain | Packages in this map | Waves |
|---|---|---|
| Documents | `intake/capture` (transfer, file safety, provenance receipts) | 2 |
| Content | `intake/acquisition` (the reading ladder), `slice/content` | 3 |
| Meaning | the dimensions | 4, S1, S2 |
| Understanding | the dimensions, `substrate/traverse`, `slice/find`, `slice/understanding` | 4, S1, S2, U |
| Investigations | `slice/inquiry` | 5 |
| Cases | `slice/publication`, `slice/bias`, `slice/public-read` | 6 |
| Actions | `slice/action` | action |

**What "understanding" means** (Bob, 17 December). Judgment is what comes of bringing perspective, evidence, reasoning, prior knowledge and experience together to reach a sound decision. Experienced people such as journalists, activists and lawyers provide it. Civicsmith does not make the judgment, and neither does an AI: by Bob's ruling the machine may do the looking and the member does the concluding (`PRINCIPLES.md` section 3). Civicsmith, with an optional AI in a supporting role, assembles what a judgment is made from and creates the occasion for a member to make it. "Understanding" is Bob's word for that assembled substrate: data, reasoning, and experience in the form of hunches, leads, contradictions and the like.

**Four parties, not two** (Bob, 17 December). The relationship is not only between the AI and the person. Evidence and reasoning are the third and fourth parties. People tend to insert and over-weight their own bias and narrative. Civicsmith lets a hunch or a bias into an investigation, because an unproven one sometimes turns out to be true, but it grades something as true only when the evidence supports it through solid reasoning. So the member is fenced too: a member concludes and stands behind a conclusion, and the record, not the member, computes what grade it carries. `PRINCIPLES.md` section 3.0 sets this out.

So understanding is not one more tier of data above meaning. It is three things brought together for a person who is about to judge:

| Part | What it is | Where it lives in this map |
|---|---|---|
| Data | what the record holds about the world, cited and graded | the dimensions, content |
| Reasoning | what follows from the data without anyone deciding: paths between things, the weakest link, what was in force, what changed, where the record disagrees with itself | `substrate/traverse`, `slice/find`, strength in `slice/inquiry`, `contradiction`, `reevaluation` |
| Experience | what people bring and the record keeps so it is not lost: hunches, leads, looks that found nothing, the declared lens | `hypotheses`, the leads and absences in `observation-log`, `slice/bias`, `intent`'s discovery loop |

The earlier map mapped understanding to traversal and find and left the old tree's layer of that name deferred. That was too narrow. `hypotheses`, `contradiction`, `reevaluation` and `intent` now form wave U, a `slice/understanding`, due before the beta. Their modes are provisional: I have read their stated purposes, not their code.

Two consequences for the architecture:

- **A judgment is never routed.** The looking that prepares a judgment (finding, pursuing, extracting, checking) can be done by a member or by the assistant, through `kernel/work` (figure 9). The judgment itself is a member's authored act, always.
- **The system proposes and never concludes.** Everything in the reasoning row is derived and labelled as derived; nothing in it is a finding until someone judges it. This is the canon's rule that the machine may find, pursue, extract and check, and never concludes.

One point to confirm: the old `inquiry` module stands for Bob's "investigations".

### The tiers

**Figure 3. The five tiers and their packages.** A package may import from any tier below its own, never from one above. The colours here mark the same tiers in every later figure.

![Five stacked tiers, imports pointing down only: edges, slices, substrate, kernel, foundations, each with its packages.](figures/fig-3-tiers.svg)

**Foundations.** Pure packages that take bytes or values and return results. No storage, no clock, no words. Formats, recognisers, civil time, calculation, signatures, jurisdiction profiles, and the fleet workers. These are not Bob's dimensions: a dimension has tables, sources and record types of its own; a foundation has none.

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
| `kernel/dimension` | what a dimension declares: its record and relationship kinds, how its records cite and grade, what it publishes for traversal and for find | `connection-grammar` |
| `kernel/work` | how a package asks for looking to be done (find, pursue, extract, check) by a member or by the assistant; an assistant's result is a proposal a member's act decides; authored acts are never routed | new; the old tree has no router (`steps` records who did a step but does not choose) |
| `kernel/scheduler` | one alarm, consumers register | `scheduler` |
| `kernel/instance` | which group, which profiles | `instance-setup` |

**Substrate.** One package per dimension. Each owns its tables and its document kinds, derives its records from content with a citation and a grade, and publishes typed reads as functions. Its tables are private unless it declares one exposed. `substrate/traverse` is the one read across all of them.

| Bob's dimension | Package | Old modules | Wave |
|---|---|---|---|
| (the axis every dimension hangs on) | `substrate/entities` | `entities` | 4 |
| Ties | `substrate/ties` | `connections`, `id-spaces`; people's ties are held in `lines` today | 4, S2 |
| Time | `substrate/time` | `events`, `progressions`, `local-facts`; engine in `civil-time` | S1 |
| Money | `substrate/money` | `money`, `money-checks`, `budget-doctypes` | S1 |
| Organisational structures, roles, responsibilities, participants | `substrate/organisations` | `lines`, `people`, `roster-reader` | S2 |
| (the shape all four share) | `substrate/norms` | about four fifths of `standards` | S2 |
| Laws and regulations | `substrate/law` | `standards` (its statute, regulation and ordinance kinds), `law-relations`, `duties`; profiles in `jurisdictions` | S2 |
| Standards | `substrate/standards` | `standards` (its `standard` kind: editions, adoption by a body, access), and the `incorporates` relation in `law-relations` | S2 |
| Policies | `substrate/policies` | `standards` (its "adopted policy" and "public commitment" kinds) | S2 |
| Court, regulator and agency judgments | `substrate/judgments` | `standards` (its "court decision or order" kind), `court-citations`, `court-doctypes`, and the treatment links in `law-relations` | S2 |
| (analysis, named by the canon's capability ladders) | `substrate/analysis` | `calculations`, `workbooks`, `calc-grammar`, `sheet-worker` | S2 |

**Laws, standards, policies and judgments.** Bob's definitions (17 December):

- A **standard** is a code conduct is measured against: a building code, a fire code and the like.
- A **policy** is a stated principle an administration must follow. Policies are the promises, understandings, messages and other covenants that define an administration's relationships to others, beyond the regulations and judgments it is legally bound to.

The old tree has one module for all of this, `standards`, and uses "standard" for anything a government act is measured against: statute, regulation, ordinance, court decision, adopted policy, public commitment. That is a wider sense than Bob's, and it hides the distinction that matters most to a case. My reading of what separates the four is where the binding force comes from:

| Dimension | Binds because | A departure from it is |
|---|---|---|
| Laws and regulations | a legislature or rule-making body enacted it | unlawful |
| Judgments | a court, regulator or agency ordered or decided it | a breach of an order, or contrary to precedent |
| Standards | a law adopts or incorporates the code, or a contract or the administration itself commits to it | a failure to meet the code, unlawful only where a law adopted it |
| Policies | the administration gave its word | a broken promise, not an unlawful act |

**What the old code and canon hold** (read 17 December; evidence in section 7's sources):

- **The canon already rules this.** The Capability Ladders hold policies and standards as dimensions apart from law and courts (its section 6C), kept in one `standards` module for convenience. Bob's four dimensions match the canon; the code never split them.
- **Technical standards are built.** There is a seventh kind, `standard`, with designation and edition, adoption by a body (by reference, voluntary, by accreditation) and an `incorporates` relation from a law to a code. The canon's examples include building and fire codes.
- **Binding is computed, never stored.** `bindsAt` answers, for a body on a date, `binds`, `benchmark` or `undetermined`, by following adoptions, incorporations and impositions. `conformance` already refuses to call a departure from a non-binding standard a violation; it reads "below the benchmark".
- **A policy binds the body that issued it.** So my table's last row needs care: a body departing from its own policy can be found noncompliant with that policy, which is still not the same as acting unlawfully.
- **Regulator and agency judgments are not held.** Only court decisions are, with their links and treatments in `law-relations`. Regulators appear as forums of proceedings, never as the source of a judgment. This is new work.
- **Most of the module is one shared shape.** By an estimate from function ranges, 80 to 85% of `standards` is common to every kind: identity, citation, issuer, period, what was in force on a date, per-provision force, proposals and adoption, `bindsAt`. Its 27 consumers almost always ask "read, in force, binds" without regard to kind.

**The packaging** (agreed by Bob, 17 December: a shared core with thin layers over it). I had first described the core as a small pure library. The evidence is that the shared part is about four fifths of today's module and owns tables, so it is a package, and paring it down is part of the redesign:

- One package, `substrate/norms`, owns the shared shape and its storage, and answers the kind-blind questions the 27 consumers ask.
- Four thin packages, `law`, `standards`, `policies` and `judgments`, each register their kinds with it and own what is particular to them: amendment and codification for law; editions, adoption and access for standards; mandatory and discretionary force, sight and release for policies; links, treatments and standing for judgments, plus the new regulator and agency work.
- To a member and in a case these are four dimensions. To the code that measures conduct they are one interface.

The cross-dimension links (`incorporates`, a court's `requires`, a policy that `implements` a law) and `bindsAt`, which walks all of them, are the reason the core must be shared.

**The seed of this tier.** The old tree already holds it. `connection-grammar` is a registry where each owner of a relationship kind registers, and `explore` is "the one read across every owner of a relationship", each hop cited and graded, the weakest hop governing. That is Bob's traversal, built once. The dimension contract widens that registration from relationship kinds to everything a dimension declares.

**Figure 4. The dimension contract: four things every dimension does.**

![One dimension cites content, registers its kinds with kernel/dimension, writes through kernel/record, and publishes typed reads to traverse and find, which inquiry uses.](figures/fig-4-dimension-contract.svg)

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

Bob's direction on these (17 December): decide each on the full complement of architectural and operational tradeoffs, not dogma; a table is exposed where that is justified.

The measurement gives the first cases to decide. `bundles`, `register`, `content`, `captured_locators` and `files` are each read directly by 18 to 66 modules. For each, the choice is a read function or a declared exposure, on the four grounds above. `corpus-export` reads eleven foreign tables through a generic pager; a bulk read for export is a case I would expect to pass.

Two things follow whichever way a case is decided:

- **Tests obey the same line.** A package's tests set up another package's state through its contract, never by writing its rows.
- **Exposed tables bind the storage engine.** A table another package queries must stay in an engine both can reach. That is a cost to weigh when storage at scale is designed, and a reason to keep the list of exposures short.

### The assistant package

Bob's description (17 December) gives the assistant package four jobs:

| Job | What it offers | In the old code (read 17 December) |
|---|---|---|
| A provider-neutral interface | The rest of the system asks for a model turn or a run and never names a provider | Partly built. Every model turn goes through one seam, `modelCall` and `converse` in `agent-model`, with three callers. The seam is Anthropic-shaped: the request is a Messages API body, and no provider field exists in any table |
| A provider catalogue | Ops the interface uses to let administrators and members choose from known providers and add to the list | Designed, not built. `build/plan/lane-ai-design/` records Bob's ruling for several AIs chosen by team, project and member, and requirements for "one adapter and one catalogue entry". Marked provisionally agreed; boundary design not started |
| Account transition | The move from a member's own AI account to one a project or the group provides, and which account pays for an act | Built, for Anthropic. `ai-accounts` picks the first account that is held and on, in the order project, member's own, group. There is no migrate act: the order does the moving |
| Routing | Functions other packages use so that an operation is presented to a member or handed to an AI, without the asking package knowing which | Absent. The old model is the reverse: lower modules know. 92 source files import the test for a machine identity, and machine work arrives through separate proposal ops |

Three things from the reading that shape the new package:

- **A second provider touches a known list of places:** an adapter behind the one seam, a provider field on four account tables, a neutral request and usage shape, a model and price table per provider, and the member-facing wording (194 lines of the word table name Claude or Anthropic). `ai-use`, `ai-runs`, the harness and the account-choice rule look reusable as they stand.
- **There is a built precedent for the catalogue.** File safety already has a provider catalogue for outside tools, with an administrator's screen to choose and add one. The AI catalogue can take the same shape.
- **The nearest thing to routing is `steps`,** which records a step as done by a member or by the system through one op. It records who did the work; it does not choose. The canon states the principle "with and without the assistant" as paired ops, not as a router. So routing is new design. It does not remove the distinction those 92 files test for: that distinction is ruled and must stay visible in the record. It moves the enforcement into the kernel, so packages declare which ops look or propose and which are authored, and do not test identity themselves.

Anthropic is one provider of the multi-AI design (Bob, 17 December). The AI design lane's charter, which says it is excluded, is out of date on that point.

**Where the routing contract lives** (agreed by Bob, 17 December: in the kernel). The contract sits one tier lower than the assistant. If a substrate or kernel package called a function in the assistant package, it would import upward, and it would stop working in a group that has no assistant. So the contract is a kernel package, `kernel/work`.

**What may be routed, corrected against the canon.** An earlier draft had a member's answer and an AI's answer return "the same way either time". That contradicted the ruled boundary: a machine's output is a proposal and a member's is an authored act, and they are different kinds of thing (`PRINCIPLES.md` sections 3 and 4). The contract is therefore:

- A package declares a kind of **looking**: what is asked and the shape of what comes back. Only looking is routable: finding, pursuing, extracting, checking.
- Routes register. The interface registers the member route and is always present. The assistant package registers its route when a group enables it.
- The assistant's route is open only when a member's act has started the run, an account can pay, and the material is not kept from AI. A limit reached refuses; it never passes the work on.
- What the assistant returns is a **proposal**: labelled as the assistant's, graded only as the record can earn, held apart from the record.
- **A member's act decides.** The member takes the proposal as proposed, edits it, or writes their own, and the record keeps which.
- Never routed, on any route: a conclusion, an authored reason, a determination, an attestation, a signature, publication, and the capture itself.

So the asking package receives a member's authored act either way, which is what Bob asked for: it need not know who did the looking. It can always tell a proposal from an act, which is what the canon requires.

**Figure 9. Looking may be done by a member or by the assistant; deciding is always a member's act.**

![A package asks kernel/work for looking to be done: find, pursue, extract or check. One route is a member looking through the interface. The other is the assistant looking, in a run a member started, only if AI is enabled, an account can pay and the material is not kept from AI; its result is a proposal, labelled as the assistant's and held apart from the record. Both routes lead to a member's act, which decides: the member takes the proposal as proposed, edits it, or writes their own. The record takes only the member's authored act. A conclusion, a reason, a determination, an attestation, a signature and publication are never routed to the assistant.](figures/fig-9-work-routing.svg)

Figures 5 and 9 are the two halves of Bob's duality. Figure 5 is inbound: who may call which ops. Figure 9 is outbound: the system needing something looked into.

### Two clients, one set of ops

Bob's requirement: every capability is fully reachable through the interface without AI, and an enabled assistant, from any provider, is a click away throughout. The assistant is optional and central at once.

This is a constraint on `kernel/ops` from the first contract, not a feature added later. There is one set of ops and no private path: the canon has the assistant work "through the owners' services, cited and graded like a member, never by a separate path". But the assistant is not a second member. It is a named non-member with a credential class of its own, which "has no member behind it and therefore holds no capabilities" and sees no more than its principal member. An op declares which classes of caller may call it, and the assistant's class reaches only ops that look or propose. A group that never enables AI loses no capability, and a group that does gets no second architecture.

**Figure 5. One set of ops; the assistant is a narrower class of caller.**

![A member uses the interface and may ask the assistant. The interface, the assistant, a stranger and the scheduler each reach kernel/ops as a class of caller, the assistant's class being limited to looking and proposing; admission then dispatch lead to the same ops declared by slices and dimensions.](figures/fig-5-two-clients.svg)

The canon's rules become admission rules on the assistant's caller class, stated once in the kernel and enforced by refusal, because "a skill is instructions; a fence is code": it holds no op that accepts; it never attests or ratifies, and an attested act is delivered only by a person's own signed-in session; it requests a capture and never performs one; it never travels on a member's token. `PRINCIPLES.md` section 3 has the full set.

### The capture boundary

Bob's threat model: Civicsmith's work threatens finances, ambitions and standing, so attempts to discredit or sabotage the record, the members and the product are to be expected from the first beta member. File safety is therefore part of how a document enters, not a neighbouring feature.

Capture and acquisition are two halves of one intake package, named in Bob's sense. Capture is the evidentiary transfer of a document into the store. Acquisition is parsing what a captured document contains. The old code uses the names differently: its `capture` and `acquisition` are both the transfer side, and its parsing is `reading-pipeline` and `extraction`.

**What the old code does** (read 17 December):

- **It captures first and scans afterwards.** Bytes are hashed, stored and receipted at once. File safety listens for the receipt and queues a scan, which the scheduler runs later. A document is in the record before it is scanned.
- **A verdict gates only the opening of the original.** A threat found puts a hold on opening or downloading the bytes; a safe view (an image-only copy) stays available. Reading, search, promotion and publication are not gated. The requirement says a threat found "does not yet" take a file out of reading or search, so this was a known gap.
- **Evidence is never altered.** No scan deletes or changes captured bytes. The Intake Doctrine's stance is "discovery-then-action, not pre-screening": admission requires provenance, never relevance, and the only removal is a named member's expunging of material that may not lawfully be held.
- **Uploads are trusted less than fetches.** Only a file this instance fetched itself can be graded low. An upload, or a public submission a member pulls in, always opens in safe view first.
- **The scanner is ClamAV** in an isolated container with no internet access, plus the system's own structure check for macros, embedded files, external targets and encryption. Outside services are opt-in, and those that share samples are refused.

**The shape proposed.** An earlier draft of this section put the scan before the receipt and refused anything that failed. That is wrong for this product on two counts: a malicious file sent to a group is itself evidence and would never be kept, and a scanner outage would stop all intake. The old order is right about evidence and wrong about use. So:

- Capture keeps the old order: hash, store, receipt, at once and unconditionally.
- A gate is added after capture. Nothing is read, searched, cited or published until it has a scan verdict.
- A threat found, or no verdict, leaves the bytes held as evidence and out of use. The original opens only in safe view, as now.

This closes the gap the old requirements name without discarding evidence. Bob agreed this shape on 17 December: true file safety, without discarding evidence unless necessary. Its cost is latency between capture and first use. When there is no verdict, including when the scanner is down, the document stays held and the member is told why.

**File safety tools are chosen by the group.** As with AI providers, a group selects which file safety tools to use, according to the licences it already holds and what it can afford to add (Bob, 17 December). The old code has this already: a catalogue of outside scanners, rebuilders, sandboxes and reputation services, each opt-in with a stated data-handling declaration, an administrator's screen to choose and add one, and a refusal of any service that shares samples. ClamAV is the default that needs no licence.

That makes two provider catalogues with the same shape: AI providers and file safety tools. I would define the catalogue once, as a small kernel contract (an entry, its declaration of what data leaves the group, who may enable it, and the credentials it needs), and let the assistant and intake each register their kind of provider. Bob's answer (17 December): if appropriate. So it is decided when both catalogues are designed, on whether one contract really fits both without bending either.

**Figure 6. The intake package: kept as evidence at once, used only after a verdict.**

![A source feeds capture, which hashes and stores the bytes and writes a receipt to the provenance register at once. The receipt queues a file safety scan. Only a clear verdict releases the document across a gate to acquisition, where it is read into graded readings and comes into use as content, in search and in cases. A threat found, or no verdict, leaves the bytes held as evidence and out of use. No scan ever deletes anything.](figures/fig-6-intake.svg)

Two smaller findings. `file-safety` imports `capture` to serve original bytes, which inverts the layering and goes away when both are one package. And `doc-clean`, the metadata stripper, is not part of intake: its only caller makes a cleaned copy when a member's file travels out in a case.

### Storage and scale

**The split is now designed on paper in `SPLIT-DESIGN.md`.** Its finding: the bulk of the record (captures, text, the meaning layer) is group-wide, so the October cut "per project" would move the small data and leave the large. It proposes five scopes by kind of data (head, corpus, meaning, project, published), with no transaction spanning two.

**The record is global; a project is a focus** (Bob, 17 December). The intention is to keep the record, from documents through to understanding, as global as possible. People draw on all of their past experience to act in the moment, and a group's record should serve it the same way. What is strictly per project should be small. Bob named the tension this creates: a global context has great value, and the task in front of a member needs focus. Finding the balance is part of project-based research and case development.

For the architecture that means two different things are not to be confused:

- **Where data lives:** globally, in the corpus and meaning scopes. A project owns its stances, working material, drafts, plans and determinations, and little else.
- **What a member is looking at:** a project is a focus on the global record. It holds the selection of what bears on its objective, by reference and never by copy, and search, traversal and the assistant work inside that selection first, with the rest of the record one deliberate step away. Stepping outside the focus is always possible and always visible, so that the wider context informs the work without flooding it.

How wide the default focus is, and how the step outside it is offered, is a design question for the interface and for find. It should be tried on real investigations, not settled on paper. Bob agreed the idea on 17 December.

**Confidentiality is a separate matter from focus.** Civicsmith supports confidential sources and confidential projects, so that work can be kept confidential until publication. Focus decides what a member sees first; confidentiality decides what a member may see at all. The record is global by default, and a project or a source's holder may choose otherwise. Existing decisions on confidential sources and secrets stand.

**Status of what follows** (Bob, 17 December): the October design reflects the storage element as it stood then. The re-architecture changes the workflow's structure, and storage, like every other element, is to be re-derived as that work proceeds. Whether SQLite can carry levels 2 and 3, and what role Iceberg or Parquet might have, is assessed in `STORAGE-ASSESSMENT.md`. Bob accepted its starting position on 17 December: the record stays in SQLite and scales by splitting; Iceberg or Parquet are for bulk data only.

The design work Bob referred to exists. It is not in `docs/architecture/`; it is in `build/rulings.md`, `build/plan/next.md` and a study at `build/plan/lane-performance/service-levels.html`.

**Bob's rulings of 22 and 23 October 2026:**

- One Durable Object per team now, with a measured storage gauge and stated warnings.
- For the beta, after a capacity study: the record split across objects, with bulk tables in R2.
- Three service levels:

| Level | For | Shape |
|---|---|---|
| 1 Team | a team on Workers Paid | one object |
| 2 Organization | a larger body | the record split per project, bulk text in file storage; about 10 GB of database per project, hundreds of GB in total |
| 3 Coalition or institution | Enterprise | Level 2, with very busy tables split further and reads cached |

- Every document is held whole and searchable, but not all content is interpreted.
- The realistic size of a record depends on four things Bob named: the team's Cloudflare plan and budget, its willingness to pare the record, the search latency it tolerates when searches run in the background, and the platform's real limits.
- Moving from Level 1 to Level 2 must be an upgrade step a copy runs on its own data.

**Numbers already measured:** 10 GB per object; a test team's record is 416 MB for 496 documents; the database runs at about 19% of captured bytes, so one object fills at roughly 8,000 to 12,000 documents; about 30 calls per second per object, or 15 to 25 members working at once. A development note adds that nothing is ever evicted, because evicting a capture would break the citations that rest on it.

**Not found anywhere:** Iceberg, Parquet, R2 SQL, R2 Data Catalog or any second engine beyond "bulk tables in R2". If Iceberg was discussed, it was not written down in this repository.

**What this asks of the kernel.** Level 2 is the load-bearing case, and it bears directly on `kernel/store`:

- The store contract cannot assume one database. A package's handle is scoped, and the package must not be able to tell whether two scopes share an object.
- Private tables make the split possible: a package whose tables no one else reads can be partitioned without anyone noticing. Each exposed table is a table that must be split in step with its readers, which is the concrete cost of an exposure.
- Anything that spans projects (find across the whole record, the members' feed, authority) needs a home that is not a project's object, or a read model that gathers from several.
- "Not all content is interpreted" belongs in the intake contract as a stated choice, not as an optimisation.

### Rules I would hold from the first commit

- A package's contract is one short file. Other packages and their sessions read the contract, never the source.
- A contract holds ops, functions, events and registrations. It holds a table only where the exposure is justified, and then the exposed columns are declared in it.
- No package issues SQL against a table it does not own unless the owner's contract declares that table exposed. A check enforces it.
- Packages return codes; words are bound at the edge.
- Central lists are assembled from registrations, never hand-written.
- Every package is fully tested by its own tests, which run alone without booting the plane. Whole-product walks live in one end-to-end package at the top, and prove only that the parts are wired.
- Storage is reached through the store package's contract, never by a raw engine call. No package may assume the whole record is in one database.
- Every capability is an op. The interface and the assistant are two clients of the same ops.
- A package that needs looking done asks `kernel/work`. It never imports the assistant. Only looking is routed; the assistant's result is a proposal, and a member's act decides.
- The machine may do the looking; the member does the concluding. No machine credential reaches an op that accepts, attests, ratifies or captures.
- Only conclusions and findings supported by evidence through sound reasoning go into a work product. Narrative enters only as declared bias, and bias is kept out of what a published case and its action options rest on. This is a gate, and it is meant to be one.
- Grades and strength are computed from evidence, by reasoning the record can show. No caller of any class, member or machine, has an op that sets one. A hunch or a bias is held, labelled, and never counted as support.
- Every capture is kept as evidence at once and never altered. Nothing captured is read, searched, cited or published before it has a scan verdict.
- A dimension is added by writing a package that meets the dimension contract. No kernel or traversal change.
- A size budget per package, with the split made when it is reached.
- A measurement is made only when its result is a unique and valued input to a material decision, its time and cost are justified, and it is scaled to answer that question and no more (Bob, 17 December). Each proposed measurement names the decision it informs.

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

Waves 0 to 7 with S1 are a proposed first spine. A group can install nothing yet, but a member can sign in, capture a document safely, read it, find it, hold what it says about time and money, traverse that, ask a question that rests on it, publish a signed case, with its declared bias, that a stranger can verify, and leave with a verifiable copy of the record.

**What the beta holds** (Bob, 17 December): every dimension, because the full set is central to reaching viable conclusions in an inquiry; understanding; the assistant; action; case import, so that another group's published case can be an evidentiary basis for further work; and distribution. So S2, U, I, the assistant, action and distribution are not later work; they are the second half of the road to the beta.

That puts about 377K of the old tree's 435K source lines in play before the beta, and leaves about 43K for after it (monitoring, following, network notices, the docket and similar). The assistant, action and distribution modules keep the mode DEFER in section 4 only because none has been examined yet; each gets a real mode when its turn comes.

The sequencing choice among the dimensions, agreed by Bob on 17 December as the left column below: time and money before inquiry, the rest between inquiry and the beta. The tradeoffs were:

| | Two dimensions before inquiry, the rest after (proposed) | Every dimension before inquiry |
|---|---|---|
| The dimension contract | Proven on two unlike dimensions, then frozen; the rest are written once against a stable contract | Each dimension written while the contract is still moving; a change is paid for once per dimension |
| Inquiry's assumptions | Risk that inquiry, strength or the screens assume something only time and money happen to share | Inquiry sees the full variety from the start |
| First end-to-end walk | Early: every tier is exercised before most of the code is written | Late: about 36K more lines of old source to bring over before anything runs end to end |
| Parallel work | After S1 the remaining dimensions are independent packages and can be built side by side | Little to parallelise until the contract settles |
| Beta date | Same: everything is in before the beta either way | Same |

I recommend the left column, with one safeguard against its risk: before S1 is declared done, each remaining dimension's contract is written out on paper and checked against the dimension contract, so that anything time and money do not exercise (adoption and binding in norms, identity claims in organisations) is found before inquiry is built. Time is mostly derivation over an engine and money is table-heavy with its own document kinds, which is why those two.

**Figure 7. Build order to the beta.** Line counts are the old source each wave draws on.

![The first spine runs through waves 0, 1, 2, 3, 4, S1, 5 and 6, with wave 7, the interface, growing beside waves 1 to 6. Before the beta come S2, the remaining dimensions; U, understanding; the assistant; action; case import; and distribution. S2 and U can be built in parallel once S1 has fixed the dimension contract.](figures/fig-7-build-order.svg)

**Figure 8. Old source lines by mode.** The exact figures are in the table below.

![Bar chart of old source lines by mode: LIFT 60,625 in 32 modules; RESHAPE 149,777 in 54; REDESIGN 66,367 in 18; REBUILD 32,608 in 9; DEFER 110,523 in 59; DROP 15,603 in 6.](figures/fig-8-modes.svg)

### Totals by mode

| Mode | Modules | Source lines | Test lines |
|---|---:|---:|---:|
| LIFT | 32 | 60,625 | 63,349 |
| RESHAPE | 54 | 149,777 | 232,106 |
| REDESIGN | 18 | 66,367 | 90,529 |
| REBUILD | 9 | 32,608 | 64,133 |
| DEFER | 59 | 110,523 | 163,943 |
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
| 6 | Publication slice, with declared bias | 12 | 32,775 | 59,445 |
| 7 | Interface shell, feed, journeys (grows with each slice) | 7 | 20,334 | 36,507 |
| S2 | Substrate, remaining constructs: organisations, norms, law, standards, policies, judgments, analysis | 13 | 25,788 | 23,515 |
| U | Understanding: hypotheses, contradictions, re-evaluation, intent | 4 | 10,711 | 14,985 |
| I | Case import: confirm and accept another group's published case | 2 | 2,964 | 5,213 |
| dist | Distribution | 4 | 10,452 | 17,349 |
| assistant | Assistant and AI runs | 16 | 30,562 | 49,001 |
| action | Action layer | 14 | 34,470 | 44,164 |
| later | Everything else deferred | 29 | 42,595 | 64,145 |
| - | Dropped | 6 | 15,603 | 25,603 |

Waves 0 to 7 with S1, the first spine, together draw on 262,358 old source lines and 395,688 old test lines. Everything due before the beta (the spine, S2, U, case import, the assistant, action and distribution) draws on 377,305 and 549,915.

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
| `record-core` | 2,505 | 5,393 | 99 | 2 | REDESIGN | 1 | kernel/store | The centre of the hidden coupling: `bundles` is read directly by 66 other modules and `files` by 18. New store hands each package only its own tables; what others need, the owner offers as functions, or as a declared and justified exposed table. Its purge engine already takes table registrations. |
| `membership` | 1,681 | 5,367 | 100 | 4 | REDESIGN | 1 | kernel/authority | 100 importers. See member-roster. |
| `project-roster` | 1,726 | 3,639 | 15 | 5 | REDESIGN | 1 | kernel/authority | Projects as working groups; minimal first, votes and rescue later. |
| `ai-accounts` | 2,215 | 3,847 | 13 | 4 | DEFER | assistant | slice/assistant | Built for Anthropic only: picks the paying account in the order project, member's own, group. Needs a provider field. |
| `credentials` | 2,799 | 5,171 | 17 | 5 | RESHAPE | 1 | kernel/credentials | Sessions, passwords, signer keys now; AI credentials and security tally later. |
| `promotion` | 4,000 | 5,248 | 48 | 6 | REDESIGN | 1 | kernel/record | The one write path and the check gate. Keep the rule, add a registration seam so slices contribute checks without the kernel importing them. |

### Old layer 3: Intake and provenance

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `host-governor` | 464 | 1,351 | 9 | 1 | LIFT | 2 | intake/capture | Small, self-contained pacing. |
| `provenance` | 3,385 | 5,835 | 43 | 7 | RESHAPE | 1 | kernel/provenance | Trust root: register and receipts. `register` is read directly by 35 other modules and `captured_locators` by 19; decide function or declared exposure. |
| `attestation` | 603 | 1,122 | 9 | 6 | RESHAPE | 2 | intake/capture | Timestamps and co-archive. |
| `provenance-routes` | 1,233 | 1,510 | 3 | 6 | DEFER | later | intake/capture | Route redimensionion and assessment. |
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
| `accepted-work` | 263 | 863 | 10 | 6 | RESHAPE | I | slice/import | The importing group's reasoned act of accepting an edition, so an accepted finding may support its own work. Mode provisional. |
| `leg-earning` | 1,407 | 1,462 | 8 | 13 | RESHAPE | 5 | slice/inquiry | Rule engine. |
| `inquiry` | 3,851 | 6,105 | 26 | 17 | REBUILD | 5 | slice/inquiry | The central working object. Rebuild on the new kernel with the old tests as oracle. |
| `hypotheses` | 1,132 | 2,174 | 2 | 9 | RESHAPE | U | slice/understanding | Hunches held as hypotheses. Part of the experience a member judges from; mode provisional. |
| `steps` | 1,715 | 1,514 | 9 | 11 | DEFER | later | slice/inquiry | Records a step as done by a member or the system through one op: the nearest old thing to work routing. |
| `citation` | 2,148 | 3,544 | 4 | 11 | REBUILD | 5 | slice/inquiry |  |
| `basis-version-grammar` | 1,128 | 970 | 1 | 6 | RESHAPE | 5 | slice/inquiry |  |
| `basis-versions` | 2,855 | 4,904 | 21 | 12 | REBUILD | 5 | slice/inquiry |  |
| `strength` | 3,081 | 4,955 | 17 | 16 | RESHAPE | 5 | slice/inquiry | Derived, never stated; mostly arithmetic over published reads. |
| `contradiction` | 3,834 | 4,469 | 11 | 15 | RESHAPE | U | slice/understanding | Where the record disagrees with itself. Part of understanding; mode provisional. |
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
| `agent-model` | 1,023 | 1,604 | 2 | 1 | DEFER | assistant | fleet/agent | The one seam every model turn passes through, with three callers. Anthropic-shaped today; the provider adapter goes behind it. |
| `agent-runner` | 1,160 | 2,609 | 0 | 2 | DEFER | assistant | fleet/agent | Already its own package. |
| `agent-steps` | 1,700 | 3,087 | 1 | 6 | DEFER | assistant | fleet/agent |  |
| `agent-worker` | 2,642 | 13,687 | 0 | 7 | DEFER | assistant | fleet/agent | Already its own package; 13.7K test lines for 2.6K of source. |

### Old layer 7: Understanding

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `intent` | 2,276 | 3,238 | 7 | 13 | RESHAPE | U | slice/understanding | Goals and objectives, and the discovery loop by which unasked-for findings arrive as proposals a member adopts or sets aside. Mode provisional. |
| `investigation` | 1,583 | 1,274 | 5 | 15 | DEFER | later | slice/understanding |  |
| `reevaluation` | 3,469 | 5,104 | 10 | 18 | RESHAPE | U | slice/understanding | Says which findings are affected when something they rest on changes. Fed by the change feed; mode provisional. |

### Old layer 8: Publication

| Module | Src | Tests | Importers | Imports | Mode | Wave | Target | Note |
|---|---:|---:|---:|---:|---|---|---|---|
| `case-grammar` | 3,185 | 4,907 | 14 | 4 | RESHAPE | 6 | slice/publication | 210 exports, the widest surface in the tree. Decide the contract first. |
| `corpus-export` | 1,126 | 1,146 | 3 | 9 | RESHAPE | 6 | slice/publication | In the first spine by Bob's decision (17 Dec): a group that cannot leave can be held. Reads 11 foreign tables through a generic pager, a likely justified exposure. |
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
| `case-checker` | 2,243 | 3,207 | 6 | 12 | RESHAPE | 6 | tool/case-checker | A pure function a stranger can run. Keep it standalone. Its table access is unmeasured: the checker is a 6 MB embedded program string. |
| `case-import` | 2,701 | 4,350 | 6 | 16 | RESHAPE | I | slice/import | In the beta by Bob's decision (17 Dec). Imports another group's case into a read-only project and confirms each finding by recreating it. 21 tables; mode provisional. |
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
| `queue-producers` | 3,707 | 4,616 | 2 | 28 | DROP | - | - | Same; reads 11 foreign tables. |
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
| Bob's product rulings (`build/rulings-product/`, DEC series) | 9 subject files | Fold the ones still in force into the construct specs as plain statements. `PRINCIPLES.md` is a first digest of the founding ones; it does not replace reading them. |
| `docs/development/ux-substrate/` and `words.json` | 133 files | Carry as design input to the interface edge. |
| Old tests | 640K lines | An oracle, not cargo. Run the relevant ones against a lifted module once, then write fewer tests named for behaviour. The 425 files named for a tranche and the 62 that boot the whole plane do not carry. |
| `build/rulings.md`, `build/plan/next.md`, and design lanes under `build/plan/` | part of about 12,000 files | Not all history. They hold live product decisions: the storage and scale rulings and service levels (`lane-performance`), the multi-AI design (`lane-ai-design`), and open items such as what happens when a record fills. Mine them for Bob's rulings on the product; leave the process records. |
| `build/jobs`, `process/`, and the process records in `build/plan` | most of those 12,000 files | Stay in the old repo as history. |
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
7. **The capture gate** (17 December). Capture is unconditional and keeps evidence; nothing is used before a scan verdict.
8. **File safety tools are chosen by the group** from a catalogue, as AI providers are (17 December).
9. **Work routing lives in the kernel** (17 December).
10. **Anthropic is one provider of the multi-AI design** (17 December).
11. **Laws, standards, policies and judgments: a shared core with thin layers** (17 December).
12. **Storage is re-derived with the architecture** (17 December). The October design is an input.
13. **Storage starting position** (17 December): the record stays in SQLite and scales by splitting across objects; Iceberg or Parquet are additions for bulk data only. See `STORAGE-ASSESSMENT.md`.
14. **Background search is acceptable** for questions that span a whole large record, and **a level 2 or 3 deployment may depend on a Cloudflare product** that level 1 does not use (17 December).
15. **Every dimension is in before the beta** (17 December).
16. **"Norm"** is the word for anything conduct is measured against: a law, a standard, a policy or a judgment (17 December).
17. **Understanding** is the combined substrate of data, reasoning and experience on which members, with an optional AI, make judgments (17 December).
18. **Corpus export is in the first spine** (17 December).
19. **An AI's judgment may not stand on its own** (17 December, restating DEC-24). The machine may do the looking; the member does the concluding. `PRINCIPLES.md` holds the full set of rules.
20. **Evidence and reasoning are parties to the relationship** (17 December). A hunch or bias may be part of an investigation; it is graded as true only when the evidence supports it through solid reasoning.
21. **The split is designed before the kernel contracts** (17 December). Done on paper in `SPLIT-DESIGN.md`.
22. **The record is as global as it can be,** from documents through to understanding; what is strictly per project is small; a project is a focus on the global record (17 December).
23. **Evidence and reasoning gate what enters a work product.** Narrative enters only as bias, and bias is factored out of the published case and the action options (17 December).
24. **The assistant and action are in the beta** (17 December).
25. **The write path commits in the owning scope** (17 December, "I tend to favor").
26. **The first exposure cases are decided as the work reaches them,** on the full tradeoffs (17 December).
27. **Time and money come before inquiry;** the other dimensions between inquiry and the beta (17 December).
28. **Measurement discipline** (17 December): justified, surgically scaled, and only where the result is a unique and valued input to a material decision.
29. **A project is a focus on the record, not a container for part of it** (17 December).
30. **A published case stands by itself,** like a scientific paper: all its supporting evidence and reasoning are in it (17 December; the canon's complete edition and case file).
31. **Cases are imported read-only** and can be an evidentiary basis for further work; each finding is confirmed on import (17 December; the canon's "recreating is not endorsing").
32. **Confidential sources and projects are supported until publication,** and existing decisions on them stand. A confidential source's grade in a published case cannot equal a named source's (17 December; DEC-102, DEC-112, DEC-119).
33. **The declared bias is shown in a published case as a disclosure** (17 December; DEC-20, D-84 stand). Nothing in the case rests on it, and every hunch is cleared before publication.
34. **Case import is in the beta** (17 December).
35. **Distribution is in the beta** (17 December).
36. **Design Requirement 12 evolves** to the wording in `PRINCIPLES.md` section 5 (approved 17 December): no tool and no person gates a member's work or who takes part; the one gate is the record's own evidence check.
37. **One extra hop per call at level 2** is accepted: to the head, then to the owning scope (17 December).
38. **A project's default focus is tuned on real investigations** (17 December).
39. **Traversal and search start with the narrowest option,** read functions through each owner's contract, and are measured only if the first two dimensions show a problem (17 December).
40. **"Dimension"** is the word for what Bob's notes first called a construct: time, money, organisations, ties, laws, standards, policies, judgments and the like (17 December). "Construct" keeps the canon's sense, the 17 major parts of the system.
41. **Standards and policies are dimensions of their own** (17 December), beside laws and judgments, in the substrate. This also settles that `standards` leaves the Action layer.

### Leaning, not yet firm

42. **Capture and acquisition.** Bob can see them packaged together. This map now shows one intake package with two halves named in his sense. I read "together" as one package family with one published contract and two parts inside, because the two halves together draw on about 26K old source lines before the readers and screens, which is past any sensible size budget for a single package.

### Settled by reading the old repository (17 December)

43. **The cross-table SQL count.** Measured: 76 modules, 351 read pairs, 1 write pair, 59 tables read from outside. Section 1.
44. **Provider neutrality and the catalogue.** One Anthropic-shaped seam exists; the catalogue is designed in a plan folder and not built. Section 2, the assistant package.
45. **Regulator and agency judgments.** Not held in the old code; only court decisions. New work.
46. **Where the storage and scale design is.** Found, with Bob's October rulings. Section 2, storage and scale.
47. **How file safety is sequenced.** Capture first, scan afterwards, opening gated only. Section 2, the capture boundary.

### Open

Nothing is waiting on a ruling. What remains is design work that arises as the contracts are written: whether any write must stay atomic across scopes, which of the five most-read kernel tables are exposed, whether one provider catalogue fits both AI and file safety, and the modes of the modules not yet examined.

## 7. What was examined, and what was not

**Examined for the fifth revision,** each by a separate read-only investigation whose report I have not independently re-verified line by line:

| Question | What was read | Weakest part |
|---|---|---|
| Cross-table SQL | Every source file parsed; 25 pairs checked by hand, all real | 41 statements with run-time table names are not resolved |
| The assistant | `agent-model`, `ai-accounts`, `admission`, `steps`, `run-productions`, the AI design lane | `queue`, `tasks`, `question-explorer`, `answers`, `skills`, `credentials` not read in depth |
| Norms | `standards`, `law-relations`, `conformance`, `jurisdictions`, Capability Ladders section 6C and 7 | The 80 to 85% share is an estimate from function ranges; `consequences` and `escalation` only searched |
| Storage and scale | A wide search of `docs/`, `build/` and `requirements/` | The study's figures were quoted, not re-derived |
| File safety | `file-safety`, `file-scanner`, `acquisition`, `capture` and their requirements | Requirements marked "not yet met" were not confirmed as implemented; nothing was run |

**Not examined:**

- The interface's quality and whether the deployed product works end to end.
- The `process4` and `neoprocess` repositories.
- The contents of the fixtures and the measurement files.
- Whether old tests pass in full: three modules were run (497 of 498 passed, on Node 22 rather than the pinned 26).
- The code of the substrate modules other than `standards` and `law-relations`: their modes rest on stated purposes only.
- `case-checker`'s embedded program, and the `consequences` and `escalation` modules.
