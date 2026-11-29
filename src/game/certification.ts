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
 * "the maps agree within 5 points per piece on average" — explainable on
 * screen without any statistics vocabulary.
 *
 * Thresholds (tuned, M09 acceptance "achievable but not free"): verified by
 * an exhaustive sweep over every Phase-1-winning recipe (competition mean ≥
 * 70) — free or naively-pinned cards never certify (reproducibility ≤ 48);
 * pinning + per-kitchen compensation certifies a robust recipe (≈90/95)
 * but NOT a lucky one (a winner with evenness ≤ 70 or a mix ≥ 5 points off
 * ideal tops out below the gate — the fragile-recipe payoff EMERGES from
 * the simulation, no forcing). See certification.test.ts.
 *
 * Pure module: no React/DOM, no Math.random, no Date.now.
 */

import type { Tray } from './simulation';

/**
 * Score points lost per ONE point of mean per-piece map difference.
 * 6 → the certification gate (70) equals "maps agree within 5 points per
 * piece"; a 13-point divergence (all-free cards at the winning recipe)
 * scores 22 — a visible, honest failure.
 */
export const MAP_DEVIATION_TO_POINTS = 6;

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

/** Mean absolute difference between two per-cell score lists (nulls skipped). */
function meanAbsDiff(a: Tray, b: Tray): number {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.cells.length; i++) {
    const x = a.cells[i].score;
    const y = b.cells[i].score;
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

  // Reproducibility: mean pairwise per-piece difference across the kitchens.
  let reproducibility = 0;
  if (baked.length >= 2) {
    let sum = 0;
    let count = 0;
    for (let i = 0; i < baked.length; i++) {
      for (let j = i + 1; j < baked.length; j++) {
        sum += meanAbsDiff(baked[i], baked[j]);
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
    for (let c = 0; c < playerTray.cells.length; c++) {
      const player = playerTray.cells[c].score;
      if (player === null) continue;
      const kitchenScores = baked
        .map((t) => t.cells[c]?.score)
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
