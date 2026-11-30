/**
 * versionCheck.ts — stale-shell detection (cache-busting follow-up).
 *
 * Mobile browsers cache the SPA shell aggressively, so a phone can sit on an
 * old bundle while the server serves a new one. The build stamps itself
 * (vite `define` → __BENCHBAKE_BUILD__, 8 hex chars of the git SHA) and emits
 * dist/version.json with the same stamp; the running app fetches that file
 * on load and on visibilitychange (throttled) and offers a reload when the
 * stamps differ. No service worker, no new dependencies.
 *
 * All failure paths (offline, 404, malformed payload) are silent no-ops.
 * The compare/throttle logic below is pure and unit-tested in
 * versionCheck.test.ts.
 */

/** The running build's stamp (injected at build time; 'dev…' fallback). */
export const BUILD_STAMP: string =
  typeof __BENCHBAKE_BUILD__ === 'string' ? __BENCHBAKE_BUILD__ : 'dev00000';

/** Where the deployed stamp lives, relative to the app base URL. */
export const VERSION_JSON_PATH = 'version.json';

/** Minimum interval between version checks (throttle). */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

/**
 * True when `remote` is a real, well-formed stamp that differs from the
 * running one — i.e. a newer deploy exists. Garbage/empty/missing → false.
 */
export function isUpdateAvailable(running: string, remote: unknown): boolean {
  return typeof remote === 'string' && remote.trim() !== '' && remote !== running;
}

/**
 * Throttle gate: at most one check per `intervalMs`. `lastCheckAt <= 0`
 * means "never checked" → allowed.
 */
export function canCheckNow(
  lastCheckAt: number,
  now: number,
  intervalMs: number = VERSION_CHECK_INTERVAL_MS,
): boolean {
  if (!Number.isFinite(now)) return false;
  if (!Number.isFinite(lastCheckAt) || lastCheckAt <= 0) return true;
  return now - lastCheckAt >= intervalMs;
}

/** Extract the stamp from a parsed version.json payload; null when malformed. */
export function parseVersionPayload(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const build = (raw as { build?: unknown }).build;
  if (typeof build !== 'string') return null;
  const stamp = build.trim();
  return stamp === '' ? null : stamp;
}

/**
 * Fetch the deployed stamp. ANY failure (offline, non-OK status, bad JSON,
 * network throw) resolves to null — the caller treats that as a silent no-op.
 */
export async function fetchDeployedVersion(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    return parseVersionPayload(await res.json());
  } catch {
    return null;
  }
}
