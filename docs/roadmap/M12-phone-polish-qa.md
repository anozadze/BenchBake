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
- [ ] Full playthrough on a phone viewport of every phase with zero layout or tap-target issues
- [ ] Lighthouse/quick audit: good performance score on the phone profile
- [ ] Motion degrades gracefully with the library absent
- [ ] Keyboard-navigable core loop on desktop
- [ ] `playtest-reviewer` full-campaign run with a written issue list, all items closed

## Session notes
Mostly `scene-builder` + `playtest-reviewer` work, iterating in small fix loops. This milestone is done when the reviewer's list is empty, not when time runs out.
