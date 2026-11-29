# BenchBake — Instructor Debrief Sheet Design (M13 groundwork)

**Status:** groundwork (auxiliary Phase-2 session, 2026-11-29). The debrief sheet itself is M13 scope item 1; this document is its content + layout contract. Instructor-only language — **never shown in-game** (M13 spec).

## 1. Purpose & audience

A single teaching page that lives *next to* the game: an instructor who just ran BenchBake with a class opens it to debrief — what the game taught, what the failure states mean, and the bridge to the source paper (Ehelebe et al., ACS Energy Lett. 2022, 7, 816–826). Audience: course instructors and teaching assistants; assumes they have watched or played a session, not that they know electrochemistry jargon (the sheet is where jargon is finally allowed).

## 2. Format decision: print-styled HTML page (not a downloaded file)

**Choice:** a static HTML page shipped with the game (suggested `public/debrief.html`, linked from the menu's footer/help area) with a dedicated `@media print` stylesheet. Not a generated PDF/file download.

Justification (simplest sensible):
- The page is **static pedagogical content** — the analogy table and rules don't depend on a run's save state, so there is nothing to "generate" at runtime; a file export would only add a download button over the same content.
- The browser's own **Print → Save as PDF** gives every instructor a file when they want one, with zero code; a `@media print` block controls how it paginates (A4, palette preserved, no nav chrome).
- It stays **always in sync with the deployed build** (same repo, same deploy), vs. a checked-in PDF that drifts.
- M13's acceptance ("accurate to the built game") is a content-review task on one HTML file, not a code path.

If a future owner wants per-class data (e.g. the class leaderboard printed on the sheet), that is the one scenario that would justify runtime generation — logged here as the known boundary of this decision, not built now.

## 3. Content contract (what the sheet shows)

Ordered sections; each maps to an existing spec so M13 can verify against it.

### §1 What your class just played (2-minute orientation)
One paragraph: BenchBake is a conceptual game about getting identical results from different lab setups. Two sittings of ≈10 min pure gameplay each (Phase 1: bake → tasting map → jury; Phase 2 "The Franchise": send the recipe to four kitchens via instruction cards and make their maps match). Continue codes (BAKE-XXXX) carry progress across devices; a global leaderboard tracks final scores and certification.

### §2 The analogy table (from DESIGN.md — reproduce verbatim)
The full DESIGN.md analogy table (chocolate = catalyst, flour = carbon support, butter/eggs = ionomer/binder, spreading = coating, flooding/drying = mass-transport extremes, edge-vs-center = layer inhomogeneity, tasting = measurement, Test/Service/Competition = RDE/GDE/MEA). This table is the heart of the sheet and the literal bridge to the paper — M13 copies it, it does not re-derive it.

### §3 Per-mechanic science mapping (Phase 1)
One row per mechanic, written as "what students did → what it models → what to say in debrief":
- Tuning batter sliders → formulating catalyst ink (active : support : binder ratio) → "there was no single winning recipe, only fit-for-purpose ones."
- Spreading evenly → coating/printing quality → inhomogeneous coating shows up as map spread.
- Test Oven (fast, one idealized piece, full insight) → RDE screening: cheap, fast, doesn't guarantee scaled behavior.
- Service Oven (adjustable, visible, moderate cost) → GDE testing under realistic conditions, with diagnosable structured comments.
- Competition Kitchen (blind, expensive, jury-counted) → MEA / full-scale measurement: costly, no mid-flight diagnosis, the result that officially counts.
- Tasting map 5×5 with scores + comments → spatially resolved performance characterization.
- Time as the only currency → real measurement campaigns are budget-limited; planning *what to measure* is the skill.

### §4 Phase 2: reproducibility, fidelity, certification (M09 products)
- Instruction cards = the written protocol; four franchise kitchens = the paper's four labs (GDE-L, GDE-M, GDE-S, floating electrode — PHASE2.md instructor mapping).
- **Reproducibility score** = spread across the four kitchens' maps (overlap view); **fidelity score** = franchise average vs. the player's original map.
- **Certification** = both pass; the lesson: "benchmarking only counts when it reproduces" — deliciousness (a high single score) is not certification.
- **The fragile-recipe payoff:** a Phase 1 win on a narrow/lucky recipe collapses in franchise kitchen #2. Call out explicitly for instructors: expect (and welcome) this moment — it is the designed "aha", not a bug. Ask the class *why* the mini oven didn't predict the franchise.

### §5 The drift episodes (M10 products)
- Episode 1: thermostat drift → best-practice rule **"Calibrate your equipment."**
- Episode 2: silent habit drift (changed tray coating / "faster" stirring) → rule **"Document and don't silently change your method."**
- The detective method is the lesson: the culprit was identified purely by *comparing maps and comments across labs* — inter-lab comparison is how silent drift is caught.
- The two unlocked rules live on the in-game "best practices" summary screen; the sheet restates the full rule list for the debrief.

### §6 The three failure states — what each teaches
Friendly-diagnostic framing, matching the in-game insight screens (AGENT.md tone rules):
| Failure state | Class story | Teaching point |
|---|---|---|
| "Test Oven Champion" | perfect miniatures, collapsed full tray | screening results don't transfer to scale automatically |
| "Competition Gambler" | all time spent on blind big runs | without cheaper intermediate measurements you learn nothing before the expensive one |
| "Crowded Tray" | rushed, untuned service bake under stress | process stress + unoptimized parameters = transport failure (flooding analogy) |
Instructors should ask each group which of the three they hit, and what the insight card told them.

### §7 Session planning & phase timings (hard pacing constraints)
- Phase 1 ≈ 10 min, Phase 2 ≈ 10 min pure gameplay (±2 min each; M13 verifies on the live build).
- Certification loop ≈ 6–7 min, at most 3 instruction-card iterations.
- Drift episodes together ≈ 3–4 min (skippable after solving on replay).
- Suggested classroom shape: 2 sittings or one 30-min block including insight screens and debrief.

### §8 Discussion questions
~6–8 prompts, e.g.: "Which oven decision cost you the most time, and what did it buy you?"; "Your recipe won the final — why wasn't it certified?"; "Which of the two drift episodes was harder to spot, and what would have made it obvious?"; "Where in real lab work does 'the jury only counts the Competition tray' show up?"; "What would a fifth franchise kitchen with a *documented* difference do to your scores?"

## 4. Paper layout mock

Cozy Bakery palette (STYLE.md §3) used at print-friendly contrast: cream page, chocolate headings, single accent reserved for the stamp moment. Single-column A4, ≈3–4 printed pages. Sketch of the page skeleton (M13 implements it as HTML with the tokens below):

```html
<!-- public/debrief.html — instructor-only, linked from the menu; never routed in-game -->
<style>
  :root { /* STYLE.md §3 tokens */
    --bg:#f6e8d2; --panel:#fffaf0; --panel-soft:#f9f0de;
    --choc:#4a2c1a; --cocoa:#6b4a2f; --tan:#a9825f;
    --accent:#e8833a; --accent-dark:#b9612a;
    --good:#7aa05a; --bad:#c85a4a;
  }
  body { background:var(--bg); color:var(--choc);
         font-family:'Quicksand',system-ui,sans-serif; max-width:800px; margin:0 auto; }
  h1,h2 { font-family:'Baloo 2',system-ui,sans-serif; }
  h2 { font-size:19px; border-bottom:3px solid var(--accent); padding-bottom:4px; }
  table { width:100%; border-collapse:collapse; background:var(--panel); }
  th,td { border:1px solid var(--panel-soft); padding:6px 10px; font-size:13px; }
  .card { background:var(--panel); border-radius:16px; padding:16px 20px;
          box-shadow:0 6px 0 rgba(107,74,47,.12); margin:14px 0; }  /* Panel language */
  .rule { background:var(--panel-soft); border-left:5px solid var(--good); }
  .stamp { color:var(--accent-dark); font-weight:800; }  /* "CERTIFIED" moment, §4 */
  @media print {
    body { background:#fff; }                /* save toner; palette on headings */
    .card { box-shadow:none; border:1px solid #ddd; break-inside:avoid; }
    h2 { break-after:avoid; }
  }
</style>
<body>
  <h1>BenchBake — Instructor Debrief</h1>
  <p class="card">§1 What your class just played …</p>
  <h2>The analogy table</h2>            <!-- §2, verbatim from DESIGN.md -->
  <table>… electrochemistry → game world …</table>
  <h2>What each mechanic models</h2>    <!-- §3, mechanic→mapping→talking point rows -->
  <h2>Phase 2: reproducibility & certification</h2> <!-- §4, M09: scores, stamp, fragile payoff -->
  <div class="rule">Best-practice rules from the drift episodes (§5): Calibrate … Document …</div>
  <h2>The three failure states</h2>     <!-- §6 table -->
  <h2>Session planning</h2>             <!-- §7 timings -->
  <h2>Discussion questions</h2>         <!-- §8 -->
  <p style="color:var(--tan)">BenchBake v1 · Ehelebe et al., ACS Energy Lett. 2022, 7, 816–826</p>
</body>
```

Layout rules for M13: reuse the existing self-hosted fonts (§4 STYLE.md), one accent only, `--bad`/`--good` only in the failure-state and rules blocks, cards use the Panel recipe so the sheet visually belongs to the game without exposing any in-game UI.

## 5. What M13 implements itself (not done here)

- The actual `public/debrief.html` (or docs page) with the sections above, the menu link, and the `@media print` pass.
- Content **accuracy verification** against the built game (M13 acceptance row 1): every mechanic named here must exist in the shipped build — M09's scores/certification and M10's rules especially.
- Whether the footer/help link says "For instructors" (recommended — keeps the instructor-only language out of student view by convention, not enforcement).
- Launch hardening, metadata, final content review, timed playthroughs, final reviewer run (M13 scope items 2–6).

## 6. Deliberate choices (simplest-sensible, per the interview rule)

- **Print-styles page over file download:** §2 — the content is static, browsers print to PDF natively, and the sheet can't drift from the deployed build.
- **Sheet is static, not generated from save state:** pedagogical content is fixed by design; per-class data would be the only reason to generate dynamically (noted as the decision boundary, out of scope).
- **Analogy table copied, not rewritten:** DESIGN.md is domain law; the sheet quoting it verbatim is what makes it the "bridge to the paper" M13 asks for.
- **Discussion questions drafted now** (§8) so M13 edits copy instead of inventing pedagogy; owner may swap any prompt during M13's content review.
