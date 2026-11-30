# M18 — Competition MEA package & deeper progression (DRAFT — owner digest required)

Owner feedback pass #1 deferred two items into "M09+": the **Competition MEA package** and
**deeper progression**. Both are teaching-content-adjacent → under the concept lock (DECISIONS.md
2026-11-30) the owner defines the content before implementation. This file holds the digest
questions and the constraint frame; it becomes the binding spec after the owner's answers.

## Digest questions for the owner (answer inline or in a short interview)

1. **MEA meaning**: We read "MEA" as *Model-Eliciting Activity* (a classroom assessment format
   where teams produce an artifact that reveals their model). Is that the intent?
2. **What should the Competition Kitchen ask for?** Candidates (pick/add):
   - a written **protocol sheet** the team fills before the blind bake (temps, times, order) —
     directly serves the paper's "protocol reproducibility between labs" goal;
   - a **post-bake justification** ("why do you expect this tray to match the Service Oven's?");
   - a **prediction** the jury checks (predicted map vs actual map = fidelity preview);
   - a team/name + exported result card for the classroom (links to M15 rooms).
3. **Where does it appear?** Pre-competition prep screen, competition scene sidebar, jury
   reveal, or insight screen?
4. **Grading**: does the MEA artifact feed the jury score, or is it ungraded (formative only)?
5. **Deeper progression — what should deepen?** Candidates (pick/add):
   - replay tiers (Qualifier → higher stress, new events);
   - persistent baker profile (rank/title per certification + best scores);
   - unlockables tied to certification (Phase 2 variants);
   - classroom ladder via the M15 room board.
6. **Constraints check**: does either item change what the PAPER's learning goals require, or
   are they strictly formative scaffolding around the existing goals?

## Proposed answers (DRAFT — prepared by the M12 session 2026-11-30 while the owner is away; owner confirms/edits at review. Concept lock stands: nothing here is binding until the owner answers.)

1. **MEA = Model-Eliciting Activity — confirmed reading.** It matches the paper's assessment language (teams produce an artifact that reveals their model). The Competition Kitchen is the natural eliciting context.
2. **Ask for a written protocol sheet** (temps, times, order — filled before the blind bake) **plus a one-line post-bake justification** ("why do you expect this tray to match the Service Oven's?"). The protocol sheet directly serves the paper's "protocol reproducibility between labs" goal; the prediction-vs-actual check already exists as the jury reveal's map comparison, so no separate prediction artifact is needed.
3. **Placement:** protocol sheet in the pre-competition prep (Competition Kitchen sidebar); the filled artifact is shown next to the actual tasting map at the jury reveal. Insight screen stays as-is.
4. **Grading: formative/ungraded for the first pass.** The jury score stays sim-derived (determinism constraint: any graded artifact must compute from serializable state — a free-text sheet cannot). A later pass could stamp certification on MEA completion, but not in the first implementation.
5. **Deepen via replay tiers + persistent baker profile.** Qualifier → higher-stress replay tiers with new drift events, and a rank/title per certification + best scores — both already have plumbing (save state, scores table, rooms board). Unlockables tied to certification are a later pass; the classroom ladder already exists as the M15 room board.
6. **Constraints check: both items are formative scaffolding around the existing goals** (protocol reproducibility via the sheet; the MEA artifact reveals the team's model of the oven). No new teaching concepts, no sim changes.

## Constraint frame (binding for whoever implements)

- Concept lock: no new teaching concepts beyond the paper (GDE bridging, protocol
  reproducibility, two-phase structure); MEA content must serve those goals.
- Phone-first, STYLE floors, 44px targets, determinism: any graded artifact must be computed
  from serializable state (no wall-clock, no RNG in grading).
- Keep session pacing: Phase 1 stays within 10 ± 2 min including any MEA steps.
- Scope guard: this milestone adds assessment/progression scaffolding only — no sim changes
  (post-M17), no visual re-skin (M12), no audio (M11).

---

## Implementation note (M18 session, 2026-11-30)

Implemented per the drafted answers above under the coordinator's authorization
("run all remaining steps"); the answers remain DRAFT for the owner's review.
What shipped: `src/game/mea.ts` (protocol sheet + justification, formative/
ungraded, filed on Competition `startRun`, attached to `RoundRecord.mea`, shown
next to the map at the jury reveal) and `src/game/profile.ts` (save-local baker
profile + replay tiers; final round unchanged at every tier). No sim changes,
no new Supabase surface, insight screens untouched — concept lock held.
Verification + pacing numbers are in DECISIONS.md (M18 rows).
