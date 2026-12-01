/**
 * Unit tests for the cloud-unavailable classifier (M12 follow-up: live 401
 * fix). PostgREST error shapes the game can actually receive:
 *   - 401 code 42501 "permission denied for table saves" (table exists, no
 *     GRANT to anon — the pre-2026-11-30 migration files), probed live;
 *   - 404 code PGRST205 "Could not find the table 'public.scores'" (migration
 *     never applied), probed live;
 *   - 401 "Invalid API key" (rotated/revoked baked key);
 *   - 23505 unique violation (a REAL conflict — must stay a hard error so the
 *     save flow regenerates the code instead of going "offline").
 */

import { describe, expect, it } from 'vitest';
import { isCloudUnavailableError } from './cloudError';

describe('isCloudUnavailableError', () => {
  it('treats missing-grant 401 (42501) as offline', () => {
    expect(
      isCloudUnavailableError({
        code: '42501',
        message: 'permission denied for table saves',
      }),
    ).toBe(true);
  });

  it('treats missing-table 404 (PGRST205) as offline', () => {
    expect(
      isCloudUnavailableError({
        code: 'PGRST205',
        message: "Could not find the table 'public.scoreboard' in the schema cache",
      }),
    ).toBe(true);
  });

  it('treats an invalid/rotated API key (401) as offline', () => {
    expect(isCloudUnavailableError({ code: '401', message: 'Invalid API key' })).toBe(true);
    expect(isCloudUnavailableError({ message: 'JWSError: Invalid API key' })).toBe(true);
  });

  it('matches the message text when no code is present', () => {
    expect(isCloudUnavailableError({ message: 'permission denied for table room_events' })).toBe(true);
    expect(isCloudUnavailableError({ message: 'Could not find the table public.room_live' })).toBe(true);
  });

  it('does NOT swallow real errors: unique violations stay hard conflicts', () => {
    expect(
      isCloudUnavailableError({ code: '23505', message: 'duplicate key value violates unique constraint' }),
    ).toBe(false);
    expect(isCloudUnavailableError({ code: '23514', message: 'check constraint violated' })).toBe(false);
    expect(isCloudUnavailableError({ message: 'No kitchen found with that code.' })).toBe(false);
  });

  it('treats network-layer failures (resolved, not thrown, by postgrest-js) as offline — M13 gate finding', () => {
    // Chrome: { message: 'TypeError: Failed to fetch', code: '' } (resolved error, no throw)
    expect(isCloudUnavailableError({ code: '', message: 'TypeError: Failed to fetch' })).toBe(true);
    // Firefox: 'NetworkError when attempting to fetch resource.'
    expect(isCloudUnavailableError({ message: 'NetworkError when attempting to fetch resource.' })).toBe(true);
    expect(isCloudUnavailableError({ message: 'Load failed' })).toBe(true);
  });

  it('handles null/undefined/empty', () => {
    expect(isCloudUnavailableError(null)).toBe(false);
    expect(isCloudUnavailableError(undefined)).toBe(false);
    expect(isCloudUnavailableError({})).toBe(false);
  });
});
