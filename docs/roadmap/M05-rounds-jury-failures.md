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
- [ ] A qualifier → qualifier → final campaign is completable, winnable, and losable
- [ ] Each failure state can be triggered deliberately and shows its named insight screen
- [ ] Jury comments are short, characterful, diagnostic — no science terms
- [ ] Rising stress is perceptible between qualifiers (events/comments, not just numbers)
- [ ] A timed normal-speed campaign (qualifiers → final, win path) lands within ±2 min of 10 min pure gameplay
- [ ] `playtest-reviewer` plays at least one full loss and one full win path

## Session notes
Balance is the risk here: spawn `sim-engineer` for tuning knobs, `scene-builder` for jury/insight screens. Tone rules in AGENT.md apply strictly.
