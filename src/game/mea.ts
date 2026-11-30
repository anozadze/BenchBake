/**
 * BenchBake — the MEA artifact (M18): the Competition Kitchen as a
 * Model-Eliciting Activity.
 *
 * Per docs/roadmap/M18-mea-progression-DRAFT.md (drafted answers, owner-
 * authorized scope): the player's PROTOCOL acts as their model of the big
 * oven. Before the blind bake, a written PROTOCOL SHEET is filed (the mix,
 * the blind dials, the time cost, the step order, plus an optional one-line
 * note). After the bake, a one-line JUSTIFICATION ("why do you expect this
 * tray to match the Service Oven's?") is recorded. Both are shown next to
 * the actual tasting map at the jury reveal.
 *
 * GRADING (draft answer 4): formative/ungraded — the jury score stays
 * sim-derived (determinism rule: a graded artifact must compute from
 * serializable state; free text is stored, never scored). Nothing in this
 * module feeds scoring; the sim is untouched (M18 scope guard).
 *
 * Pure data + pure functions: no React/DOM, no Date.now, no Math.random —
 * the artifact is serializable so it rides the save/resume envelope.
 */

import type { BatterParams, OvenSettings } from './simulation';

/** Cap for the free-text fields (protocol note, justification). */
export const MEA_TEXT_MAX = 140;

/**
 * The written protocol, filed at the moment the Competition run starts
 * (startRun snapshots batter + blind dials, so the sheet states what was
 * actually set when the blind bake began).
 */
export interface ProtocolSheet {
  /** Round the sheet was filed in. */
  roundIndex: number;
  /** Display label of that round (tier-aware label included). */
  roundLabel: string;
  /** The recipe as mixed — the model's input. */
  batter: BatterParams;
  /** The blind dials as set for this bake ("temps"). */
  settings: OvenSettings;
  /**
   * The run's time cost in PRODUCTION seconds (ratio unit × 5s) — recorded
   * from constants, never wall-clock, so turbo runs can't skew the artifact.
   */
  timeCostSeconds: number;
  /** Optional one-line note written before the bake ('' = none). */
  note: string;
}

/** What the jury reveal shows next to the map: sheet + after-the-bake line. */
export interface MeaArtifact {
  sheet: ProtocolSheet;
  /** The post-bake justification, or null when the player wrote none. */
  justification: string | null;
}

/** Clamp one free-text MEA field: trim + cap (pure). */
export function clampMeaText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, MEA_TEXT_MAX);
}

function clamp0to100(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;
}

function asBatter(raw: Record<string, unknown>): BatterParams {
  return {
    chocolate: clamp0to100(raw.chocolate),
    flour: clamp0to100(raw.flour),
    eggs: clamp0to100(raw.eggs),
    butter: clamp0to100(raw.butter),
    evenness: clamp0to100(raw.evenness),
  };
}

function asSettings(raw: Record<string, unknown>): OvenSettings {
  return {
    heat: clamp0to100(raw.heat),
    humidity: clamp0to100(raw.humidity),
    fan: clamp0to100(raw.fan),
  };
}

function asPlainObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** mm:ss for the sheet's time line (display only). */
export function meaMmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Build the protocol sheet filed with a Competition run. Pure snapshot of
 * the inputs the blind bake will use (the reducer calls this in startRun).
 */
export function buildProtocolSheet(
  roundIndex: number,
  roundLabel: string,
  batter: BatterParams,
  settings: OvenSettings,
  timeCostSeconds: number,
  note: string,
): ProtocolSheet {
  return {
    roundIndex,
    roundLabel,
    batter: { ...batter },
    settings: { ...settings },
    timeCostSeconds: Math.max(0, Math.round(timeCostSeconds)),
    note: clampMeaText(note),
  };
}

/**
 * The sheet as reviewable lines (temps, times, order — draft answer 2).
 * Rendered by the Competition prep card and the jury-reveal artifact panel,
 * so both show byte-identical content.
 */
export function protocolSheetLines(sheet: ProtocolSheet): string[] {
  const b = sheet.batter;
  const s = sheet.settings;
  const lines = [
    `1 · Mix — chocolate ${b.chocolate} · flour ${b.flour} · eggs ${b.eggs} · butter ${b.butter}`,
    `2 · Spread — evenness ${b.evenness}`,
    `3 · Big oven, set blind — heat ${s.heat} · humidity ${s.humidity} · fan ${s.fan}`,
    `4 · Bake — ${meaMmss(sheet.timeCostSeconds)} of kitchen time, no peeking`,
    '5 · The jury tastes the tray',
  ];
  if (sheet.note) lines.push(`Note: “${sheet.note}”`);
  return lines;
}

/** Validate an untrusted saved sheet (save/resume). null = corrupt. */
export function coerceProtocolSheet(raw: unknown): ProtocolSheet | null {
  const r = asPlainObject(raw);
  const batterRaw = asPlainObject(r.batter);
  const settingsRaw = asPlainObject(r.settings);
  if (
    typeof r.roundIndex !== 'number' ||
    !Number.isInteger(r.roundIndex) ||
    r.roundIndex < 0 ||
    typeof r.roundLabel !== 'string' ||
    typeof r.timeCostSeconds !== 'number' ||
    !Number.isFinite(r.timeCostSeconds) ||
    r.timeCostSeconds < 0 ||
    typeof batterRaw.chocolate !== 'number' ||
    typeof batterRaw.flour !== 'number' ||
    typeof batterRaw.eggs !== 'number' ||
    typeof batterRaw.butter !== 'number' ||
    typeof batterRaw.evenness !== 'number' ||
    typeof settingsRaw.heat !== 'number' ||
    typeof settingsRaw.humidity !== 'number' ||
    typeof settingsRaw.fan !== 'number'
  ) {
    return null;
  }
  return {
    roundIndex: r.roundIndex,
    roundLabel: r.roundLabel,
    batter: asBatter(batterRaw),
    settings: asSettings(settingsRaw),
    timeCostSeconds: r.timeCostSeconds,
    note: clampMeaText(r.note),
  };
}

/** Validate an untrusted saved MEA artifact (RoundRecord.mea). null = corrupt. */
export function coerceMeaArtifact(raw: unknown): MeaArtifact | null {
  const r = asPlainObject(raw);
  const sheet = coerceProtocolSheet(r.sheet);
  if (!sheet) return null;
  const justification =
    typeof r.justification === 'string' && r.justification.trim()
      ? clampMeaText(r.justification)
      : null;
  return { sheet, justification };
}
