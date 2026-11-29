# M05 — Rounds, jury tasting & failure insights

**Depends on:** M04

## Goal
Phase 1 becomes a game with stakes: qualifier rounds with rising stress, a final judged by the jury, and failure states that teach.

## Scope
1. Round structure: 2–3 qualifier rounds with rising service stress, then a final round — round count and session lengths tuned to hit **Phase 1 ≈ 10 min pure gameplay total** (hard constraint, ROADMAP.md; supersedes the old "30-minute session" examples in AGENT.md/DESIGN.md).
2. Jury tasting scene: official tray scored with characterful, diagnostic comments; round conclusion screen.
3. The three failure states ("Test Oven Champion", "Competition Gambler", "Crowded Tray"), each ending in a **diagnostic insight screen** — friendly, always teaching something.
4. Round-end → next-round feedback loop (map informs next batter).
5. Difficulty/stress tuning pass on the simulation knobs (only parameters, not formulas).

## Out of scope
Persistence of any kind (M06). Phase 2 content.

## Acceptance checklist
- [x] A qualifier → qualifier → final campaign is completable, winnable, and losable
- [x] Each failure state can be triggered deliberately and shows its named insight screen
- [x] Jury comments are short, characterful, diagnostic — no science terms
- [x] Rising stress is perceptible between qualifiers (events/comments, not just numbers)
- [x] A timed normal-speed campaign (qualifiers → final, win path) lands within ±2 min of 10 min pure gameplay
- [x] `playtest-reviewer` plays at least one full loss and one full win path

## Verification notes (2026-11-29, M05 session)
- Win path at turbo=1 (real-time, scripted, M04-cadence dwell): 192.9 + 192.6 + 193.3s = **9.65 min**, won, zero console errors (`scripts/e2e/full-round.mjs --turbo=1 --scenario=win --dwell=1`).
- All three loss paths + win path pass e2e at turbo=10 with zero console errors: win (jury 72/72/72 → won), gambler → "Competition Gambler", champion → "Test Oven Champion", crowded → "Crowded Tray" insight screens, each asserted by testid.
- playtest-reviewer verdict: PASS — determinism (byte-identical states; turbo vs normal identical trays), live UI at 400×850, tone, STYLE.md §3/§5/§6/§7/§9 all verified; findings fixed (single-source win bar, round start → Bakery) or logged in DECISIONS.md.

## Session notes
Balance is the risk here: spawn `sim-engineer` for tuning knobs, `scene-builder` for jury/insight screens. Tone rules in AGENT.md apply strictly.
