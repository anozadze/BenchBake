/**
 * BenchBake — persistent baker profile + replay tiers (M18, "deeper
 * progression" per docs/roadmap/M18-mea-progression-DRAFT.md answer 5).
 *
 * The profile is SAVE-LOCAL: it lives inside GameState, so it rides the
 * existing save/resume envelope (local autosave + Supabase continue code)
 * with NO new tables/columns — the owner's migrations stay untouched and
 * everything degrades offline by construction. Rank/title is derived per
 * certification + best scores, exactly as drafted.
 *
 * REPLAY TIERS: a finished campaign can be replayed at a higher tier. A
 * tier raises the QUALIFIERS' environmental rush (serviceStress) and brings
 * new round-event copy ("new drift events"); the FINAL is deliberately
 * unchanged at every tier (stress 30) so the M05/M17-tuned win landscape and
 * the fragile-recipe guarantees are untouched. No simulation code changes —
 * the stress is a per-round sim INPUT, and round defs are data (rounds.ts).
 *
 * Pure data + pure functions: no React/DOM, no Date.now, no Math.random.
 */

import { ROUNDS, type RoundDef } from './rounds';

/** The persistent baker profile (persisted in the save via GameState). */
export interface BakerProfile {
  /** 1-based replay tier the next campaign starts on. */
  tier: number;
  /** Finished campaigns (won or lost), across replays. */
  campaignsPlayed: number;
  /** Finished campaigns won on the final's jury score. */
  campaignsWon: number;
  /** Best final jury score ever posted, 0–100. */
  bestFinalScore: number;
  /** Franchise seasons that reached the grand final with the stamp. */
  certifiedCount: number;
}

export const DEFAULT_PROFILE: BakerProfile = {
  tier: 1,
  campaignsPlayed: 0,
  campaignsWon: 0,
  bestFinalScore: 0,
  certifiedCount: 0,
};

/** Highest replay tier with its own event copy (draft: tiers are bounded). */
export const MAX_TIER = 3;

/** Extra qualifier service-stress per tier step (tier 2: +15, tier 3: +30). */
export const TIER_STRESS_STEP = 15;

/** Flavor names per tier (plain English, no science). */
export const TIER_NAMES: Record<number, string> = {
  1: 'Corner Bakery',
  2: 'City Finals',
  3: 'National Stage',
};

/** "Tier 2 · City Finals" — the visible progression label. */
export function tierLabel(tier: number): string {
  const t = Math.max(1, Math.floor(tier) || 1);
  return `Tier ${t} · ${TIER_NAMES[t] ?? 'Masters'}`;
}

/**
 * The rank/title, derived per certification + best scores (draft answer 5).
 * Pure display string — the sim never reads it.
 */
export function bakerTitle(p: BakerProfile): string {
  if (p.certifiedCount > 0 && p.bestFinalScore >= 85) return 'Master Baker';
  if (p.certifiedCount > 0) return 'Certified Franchise Baker';
  if (p.campaignsWon > 0) return 'Finals Winner';
  if (p.campaignsPlayed > 0) return 'Home Baker';
  return 'New Baker';
}

/** Validate an untrusted saved profile; clamps into honest ranges. */
export function coerceBakerProfile(raw: unknown): BakerProfile {
  const r =
    typeof raw === 'object' && raw !== null && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const int = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
  const score = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0;
  const tier = int(r.tier, 1);
  return {
    tier: Math.min(MAX_TIER, Math.max(1, tier)),
    campaignsPlayed: int(r.campaignsPlayed, 0),
    campaignsWon: int(r.campaignsWon, 0),
    bestFinalScore: score(r.bestFinalScore),
    certifiedCount: int(r.certifiedCount, 0),
  };
}

/**
 * New qualifier event copy per tier (the "new drift events" of the replay
 * tiers — story only; tier 1 keeps the shipped ROUNDS copy). Indexed by the
 * qualifier's position in ROUNDS (0 = Qualifier 1, 1 = Qualifier 2).
 */
const TIER_QUALIFIER_EVENTS: Record<number, Array<{ event: string; stressWord: string }>> = {
  2: [
    {
      event: 'A food blogger livestreams from the next kitchen over — the ovens run a touch hotter today.',
      stressWord: 'On edge',
    },
    {
      event: 'Lunch rush plus a wedding order at once — the Service Oven is packed and patchy.',
      stressWord: 'Packed!',
    },
  ],
  3: [
    {
      event: 'A surprise inspection is announced — everyone works faster, and the ovens run hot.',
      stressWord: 'Hurried',
    },
    {
      event: 'National-stage day: three big orders at once — the kitchen is pure chaos.',
      stressWord: 'Chaos!',
    },
  ],
};

/**
 * The tier-aware round definition for the campaign's current tier. The FINAL
 * round is identical at every tier (same stress, same event) except for the
 * label suffix — protecting the tuned win path and the M17 fragile-recipe
 * guarantees, which were measured at the shipped final stress. Qualifiers
 * gain +TIER_STRESS_STEP stress per tier step (capped at 100) and the tier's
 * event copy. Tier 1 returns the shipped definition byte-identical.
 */
export function tierRoundDef(base: RoundDef, tier: number): RoundDef {
  const t = Math.max(1, Math.floor(tier) || 1);
  if (t === 1) return base;
  const label = `${base.label} · ${tierLabel(t)}`;
  if (base.kind === 'final') return { ...base, label };
  const extra = TIER_QUALIFIER_EVENTS[t]?.[base.index];
  return {
    ...base,
    label,
    serviceStress: Math.min(100, base.serviceStress + (t - 1) * TIER_STRESS_STEP),
    event: extra?.event ?? base.event,
    stressWord: extra?.stressWord ?? base.stressWord,
  };
}

/** The tier-aware round for a campaign round index (clamped like roundDef). */
export function tierRoundForIndex(roundIndex: number, tier: number): RoundDef {
  const base = ROUNDS[Math.min(Math.max(roundIndex, 0), ROUNDS.length - 1)];
  return tierRoundDef(base, tier);
}
