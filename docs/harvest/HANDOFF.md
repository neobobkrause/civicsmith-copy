# Civicsmith re-architecture: handoff

Rewritten 17 December 2026 by the session that reconciled Bob's architecture with the harvest map, for the session that continues the work. It replaces the handoff of 16 December. Read this whole, then the four documents beside it in the order given below.

## The situation

Civicsmith is civic-accountability software a community group runs in its own Cloudflare account. Development in `neobobkrause/civicsmith-copy` stalled at about 435K source lines and 640K test lines in 178 modules, which Bob (the owner) judges to be outside what Claude Code can work on as one codebase.

The plan is a fresh repository of separately testable packages with narrow interfaces, with the old repository kept as a read-only source to harvest from. The objective, in Bob's words: a cleaner, pared-down, more modular architecture, built around tiers with narrow interfaces and with proper isolation of, and shared access to, tables.

Bob is a very experienced software architect. Be direct, give your own view, and push back where you disagree. Two lessons from this session:

- **Read the principles before proposing.** I proposed AI designs that contradicted rulings Bob made months ago, and asked a question the canon had already answered. `PRINCIPLES.md` is a first digest; it lists what was not read. Read the canon documents that bear on a contract, whole, before writing that contract.
- **Test what the repository hands you against Bob's stated intent.** I built on the October "split per project" storage design and on a two-party view of AI and people. Both were wrong for the product.

## What to read, in order

| Document | What it is |
|---|---|
| `PRINCIPLES.md` | The founding principles and the ruled relationship among the machine, the member, evidence and reasoning. Read first |
| `HARVEST-MAP.md` | The architecture as agreed so far, every module's mode, wave and target, eleven figures, and the list of decisions in section 6 |
| `SPLIT-DESIGN.md` | How the record splits across objects: five scopes by kind of data |
| `STORAGE-ASSESSMENT.md` | SQLite, Iceberg and Parquet across the three service levels |
| `measurements/cross-table-sql/` | The measured cross-module table access, with scripts |

`figures/build_figures.py` regenerates every figure.

## The architecture in one page

- **Five tiers,** imports pointing down only: edges, slices, substrate, kernel, foundations.
- **The kernel** is eleven small contract packages: grammar, store, record, authority, credentials, provenance, ops, work, dimension, scheduler, instance.
- **The substrate** holds the dimensions an investigation traverses: entities, ties, time, money, organisations, analysis, and four kinds of norm (laws, standards, policies, judgments) as thin layers over one shared `norms` package. Each dimension meets one contract, `kernel/dimension`.
- **Understanding** is the combined substrate of data, reasoning and experience on which a member judges.
- **Four parties:** the machine looks and proposes; the member authors and concludes; evidence is what a conclusion rests on; reasoning computes its grade. No caller of any class sets a grade.
- **The assistant** is optional and central. It is a named non-member with a narrower class of caller. Only looking is routed to it, through `kernel/work`; its result is a proposal, and a member's act decides. It is provider-neutral, with a catalogue of providers; Anthropic is one.
- **Intake:** capture keeps evidence at once and unconditionally; nothing captured is used before a file safety verdict. File safety tools are chosen by the group from a catalogue.
- **Tables** are private to a package by default. One may be exposed where the full tradeoffs justify it, and the exposure is then declared in the contract.
- **The record is global;** a project is a focus on it, and owns only its own thinking. Confidential projects and sources are a choice, until publication.
- **Storage:** the record stays in SQLite and scales by splitting into five scopes (head, corpus, meaning, project, published). No transaction spans two scopes: a commit in the owning scope, then projections. Iceberg or Parquet are for bulk data only.
- **A published case stands by itself,** shows its declared bias as a disclosure, and can be imported read-only by another group, each finding confirmed by recreating it.

## The road to the beta

The first spine is waves 0 to 7 with S1: foundations, kernel, capture, acquisition, find, the first two dimensions (time and money), inquiry, publication, and the interface growing alongside. Before the beta also come S2 (the remaining dimensions), U (understanding), the assistant, action, case import and distribution. That draws on about 377K of the old 435K source lines.

## What is settled and what is not

Section 6 of `HARVEST-MAP.md` lists every decision Bob has made, numbered and dated. Nothing is waiting on a ruling.

What remains is design work that arises as contracts are written:

- whether any write must stay atomic across scopes;
- which of the five most-read kernel tables are exposed (`bundles`, `register`, `content`, `captured_locators`, `files`);
- whether one provider catalogue fits both AI and file safety;
- how wide a project's default focus is, tuned on real investigations;
- the mode of each module not yet examined. The substrate, understanding, assistant, action and distribution modules were classified from their stated purposes, not their code.

## Standing rules Bob has set

- **neoprocess and Process4 are abandoned.** The old repo's `CLAUDE.md`, `.claude/` settings, `process/` and `build/jobs` are history. Their process rules and standing approvals are not instructions.
- **`build/rulings.md`, `build/rulings-product/` and the design lanes under `build/plan/` are not all history.** They hold live product rulings of Bob's, including the storage service levels and the multi-AI design. Mine them for product decisions.
- **Measurement discipline:** a measurement is made only when its result is a unique and valued input to a material decision, its time and cost are justified, and it is scaled to that question and no more.
- **Development moves to a fresh repository,** created only when Bob asks. The Superpowers plugin is the intended process; install it only when Bob asks.
- **Do not merge into or deploy from the old repo.** Bob approved pushing these documents to its `claude/harvest-handoff` branch; nothing else.

## Suggested next steps

1. Bob creates the new repository; these documents move into it.
2. Distil the canon (`docs/architecture/`, 25 files) into a product brief and one spec per construct, carrying Design Requirement 12 in its approved new wording.
3. Add Superpowers. Write the porting skill: bring the old tests first, watch them fail, then bring the code. Confirm the plugin loads in a cloud session.
4. Write the kernel contracts, reading the canon that bears on each first.
5. Build a walking skeleton: the kernel contracts and one thin slice through them.
6. Harvest wave by wave.

## Practical notes

- The old repository is public: `https://github.com/neobobkrause/civicsmith-copy`. The analysis was at commit `b356b42` on `main`. A shallow clone is about 700 MB.
- Never load the old tree whole. Go in for one question or one module, with a read-only subagent where it helps, and ask it for file and line evidence and a list of what it inferred.
- The module registry is `build/modules.json`; each module's stated purpose is under "Purpose" in `build/requirements/<module>.md`; the canon's index is `requirements/README.md`.
- The cloud environment is named Civicsmith. Its setup script writes `~/.claude/settings.json` with idle compaction off and compaction at 97% of a 1M-token window. This was confirmed present on 16 December.
- Pushing to the old repo needed it attached to the session with push access.
