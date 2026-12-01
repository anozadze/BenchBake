/**
 * BenchBake — certification scoring (M09).
 *
 * The two Phase 2 scores (PHASE2.md "Scoring"), computed FROM MAPS ONLY —
 * no hidden inputs, no batter/settings peeking: the tasting map is the
 * game's shared comparison language, and certification must be readable off
 * it (M09 acceptance: "both scores computed from maps only").
 *
 *   Reproducibility — how closely the four kitchens' maps match EACH OTHER,
 *   piece by piece (the spread across the kitchens' maps).
 *   Fidelity — how closely the kitchens' AVERAGE map matches the player's
 *   original tray, piece by piece (PHASE2.md: "franchise average vs. the
 *   player's original map").
 *
 * Both use one transparent transform: 100 minus MAP_DEVIATION_TO_POINTS ×
 * the mean absolute per-piece difference. A score of 70 therefore means
 * "the maps agree within ~3.3 points per piece on average" — explainable on
 * screen without any statistics vocabulary.
 *
 * Thresholds (tuned, M09 acceptance "achievable but not free"; M17
 * re-verification): the fragile-recipe payoff is STRUCTURAL as of the M17
 * review round 3. An early draft (and M09 before it) verified "a lucky
 * winner never certifies" with card-space searches — the review kept
 * falsifying every such claim (2.5M-bake searches certifying even the
 * contract's own ev-70 example through the real UI), because the kitchen
 * seeds hashed the instruction card: every dial nudge re-rolled that
 * kitchen's noise, and a big-enough search hunts a noise draw that mimics
 * the player's tray. The fix lives in franchise.ts (kitchenSeed): the noise
 * pattern is fixed per kitchen × day × RECIPE — an oven's hot spots do not
 * move because you dialed 51 instead of 50 — so card choices move only the
 * trays' means, and the leftover noise mismatch is a floor no card play can
 * beat. The measured line (the shipped climb plus the review's independent
 * converged deep searches — 60 player-dial sets, ±3 deltas, restarts,
 * iterations 1–3, ~5.6M bakes): winners with evenness ≤ 70 NEVER certify
 * under any card play — floors ≤ 68 across 14 recipes incl. off-ideal mixes
 * (the contract's own fragile example, ideal split @ ev 70, holds with 7
 * points of margin: 63). At evenness 75 the floor is a PER-RECIPE lottery:
 * each recipe rolls its own noise alignment, so off-ideal ev-75 recipes can
 * certify (choc 38, flour 40, butter 18 — verified through the real UI),
 * while the ideal split cannot (floor 66–67). Evenness ≥ 80 certifies
 * (ev 80 → 70/70 at iteration 3: careful spreading JUST gets you there; a
 * fully compensated robust recipe reaches 97/99). Fragility lives in
 * SPREADING (evenness), not in the mix: a slightly off-ideal recipe spread
 * carefully is reproducible and may certify — honest, not a hole.
 * See certification.test.ts: the guard IS the search, plus a regression
 * test pinning the no-re-roll property itself.
 *
 * "Service oven 3×3 + humidity rebalance" session: the franchise kitchens now
 * bake 3×3 Service-era trays while the player's official tray stays the 5×5
 * Competition tray — comparisons align both on the 3×3 grid (see below), so
 * the M17-era measurements were INVALID for this configuration and have been
 * RE-ESTABLISHED by a fresh converged search (certification.test.ts guard +
 * DECISIONS.md rows of this session: old → new values with measurements).
 * Re-measured line under the 3×3 rebalance (this session's converged search,
 * falsified once by the playtest-reviewer's wider attack at ev 75, then
 * re-narrowed per the M17 round-4 precedent): winners with evenness ≤ 70
 * NEVER certify under any card play (floors ≤ 68, closest 67 vs the 70
 * gate); at evenness 75 the floor is a PER-RECIPE lottery (off-ideal ev-75
 * recipes CAN certify — pinned verbatim in the tests); evenness ≥ 90
 * certifies. Same boundary as M09/M17, re-proven on the 3×3 grid.
 *
 * Pure module: no React/DOM, no Math.random, no Date.now.
 */

import { gridSizeOfTray, trayScoresOnGrid, type Tray } from './simulation';

