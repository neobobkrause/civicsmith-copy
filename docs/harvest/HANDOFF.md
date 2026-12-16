# Civicsmith re-architecture: handoff

Written 16 December 2026 by the session that analysed the old repository, for the session that continues the work. Read this whole, then `HARVEST-MAP.md` beside it.

## The situation

Civicsmith is civic-accountability software a community group runs in its own Cloudflare account. Development in `neobobkrause/civicsmith-copy` stalled: about 435K source lines and 640K test lines in 178 modules, which Bob (the owner) judges, from direct experience, to be outside what Claude Code can work on as one codebase.

The plan is a fresh repository built as separately testable packages with narrow interfaces: a kernel of several small packages, thin slices above it, and the old repository kept as a read-only source to harvest from. The old code is treated as an asset: it works, its layering is real, and much of it can move.

Bob is a very experienced software architect. Be direct, give your own view, and push back where you disagree.

## Decisions Bob has made

- **neoprocess and Process4 are abandoned entirely.** Do not follow, cite or recreate them. The old repo's `CLAUDE.md`, `process/`, `build/plan`, `build/jobs` and `build/rulings.md` are history. The old `CLAUDE.md` standing approvals were written for that process and should not be read as current instructions.
- **Development moves to a fresh repository.** It does not exist yet. Create it only when Bob asks.
- **The Superpowers plugin (obra/superpowers) will be the development process**, unless a compelling reason against it appears. It is not installed yet. Bob wants the architecture settled, and a way found to bring existing code in under it, before installing.
- **Work is done in Claude Code cloud sessions.**
- **The new architecture is packages with narrow interfaces**, a kernel that may itself be several packages, and thin slices above.
- **Every module must be fully tested by its own tests.** Modules late in the old order that mainly test earlier ones (`plane`, `control-plane`, `store-assembly`) are to be cleaned up.
- **The spine works without AI.** The assistant comes after the spine. It matters for efficiency, depth of analysis and reach to a wider audience, so the kernel should treat an AI as a class of caller from the start.
- **Declared bias is core** and belongs in the first spine.
- **Members, membership and project roster become one authority package.**

## What the analysis found

Details and every number are in `HARVEST-MAP.md`. The short version:

- The source order is clean: no module imports a later one, and there are no import cycles between modules.
- Four things make it a monolith anyway:
  1. One shared SQLite database; 77 modules issue SQL against tables another module owns (an estimate from pattern matching).
  2. The interface's word list sits at the bottom; 137 of 141 modules below the interface import it.
  3. Central registries at the top (ops, capabilities, act pre-flight, feed producers, the test world) import most of the product.
  4. Tests reach the whole product without importing it: 154 test files start a Worker runtime, 102 spawn a child process.
- The storage engine is not abstracted: about 1,675 direct `sql.exec` calls in 168 files.
- A sample of three modules' tests ran 497 of 498 green on Node 22 (the repo pins 26.10.0). The one failure was not investigated.

## The proposal on the table

`HARVEST-MAP.md` classifies all 178 modules as LIFT, RESHAPE, REDESIGN, REBUILD, DEFER or DROP, assigns each a wave and a target package, and proposes a nine-package kernel. It is a proposal: Bob has reviewed section 6 only.

It was written before hearing Bob's own architecture, at his request, so that the view would be independent. **Bob has not yet laid out his architecture. That is the next step.**

## Open questions

1. **File safety in the capture wave?** It is built in the old tree. Recommended: yes, with the scanner.
2. **Corpus export in the first spine?** About 1,100 lines; it lets a group leave with a verifiable copy of its record. Recommended: yes.
3. **Naming of capture and acquisition.** Bob's meaning: capture is evidentiary transfer of documents into the store; acquisition is parsing what a captured document contains. The old code names both `capture` and `acquisition` for the fetch side, and does parsing in `reading-pipeline` and `extraction`. Proposed: new packages named for Bob's meaning.
4. **Storage at scale.** Bob says design work exists for small, mid-sized and enterprise use, possibly more than one Durable Object, and possibly an Iceberg index in place of SQLite for large organisations (he said "Icepack"; confirm). None of that was found in the old repo's documents. Early view offered to Bob: two kernel contracts, one transactional for the record's write path and one for queries over read models, with the engine behind each free to change. Not agreed.
5. **How to harvest under Superpowers.** Its test-driven-development skill says code written before its test is deleted and names "adapt existing code" as a violation. A short project skill for porting is needed: bring the old tests first, watch them fail, then bring the code. Not yet written.
6. **Whether Superpowers loads fully in cloud sessions.** The documented route is adding the plugin at claude.ai/customize/plugins. A repo cannot add a marketplace for a cloud session. Whether the plugin's own session-start hook runs in the cloud is undocumented; confirm in a trial.

## Suggested sequence

1. Bob lays out his architecture; reconcile it with the harvest map and revise the map.
2. Settle the open questions above, storage first.
3. Bob creates the new repository; put the harvest map and this handoff in it.
4. Distil the canon (`docs/architecture/`, 25 files, 19K lines) into a product brief and one spec per construct, without ruling ids or amendment history.
5. Add Superpowers; write the porting skill; use its brainstorming skill to produce the architecture spec.
6. Build a walking skeleton: the kernel contracts and one thin slice through them.
7. Harvest wave by wave, one package at a time until the contracts stop moving.

## Practical notes

- The old repository is public: `https://github.com/neobobkrause/civicsmith-copy`, analysed at commit `b356b42` on `main`. A shallow clone is about 700 MB.
- Never load the old tree whole. Go in for one question or one module, with a subagent where it helps.
- The module registry is `build/modules.json`; each module's stated purpose is under "Purpose" in `build/requirements/<module>.md`; the layers are in `build/layers.md`; the canon is listed in `requirements/README.md`.
- The cloud environment is named Civicsmith. On 16 December a setup script was added that turns idle compaction off and sets compaction to 97% of a 1M-token window. It is unproven until a fresh session starts; check `~/.claude/settings.json` exists and holds those values.
- From Bob's earlier setup script, three parts were left out as Process4-specific or not yet needed: the auto-mode trust statements, the tool dependency install, and the browser certificate set-up for screenshot walks. A fourth, marking cloned workspaces as trusted so a repo's own `.claude/settings.json` is honoured, was also left out; it may be wanted once the new repo has settings of its own.
