# M17 — Butter & eggs sim split (owner feedback pass #1 deferral)

Owner feedback (2026-11-29 pass, deferred as a sim-model change): the mix currently has ONE
combined "butter & eggs" knob (`BatterParams.binder`). Split it into TWO separate player knobs.
Roadmap position: after M15, BEFORE M10 — every later milestone tunes on the final batter space.

## Scope (contract)

1. **Two knobs, distinct roles** (electrochemistry analogy preserved — the paper maps
   butter/eggs to ionomer/binder; the split mirrors that GDEs literally have both):
   - **Eggs = the binder**: adhesion/structure — holds crumb together. Too few ⇒ crumbly,
     falling-apart trays (comment language: "falls apart").
   - **Butter = the ionomer / moisture**: wetness, richness, flow. Too much ⇒ wet/soggy
     tendencies (feeds the existing soggy-base defect family).
   - Formulas: exact response shapes are the milestone's tuning job (sim-engineer), subject to
     the re-verification gate below. Keep the sim deterministic and seed-driven as-is; no new
     noise sources.
2. **Tuning requirements (the gate):**
   - The old optimum neighborhood stays reachable: with chocolate 40 / flour 35, a good bake
     exists near the old binder 25 split (exact ideals = tuning output, logged in DECISIONS.md).
   - Jury win bar 70 reachable by tuning; all three failure states still triggerable via
     UI-reachable inputs.
   - **M09 re-verification (critical):** the fragile-recipe payoff must still EMERGE — a lucky
     Phase 1 winner cannot certify, a robust recipe certifies within 3 iterations; re-check /
     re-tune `CERTIFICATION_THRESHOLDS` and franchise `COMPENSATION` values if needed.
   - M05's campaign difficulty intent preserved (tuned mix is mandatory, untuned ≈ sub-70).
3. **UI:** Bakery gains a 4th slider (chocolate, flour, eggs, butter); purpose copy per knob
   (paper's analogy language); Preparation panel + quantity icons show eggs and butter
   separately; franchise CardEditor batter freedoms map to the new keys.
4. **Save compatibility:** old saves with `binder` load fine — `coerceGameState` maps
   `binder b` → `butter = round(b/2), eggs = b − butter` (deterministic, documented); local
   autosave + cloud payload carry the new shape; save/resume e2e still green.

## Out of scope (binding)

- No new mechanics beyond the split (no ingredient economy, no new ovens); no pacing/budget
  changes; no visual re-skin (Warm Bakery is M12); no drift-episode content (M10).

## Acceptance checklist

- [x] Bakery shows four sliders with purpose copy; franchise card editor + quantity icons updated.
- [x] Old saves (binder) load and play; fresh saves carry butter+eggs; save-resume e2e green.
- [x] Tuning gate met: win reachable, all failures triggerable, fragile-recipe payoff verified
      EMERGENT after the split (reviewer runs both paths).
- [x] Franchise `habitBatterDrift` entries updated (no `binder` key left); kitchen identities
      and comment lines still coherent.
- [x] Unit tests updated + new coverage for the split (per-knob effects, determinism,
      coerce migration); 121+ tests green; build green.
- [x] e2e: win + all failure paths + franchise + franchise-fragile green at turbo=10;
      background turbo=1 pacing re-run logged in DECISIONS.md (target still 10 ± 2 min).
- [ ] playtest-reviewer verdict PASS; M17 ☑ in ROADMAP.md; decisions appended; committed.
