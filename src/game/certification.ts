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
 * re-verification): verified by a CARD-SPACE SEARCH (hill-climb over
 * pin/free × per-kitchen dials × spread/mix exactness, iterations 1–3, across
 * player dial sets) over the Phase-1-winning recipes — free or naively-pinned
 * cards never certify; pinning + per-kitchen compensation certifies a robust
 * recipe (≈85/93) but NOT a lucky one: winners with evenness ≤ 70 or a mix
 * ≥ 5 points off ideal top out below the gate under EVERY searched card play
 * (the fragile-recipe payoff EMERGES from the simulation, no forcing). The
 * measured boundary: winners at evenness 75–80 CAN certify with a
 * partially-pinned, partially-compensated play — careful spreading is part of
 * a reproducible process, so that is honest. The M17 review found the
 * M09-era transform (6) let lucky winners claw back to the 70 gate via
 * partially-pinned plays (best attempts reached the gate at evenness
 * 65–80) — steepening 6 → 9 prices the inherited spreading wobble honestly:
 * it is noise the dials cannot remove. See certification.test.ts (the guard
 * there IS the search, not one fixed play).
 *
 * Pure module: no React/DOM, no Math.random, no Date.now.
 */

import type { Tray } from './simulation';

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