/**
 * Score points lost per ONE point of mean per-piece map difference.
 * 9 → the certification gate (70) equals "maps agree within ~3.3 points per
 * piece"; a 13-point divergence (all-free cards at the winning recipe)
 * scores 0 — a visible, honest failure. M17: steepened from 6 — a wobbly
 * recipe's noise floor must not be compensable back up to the gate.
 */
export const MAP_DEVIATION_TO_POINTS = 9;

/**
 * The certification gate (both scores must reach it). Tuned on the sweep
 * described in the module header: achievable with a robust recipe + a fully
 * pinned, per-kitchen-compensated card set within the 3-iteration season;
 * never certified by accident.
 */
export const CERTIFICATION_THRESHOLDS = {
  reproducibility: 70,
  fidelity: 70,
} as const;

/** The two scores + the gate verdict, for one comparison. */
export interface CertificationScores {
  /** 0–100: agreement across the four kitchens' maps. */
  reproducibility: number;
  /** 0–100: agreement of the franchise average map with the player's tray. */
  fidelity: number;
  /** true when BOTH scores reach the gate. */
  certified: boolean;
}

/**
 * Align maps of different sizes onto ONE shared comparison grid before
 * scoring. Since the Service-oven rebalance the franchise kitchens bake 3×3
 * Service-era trays while the player's official tray is the 5×5 Competition
 * tray: all maps are reduced to the SMALLEST grid present (block average via
 * simulation.trayScoresOnGrid), so "piece by piece" always means the same
 * piece on the shared grid — the Phase 2 comparison language stays one grid.
 */
function alignedScores(trays: Tray[], size: number): (number | null)[][] {
  return trays.map((t) => trayScoresOnGrid(t, size));
}

/** Mean absolute difference between two aligned per-cell score lists (nulls skipped). */
function meanAbsDiff(a: (number | null)[], b: (number | null)[]): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x !== null && y !== null) {
      sum += Math.abs(x - y);
      count++;
    }
  }
  return count > 0 ? sum / count : NaN;
}

function deviationToScore(deviation: number): number {
  if (!Number.isFinite(deviation)) return 0; // nothing comparable → nothing certified
  return Math.max(0, Math.min(100, Math.round(100 - deviation * MAP_DEVIATION_TO_POINTS)));
}

/**
 * Score one comparison. `kitchenTrays` = the four franchise trays of one
 * iteration (in any order). Fewer than two trays with baked cells cannot
 * show agreement — scores stay 0 and nothing certifies.
 */
export function evaluateCertification(playerTray: Tray, kitchenTrays: Tray[]): CertificationScores {
  const baked = kitchenTrays.filter((t) => t.diagnostics.bakedCells > 0);

  // Shared comparison grid: the smallest map size among all trays (Service-era
  // franchise trays are 3×3, the official Competition tray is 5×5 → 3×3).
  const size = Math.min(
    gridSizeOfTray(playerTray),
    ...kitchenTrays.map((t) => gridSizeOfTray(t)),
  );
  const bakedGrids = alignedScores(baked, size);
  const playerGrid = trayScoresOnGrid(playerTray, size);

  // Reproducibility: mean pairwise per-piece difference across the kitchens.
  let reproducibility = 0;
  if (baked.length >= 2) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < bakedGrids.length; i++) {
      for (let j = i + 1; j < bakedGrids.length; j++) {
        sum += meanAbsDiff(bakedGrids[i], bakedGrids[j]);
        count++;
      }
    }
    reproducibility = deviationToScore(sum / count);
  }

  // Fidelity: the kitchens' average map vs the player's map, per piece.
  let fidelity = 0;
  if (baked.length > 0 && playerTray.diagnostics.bakedCells > 0) {
    let sum = 0;
    let count = 0;
    for (let c = 0; c < playerGrid.length; c++) {
      const player = playerGrid[c];
      if (player === null) continue;
      const kitchenScores = bakedGrids
        .map((g) => g[c])
        .filter((s): s is number => s !== null && s !== undefined);
      if (kitchenScores.length === 0) continue;
      const avg = kitchenScores.reduce((s, v) => s + v, 0) / kitchenScores.length;
      sum += Math.abs(avg - player);
      count++;
    }
    fidelity = deviationToScore(count > 0 ? sum / count : NaN);
  }

  return {
    reproducibility,
    fidelity,
    certified:
      reproducibility >= CERTIFICATION_THRESHOLDS.reproducibility &&
      fidelity >= CERTIFICATION_THRESHOLDS.fidelity,
  };
}
