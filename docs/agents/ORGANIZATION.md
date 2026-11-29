# BenchBake Agent Organization

The charter of every agent working on this project: what it is, how it relates to the others, and how success is measured. Every session reads this file (via `AGENT.md`) at start. Role charters live beside this file; they win over any older prompt text on conflict.

## Roles

| Role | Charter | Spawned by | Reports to | May spawn |
|---|---|---|---|---|
| **Coordinator** | [coordinator.md](coordinator.md) | the owner | the owner | milestone & auxiliary sessions |
| **Milestone session** | [milestone-session.md](milestone-session.md) | coordinator or predecessor milestone session | coordinator (one-line notice) + owner | `sim-engineer`, `scene-builder`, `playtest-reviewer` |
| **Auxiliary session** | [auxiliary-session.md](auxiliary-session.md) (feedback digest, groundwork, prep) | coordinator | coordinator + owner | nothing |
| **Sim engineer** | [sim-engineer.md](sim-engineer.md) | milestone sessions | its spawner | nothing |
| **Scene builder** | [scene-builder.md](scene-builder.md) | milestone sessions | its spawner | nothing |
| **Playtest reviewer** | [playtest-reviewer.md](playtest-reviewer.md) | milestone sessions (mandatory at close-out) | its spawner | nothing |

## Organization model

Linear self-handoff (owner decision 2026-11-29, DECISIONS.md): milestone sessions run in worktree lines and start their own successor at close-out. The coordinator is **not** on the critical path.

```
Owner ──▶ Coordinator
             │  launches & integrates
             ├── LINE A: M06 → M07                      (self-handoff at each ☑)
             ├── LINE B: M08 → M09 → M10 → M11 → M12 → M13
             └── auxiliary sessions (feedback digest, groundwork, prep)
                    each milestone session may spawn:
                    sim-engineer · scene-builder · playtest-reviewer (mandatory at close-out)
```

## Interaction protocols

1. **Self-handoff** (milestone → successor): at close-out — checklist ticked, ROADMAP ☑, DECISIONS appended, committed — merge `origin/main` into the line, re-run `npm test` + `npm run build`, then `start_session` the successor (placement `current_checkout`, link `attached`) with a fully self-contained prompt mirroring the received one, and send the coordinator a one-line completion notice.
2. **Merge etiquette**: `DECISIONS.md` is append-only; on merge conflicts keep **both** sides' rows. Never rebase a shared line; never force-push.
3. **Review gate**: no milestone closes without `playtest-reviewer` PASS. Findings are fixed, or accepted with a logged DECISIONS row. M12 closes only with an empty reviewer issue list.
4. **Interview rule**: interview the owner only on open spec gaps or genuine forks; otherwise simplest sensible option + DECISIONS row. Auxiliary interview sessions (e.g. feedback digest) are the exception: interviewing *is* their task, with a change budget — every edit must trace to a confirmed owner item.
5. **Isolation**: parallel sessions work in separate git worktrees; never touch another session's worktree or uncommitted work; shared files (ROADMAP, DECISIONS) are edited append-only.
6. **Authorization matrix**: gh-pages redeploy = standing approval (log each deploy); push to `main` = coordinator only, with owner approval; force-push/protected-branch rewrite = never; deploys/publishes beyond gh-pages = explicit owner approval.
7. **Escalation**: blocked on owner input → ask via `ask_user_question` and continue independent work meanwhile; blocked 3 turns → report to coordinator with what succeeded, what failed, what input is needed.
8. **Isomorphism guard**: `src/game/` is pure and deterministic (no `Math.random`, no `Date.now`, seeded PRNG only); scenes read state and dispatch actions, never compute sim results. sim-engineer owns `src/game/`, scene-builder owns `src/scenes/` + `src/components/`, and neither crosses.

## Metrics

Per-milestone metrics live in each spec's acceptance checklist. Role-level metrics:

| Role | Metric | Target |
|---|---|---|
| Milestone session | acceptance checklist | 100 % ticked, evidence-backed |
| | reviewer verdict | PASS, ideally first-pass (self-audit first) |
| | tests + build | green after every step |
| | pacing (M05/M09/M13) | within ±2 min of target |
| | context hygiene | fresh session per milestone; no mega-session |
| Coordinator | integration lag | line merged to `main` ≤ 1 session after its close-out |
| | deploy integrity | live URL serves the latest verified build (HTTP 200 + bundle check) |
| | owner signals | explicit "live" signal only for coherent, verified versions |
| Playtest reviewer | findings | every finding classified: fixed / accepted-and-logged |
| Sim engineer | determinism | identical inputs+seed → byte-identical trays (property test) |
| Scene builder | STYLE compliance | zero new colors/fonts/patterns outside STYLE.md; 44 px targets; WCAG floors (§9) |
| Auxiliary session | change budget | 100 % of edits trace to a confirmed owner item or logged deferral |

## Scaling rule: when to add sub-coordinators

Sub-coordinators are added on measured load, never preemptively — each layer costs extra messages, extra DECISIONS.md writers, and extra conflict surface. Spawn one when a trigger below fires (first match wins):

| Trigger | Spawn | Its charter |
|---|---|---|
| ≥ 3 concurrent milestone/auxiliary lines, or > 4 close-out notices pending | One **line manager** per over-loaded line: manages line-internal merges, reviewer scheduling, self-handoffs; line sessions report to it instead of the coordinator | New file `docs/agents/line-manager.md`, modeled on coordinator.md minus main-branch rights |
| Integration backpressure: merge queue ≥ 2 finished lines, or a conflict needing > 1 resolution cycle, or deploy frequency > 1/hour | One **release manager**: single writer to `main` — owns merges, pushes (owner-approved), deploys, bundle verification. The coordinator stays owner-facing only | New file `docs/agents/release-manager.md` |
| Multiple sessions querying the owner simultaneously, or non-fork decisions reaching the owner | One **triage sub-coordinator**: routes questions, escalates only genuine forks | Extend auxiliary-session.md |

Unchanged at any scale: `main` has exactly one writer (coordinator, or the release manager once spawned); worktree isolation; append-only shared files; the isomorphism guard. This file is updated (new charter + a row here) in the same commit that spawns the first sub-coordinator.

## Document map

- `AGENT.md` — project instructions (points here)
- `ROADMAP.md` — milestone index, status, pacing constraints, verification gates
- `docs/roadmap/Mxx-*.md` — per-milestone contracts (the definition of done)
- `DECISIONS.md` — append-only log of locked choices
- `STYLE.md`, `DESIGN.md`, `PHASE2.md` — binding domain law
- `.vibe/agents/*.toml` — spawnable subagent configs (point at their charters here)
- `docs/progress-dashboard.html` — live visual progress (served by `scripts/serve-dashboard.cjs`)
