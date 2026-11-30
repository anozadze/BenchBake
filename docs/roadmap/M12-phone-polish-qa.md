# M12 — Phone & polish QA pass

**Depends on:** M11 (everything is in the game; this pass touches all of it)

## Goal
The whole game — Phase 1, Franchise, drift episodes, board — is flawless and fast on a phone, and delightful on desktop.

## Scope
1. Device pass over every scene at 375px (small phone) and 820px+ (tablet/desktop): layout, tap targets, text legibility, tasting map readability.
2. Performance: 60fps transitions, map rendering efficient, no jank on mid-range phone hardware; bundle audit.
3. Motion polish pass (Framer Motion where available, graceful degradation without it) per STYLE.md tone.
4. Accessibility basics: focus states, contrast against STYLE.md palette, readable font sizes.
5. Cross-browser check (current Chrome/Safari on Android + iOS emulation, desktop Chrome/Firefox/Safari).
6. Fix-list executed: any issue found gets fixed in this milestone, not deferred.

## Out of scope
New features. Anything found that needs a new feature goes to `DECISIONS.md` as a decision, not silently into scope.

## Acceptance checklist
- [x] Full playthrough on a phone viewport of every phase with zero layout or tap-target issues — playtest-reviewer 375px/1280px puppeteer passes over every scene (start/bakery/ovens/map/jury/insight/franchise×4/grand final/drift/board/tour): scrollWidth−innerWidth=0, zero buttons <44px (avatar swatches 52–54px); all 12 e2e suites ok:true, consoleErrors:[] (incl. new reload-franchise)
- [x] Quick performance/bundle audit: main entry 619.56→403.86 kB (gzip 177.9→121.3 kB) via lazy Supabase chunk (231.93 kB) + Baloo 2 removal; audio already lazy (M11); motion CSS-only, 60fps-scale transitions (150–400ms); build green with zero warnings
- [x] Motion degrades gracefully — motion is pure CSS (no framer-motion dependency); prefers-reduced-motion emulated in the reviewer pass freezes every infinite loop (wb-*, bb-*) at a natural grip-correct pose
- [x] Keyboard-navigable core loop on desktop — reviewer 1280×800 Tab/Enter pass: toggles → tabs → sub-tabs → sliders (arrow keys) → Bake! → popup; :focus-visible rings on all controls incl. the new .scene-tab ring (reviewer finding 2 fixed)
- [x] `playtest-reviewer` full-campaign run: verdict PASS, zero must-fix findings; 6 findings dispositioned in DECISIONS.md (2 fixed in-session, 4 accepted-with-note, all pre-existing or illustration-layer)

## Session notes
Mostly `scene-builder` + `playtest-reviewer` work, iterating in small fix loops. This milestone is done when the reviewer's list is empty, not when time runs out.
