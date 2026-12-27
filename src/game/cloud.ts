/**
 * BenchBake v2 — cloud leaderboard client (zero-dependency).
 *
 * Ports the working v1 patterns (src/game/scoreService.ts in the v1 checkout)
 * onto plain PostgREST calls, with NO supabase-js dependency: the project must
 * stay install-free, so this talks to {VITE_SUPABASE_URL}/rest/v1/v2_scores
 * with the anon key in both the `apikey` and `Authorization: Bearer` headers.
 *
 * Offline contract, same as v1: when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are absent — or any network/permission problem appears — every function
 * degrades to null/false and NEVER throws. The board is decoration; the game
 * must stay fully playable and never block on it.
 *
 * Schema: supabase/migrations/20261202_v2_scores.sql (one append-only row per
 * finished phase; anon may INSERT + SELECT only, never UPDATE/DELETE).
 */

/** The two boards: the Phase 1 jury result and the Phase 2 certification. */
export type ScorePhase = "phase1" | "phase2";

/** One leaderboard row, as `v2_scores` returns it. */
export interface ScoreRow {
  id: number;
  createdAt: string;
  phase: ScorePhase;
  name: string;
  score: number;
  attempts: number | null;
  certified: boolean;
  /** Phase 1 tie-break: total oven time used (game minutes; lower = better). */
  timeUsed: number | null;
  /** Phase 2 tie-break: mean reproducibility across the franchise comparisons. */
  repro: number | null;
}

/** What the store assembles at a phase end and submits once. */
export interface SubmitRow {
  phase: ScorePhase;
  /** Display name (the run's baker name); never empty on submit. */
  name: string;
  /** 0–100 phase score: jury mean (Phase 1) or finale fidelity (Phase 2). */
  score: number;
  /** Rounds/attempts the run needed in Phase 1; kept for Phase 2 too. */
  attempts?: number;
  /** Phase 2 only: the certification stamp. */
  certified?: boolean;
  /** Phase 1 tie-break: oven time used (game minutes). */
  timeUsed?: number | null;
  /** Phase 2 tie-break: mean reproducibility. */
  repro?: number | null;
}

/**
 * Env pair, or null when the cloud is not configured. Read through a record
 * cast so index-signature access stays lint-clean in this tsconfig.
 */
function envConfig(): { url: string; key: string } | null {
  const env = import.meta.env as unknown as Record<string, string | undefined>;
  const url = env["VITE_SUPABASE_URL"];
  const key = env["VITE_SUPABASE_ANON_KEY"];
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

/** True when the env pair is present — the board can be offered at all. */
export function isCloudConfigured(): boolean {
  return envConfig() !== null;
}

/** PostgREST headers: the anon key rides in both customary places. */
function restHeaders(key: string, extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra };
}

/** Map one snake_case `v2_scores` row onto ScoreRow. */
function toRow(row: Record<string, unknown>): ScoreRow {
  return {
    id: Number(row["id"] ?? 0),
    createdAt: String(row["created_at"] ?? ""),
    phase: row["phase"] === "phase2" ? "phase2" : "phase1",
    name: row["name"] === null || row["name"] === undefined ? "" : String(row["name"]),
    score: Number(row["score"] ?? 0),
    attempts: row["attempts"] === null || row["attempts"] === undefined ? null : Number(row["attempts"]),
    certified: row["certified"] === true,
    timeUsed: row["time_used"] === null || row["time_used"] === undefined ? null : Number(row["time_used"]),
    repro: row["repro"] === null || row["repro"] === undefined ? null : Number(row["repro"]),
  };
}

/**
 * Top 10 rows for one phase, best score first. Null = offline (no env,
 * network failure, or the project/migration is missing) — never a throw.
 */
export async function getLeaderboard(phase: ScorePhase, limit = 10): Promise<ScoreRow[] | null> {
  const cfg = envConfig();
  if (!cfg || typeof fetch === "undefined") return null;
  try {
    const res = await fetch(
      // Owner ranking: Phase 1 = score, then LESS oven time; Phase 2 = fidelity, then mean reproducibility.
      `${cfg.url}/rest/v1/v2_scores?phase=eq.${phase}&order=score.desc.nullslast,${
        phase === "phase1" ? "time_used.asc.nullslast" : "repro.desc.nullslast"
      }&limit=${limit}`,
      { headers: restHeaders(cfg.key) },
    );
    if (!res.ok) return null; // 401/404 (unapplied migration / no grant) read as offline, like v1
    const data = (await res.json()) as Record<string, unknown>[];
    return Array.isArray(data) ? data.map(toRow) : null;
  } catch {
    return null;
  }
}

/**
 * Append one finished-phase row. False = not sent (offline); true = stored.
 * Fire-and-forget by contract: the game path never awaits this.
 */
export async function submitScore(row: SubmitRow): Promise<boolean> {
  const cfg = envConfig();
  if (!cfg || typeof fetch === "undefined") return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/v2_scores`, {
      method: "POST",
      headers: restHeaders(cfg.key, { "Content-Type": "application/json", Prefer: "return=minimal" }),
      body: JSON.stringify({
        phase: row.phase,
        name: row.name,
        score: Math.round(row.score),
        attempts: row.attempts ?? null,
        certified: row.certified === true,
        time_used: row.timeUsed ?? null,
        repro: row.repro ?? null,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
