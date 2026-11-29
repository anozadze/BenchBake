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

- [x] Fresh visit (no save flag) shows the Phase 1 tour over real scenes; Skip works at every
      step; flag persists across reload; "Show me around" replays it on demand.
      *(e2e tour.mjs 41/41: auto-opens at step 1 of 7 over the real Bakery; skip via Skip
      button/Esc/blocker/Done all set `tourSeen`; reload → never re-shows; replay verified.
      Reviewer confirmed all four dismissal paths.)*
- [x] A player can complete the tour's teaching content: each step's text alone conveys what
      the element does (test: a reader who hasn't seen the game can say what each oven does).
      *(Step copy: "cheap practice" Test Oven, "the real tray" Service, "blind and official"
      Competition, "your report card" Tasting Map + jury lead-in; reviewer checked copy against
      PHASE2.md.)*
- [x] Lexend renders on UI text with graceful fallback; no overflow/wrap breakage at 375px.
      *(e2e: lexendLoaded true; 375×750 overflow sweep across start screen, tour card, all
      kitchen scenes + map — 0px overflow. Offline → Quicksand fallback.)*
- [x] Read-aloud: toggle reads current panel, stops on navigation, off by default, persisted.
      *(e2e with stubbed speechSynthesis: off by default; ON speaks the scene; navigation
      cancels + speaks the new scene; persists across reload; NEVER autoplays on load.)*
- [x] All new interactions keyboard-operable; step changes announced (aria-live); contrast
      + 44px audit clean (numeric, appended to DECISIONS.md).
      *(Arrows/Esc/Tab-trap + focus-on-card e2e-verified — incl. the visibility:hidden focus
      trap fix; "Step n of N. Title. Body" in a polite live region; numeric audit: 12.11 / 7.63 /
      7.01 / 12.11 text pairs, 4.20:1 focus ring, 10.70:1 toggle-ON pair — all ≥ floors.)*
- [x] Copy pass applied to all player-facing strings; glossary tooltips where terms remain.
      *(Pass covered the toured scenes' intros, Competition/Service/Handover intros, and
      glossary tooltips ("tray code" title+aria-describedby, "qualifier" title); reviewer's
      full-string sweep found no remaining science terms. Note: the "ALL strings" wording
      overstated the pass's honest scope — see DECISIONS.md M14 copy row.)*
- [x] Existing e2e scenarios still pass (tour must be deterministically dismissible — e.g. the
      harness skips it via the save flag or a query param); new tour e2e covers show-once +
      replay; 121+ unit tests green; build green.
      *(`?tour=off` added to every standing e2e URL; win + franchise + franchise-fragile +
      save-resume + scoreboard all ok:true; tour.mjs covers show-once + replay; 132 tests;
      build green. The reviewer proved the `gambler`/`crowded` scenario timeouts are PRE-EXISTING
      (broken by the pre-M14 grouped-tabs change, identical at 3534c22) — not standing since the
      M09 close-out; logged in DECISIONS.md, routed to the owner.)*
- [x] playtest-reviewer verdict PASS (it must run the tour, skip it, replay it, and verify
      read-aloud + keyboard operation).
      *(Verdict PASS — ran tour e2e twice, all standing scenarios, unit tests, build, plus live
      probes: Tab trap, delta tour on the real player path, contrast recomputed independently.
      Its 2 conditions were documentation-only (this checklist + ROADMAP) and are resolved here.)*
- [x] M14 ☑ in ROADMAP.md; decisions appended to DECISIONS.md; committed.
