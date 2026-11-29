# M14 — Guided tour & accessibility ("the greenhouse standard")

Owner decision 2026-11-29 (restructure interview): guided onboarding was the #1 thing the
owner wants from the greenhouse benchmark (AndySAnker/self-driving-greenhouse); this milestone
delivers it. Scope is additive — it must not change game logic, the sim, or pacing.

## Scope (contract)

1. **First-visit guided tour**: an interactive, stepped tour over the REAL scenes (not a
   slideshow): Bakery (mix sliders) → Test Oven (cheap learning) → Service Oven (peek) →
   Competition Kitchen (blind official) → Tasting Map → (round end leads to the jury).
   Each step: spotlight/highlight the relevant UI element + one short friendly explanation
   (BenchBake's characterful tone per DESIGN.md; greenhouse rule: short sentences, plain words).
   - Skippable at ANY step ("Skip tour"); completion/dismissal remembered in the local save
     (one flag; survives reload; never re-shows).
   - Replayable from a menu/StartScreen affordance ("Show me around").
   - The tour must handle both phases gracefully: Phase 1 full tour; if entered after a won
     campaign (franchise unlocked), a short delta tour for the franchise scenes (greenhouse
     "only the new features in Round 2" pattern) — may be as simple as 2–3 steps.
2. **Lexend UI font** (Google Fonts, font-display swap, system fallbacks) — the greenhouse's
   dyslexia-friendly choice. No layout regressions at 375px (phone-first).
3. **Read-aloud toggle**: reads the current panel/scene's text via the Web Speech API
   (no dependency, no network requirement beyond the first font fetch). Off by default;
   persisted in save state; stops/cancels on navigation or toggle; never autoplays.
4. **Plain-language copy pass**: ALL player-facing strings — short sentences, plain words;
   keep the warm bakery voice (M02/M05 tone rows in DECISIONS.md); any unavoidable term
   gets a small glossary tooltip (title or aria-describedby, not a modal).
5. **Accessibility mechanics**: tour steps keyboard-navigable (Esc skips, arrows move),
   focus moved to each step's target, step changes announced via aria-live; WCAG contrast
   floors (STYLE §9) and 44px targets unchanged; prefers-reduced-motion respected.

## Out of scope (binding)

- No sim/store/pacing changes (a read-only "tour seen" flag in save state is allowed).
- No audio (M11 owns sound); read-aloud is speech synthesis, not audio files.
- No classroom/live features (M15), no economy (M16), no visual re-skin (M12 owns Warm Bakery).

## Acceptance checklist

- [ ] Fresh visit (no save flag) shows the Phase 1 tour over real scenes; Skip works at every
      step; flag persists across reload; "Show me around" replays it on demand.
- [ ] A player can complete the tour's teaching content: each step's text alone conveys what
      the element does (test: a reader who hasn't seen the game can say what each oven does).
- [ ] Lexend renders on UI text with graceful fallback; no overflow/wrap breakage at 375px.
- [ ] Read-aloud: toggle reads current panel, stops on navigation, off by default, persisted.
- [ ] All new interactions keyboard-operable; step changes announced (aria-live); contrast
      + 44px audit clean (numeric, appended to DECISIONS.md).
- [ ] Copy pass applied to all player-facing strings; glossary tooltips where terms remain.
- [ ] Existing e2e scenarios still pass (tour must be deterministically dismissible — e.g. the
      harness skips it via the save flag or a query param); new tour e2e covers show-once +
      replay; 121+ unit tests green; build green.
- [ ] playtest-reviewer verdict PASS (it must run the tour, skip it, replay it, and verify
      read-aloud + keyboard operation).
- [ ] M14 ☑ in ROADMAP.md; decisions appended to DECISIONS.md; committed.
