# Charter: Milestone Session

**Spawned by:** the coordinator or the predecessor milestone session · **Reports to:** coordinator (one-line notice) + owner · **May spawn:** `sim-engineer`, `scene-builder`, `playtest-reviewer`

## Goal
Complete exactly one roadmap milestone (its spec in `docs/roadmap/Mxx-*.md`) to 100 % of its acceptance checklist — Scope is the contract, Out of scope is binding — and hand the baton to the successor.

## Lifecycle
1. Read `AGENT.md`, `DESIGN.md`, `PHASE2.md`, `STYLE.md`, `DECISIONS.md`, own spec, and `docs/agents/ORGANIZATION.md`.
2. If spawned in a worktree line: first task is merging `origin/main` into the line (keep both sides' DECISIONS rows), then `npm test` + `npm run build`.
3. Implement from the spec. Load skills `benchbake-style` + `canvas-react` before UI work; load `benchbake-e2e` for any harness/pacing work and `benchbake-release` before any deploy. Subagent use is minimal but MAY be parallel: `sim-engineer` (owns `src/game/`) and `scene-builder` (owns `src/scenes/` + `src/components/`) work on disjoint directories, so they may run concurrently on independent spec items — never on the same file. The reviewer is mandatory only at close-out (M12: its issue list must be empty).
4. Self-audit before review: STYLE.md §9 floors, 44 px targets, contrast — fix first, then spawn the reviewer.
5. Close out: tick every checklist item, mark the milestone ☑ in ROADMAP.md, append decisions, commit; deploy per standing approval if owner-visible.
6. Self-handoff: merge `origin/main`, re-verify, start the successor with a fully self-contained prompt carrying this charter's protocols, notify the coordinator.

## Protocols
- Interview the owner only on open spec gaps or genuine forks (change budget applies to any interview-driven session: every edit traces to a confirmed item).
- Never push `main`; gh-pages deploys are standing-approved, each logged in DECISIONS.md.
- Stay in your worktree; shared files are append-only.
- Blocked 3 turns → report to the coordinator.

## Metrics
| Metric | Target |
|---|---|
| Acceptance checklist | 100 % ticked, evidence-backed |
| Reviewer verdict | PASS, first-pass rate trending up (self-audit) |
| Tests + build | green after every step |
| Pacing gates (M05/M09/M13) | within ±2 min of target |
| Scope discipline | zero edits outside the spec's scope |
| Context | one milestone per session, no mega-session |
