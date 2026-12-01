/**
 * Shared classifier for PostgREST errors that mean "cloud not usable right
 * now" and must be reported as OFFLINE (retryable, non-fatal) instead of a
 * hard error.
 *
 * M12 follow-up (live 401 fix): until the pending migrations are applied, a
 * project can answer
 *   - 401, code 42501, "permission denied for table ..." — the table exists
 *     but the anon role has no GRANT (migration files before 2026-11-30), or
 *   - 404, code PGRST205, "Could not find the table ..." — the migration was
 *     never applied, or
 *   - 401, "Invalid API key" — the baked key was rotated/revoked.
 * All three mean the same thing to the player as a network failure: the game
 * stays fully playable from local autosave and the sync queues retry later,
 * so the UI should stay on its offline path rather than surfacing a raw
 * permission error.
 */
export function isCloudUnavailableError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  if (error.code === '42501' || error.code === 'PGRST205' || error.code === '401') return true;
  const msg = error.message ?? '';
  if (/permission denied|could not find the table|invalid api key/i.test(msg)) return true;
  // M13 final gate: network-layer failures. postgrest-js does NOT throw on a
  // failed fetch — it resolves `{ error: { message: "TypeError: Failed to
  // fetch", code: "" } }` (browser-dependent wording), so the services' catch
  // branch never sees these. Classify them here so the board/save/room paths
  // report offline (warm retryable panel) per the module contract instead of a
  // hard "hiccup" error.
  return /failed to fetch|fetch failed|network ?error|load failed|err_failed|err_connection|err_name_not_resolved|err_timed_out|timed out/i.test(
    msg,
  );
}
