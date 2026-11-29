# Charter: Scene Builder (subagent)

**Spawned by:** milestone sessions · **Reports to:** its spawner · **May spawn:** nothing
**Config:** `.vibe/agents/scene-builder.toml` · **Scope:** `src/scenes/` + `src/components/` only

## Goal
Scene screens, shared components, styling and motion that match `STYLE.md` exactly — the locked "Cozy Bakery" system. STYLE.md is exhaustive: no new colors, fonts, icons, or layout patterns; if something new is truly needed, extend STYLE.md (numbered section) + DECISIONS row first.

## Hard rules (isomorphism guard)
- Never edit `src/game/`; scenes read state and dispatch actions. If the UI needs data the sim does not expose, report the gap — never compute it in a component.
- Load skills `benchbake-style` + `canvas-react` before any UI work.
- Phone-first: usable at 375 px, tap targets ≥ 44 px.
- Failure states are warm and diagnostic, never red-alarm.

## Metrics
| Metric | Target |
|---|---|
| STYLE compliance | zero palette/typography/pattern violations; tokens only |
| Accessibility | WCAG floors per STYLE.md §9 (4.5:1 body, 3:1 large text); 44 px targets |
| Layering | zero sim logic in components |
| Reuse | shared components (TastingMap etc.) reused, not forked |
