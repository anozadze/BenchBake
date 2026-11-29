---
name: benchbake-style
description: BenchBake project style enforcement. Load before creating or editing any BenchBake UI, component, or canvas work — it points to the binding visual style guide and the project's reading order.
user-invocable: false
---

# BenchBake style enforcement

BenchBake is a React Canvas game (see `AGENT.md` in the repo root). Before writing or editing any UI:

1. Read `STYLE.md` (repo root) — the binding visual style guide. Follow its palette, typography, layout, tasting-map rules, and component inventory exactly. Do not invent new colors, fonts, or patterns; extend `STYLE.md` first if truly needed.
2. Read `DESIGN.md` and, for franchise/reproducibility work, `PHASE2.md` — content and mechanics source of truth.
3. Reference demos live in `design-demos/` (cozy-bakery.html is the committed style); use them as visual reference, never ship them.
4. After any new style-relevant decision, append it to `STYLE.md` and `DECISIONS.md`.
