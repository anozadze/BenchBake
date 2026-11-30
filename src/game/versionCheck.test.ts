/**
 * Tests for the stale-shell version check (cache-busting follow-up): the
 * compare logic, the 60s throttle gate, payload parsing, and the
 * fetch wrapper's silent-failure contract (offline/404/malformed → null).
 */

import { describe, expect, it } from 'vitest';

import {
  BUILD_STAMP,
  VERSION_CHECK_INTERVAL_MS,
  canCheckNow,
  fetchDeployedVersion,
  isUpdateAvailable,
  parseVersionPayload,
} from './versionCheck';

describe('isUpdateAvailable', () => {
  it('is true when the remote stamp differs from the running one', () => {
    expect(isUpdateAvailable('aaaa1111', 'bbbb2222')).toBe(true);
  });

  it('is false when the stamps match (no update)', () => {
    expect(isUpdateAvailable('aaaa1111', 'aaaa1111')).toBe(false);
  });

  it('is false for garbage / empty / missing remote values', () => {
    expect(isUpdateAvailable('aaaa1111', '')).toBe(false);
    expect(isUpdateAvailable('aaaa1111', '   ')).toBe(false);
    expect(isUpdateAvailable('aaaa1111', null)).toBe(false);
    expect(isUpdateAvailable('aaaa1111', undefined)).toBe(false);
    expect(isUpdateAvailable('aaaa1111', 42)).toBe(false);
    expect(isUpdateAvailable('aaaa1111', { build: 'bbbb2222' })).toBe(false);
  });
});

describe('canCheckNow (throttle)', () => {
  it('allows the first check (never checked)', () => {
    expect(canCheckNow(0, 1000)).toBe(true);
    expect(canCheckNow(-5, 1000)).toBe(true);
  });

  it('blocks checks inside the interval and allows at/after it', () => {
    const t0 = 10_000;
    expect(canCheckNow(t0, t0 + VERSION_CHECK_INTERVAL_MS - 1)).toBe(false);
    expect(canCheckNow(t0, t0 + VERSION_CHECK_INTERVAL_MS)).toBe(true);
    expect(canCheckNow(t0, t0 + VERSION_CHECK_INTERVAL_MS * 3)).toBe(true);
  });

  it('honours a custom interval', () => {
    expect(canCheckNow(0, 5, 10)).toBe(true);
    expect(canCheckNow(100, 105, 10)).toBe(false);
    expect(canCheckNow(100, 110, 10)).toBe(true);
  });

  it('never checks when now is not finite', () => {
    expect(canCheckNow(100, Number.NaN)).toBe(false);
    expect(canCheckNow(0, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('parseVersionPayload', () => {
  it('reads the build stamp', () => {
    expect(parseVersionPayload({ build: 'b4f2c1a9', builtAt: 'x' })).toBe('b4f2c1a9');
  });

  it('trims whitespace', () => {
    expect(parseVersionPayload({ build: '  b4f2c1a9 \n' })).toBe('b4f2c1a9');
  });

  it('rejects malformed payloads', () => {
    expect(parseVersionPayload(null)).toBeNull();
    expect(parseVersionPayload(undefined)).toBeNull();
    expect(parseVersionPayload('b4f2c1a9')).toBeNull();
    expect(parseVersionPayload({})).toBeNull();
    expect(parseVersionPayload({ build: '' })).toBeNull();
    expect(parseVersionPayload({ build: 42 })).toBeNull();
  });
});

describe('fetchDeployedVersion (silent failure contract)', () => {
  const okFetch = (payload: unknown): typeof fetch =>
    (async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

  it('returns the stamp on a 200 JSON response', async () => {
    await expect(fetchDeployedVersion('/BenchBake/version.json', okFetch({ build: 'b4f2c1a9' }))).resolves.toBe(
      'b4f2c1a9',
    );
  });

  it('returns null on non-OK status (404 on old deploys without version.json)', async () => {
    const notFound = (async () => new Response('nope', { status: 404 })) as typeof fetch;
    await expect(fetchDeployedVersion('/BenchBake/version.json', notFound)).resolves.toBeNull();
  });

  it('returns null on network failure (offline)', async () => {
    const offline = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    await expect(fetchDeployedVersion('/BenchBake/version.json', offline)).resolves.toBeNull();
  });

  it('returns null on malformed JSON payloads', async () => {
    await expect(fetchDeployedVersion('/BenchBake/version.json', okFetch({ nope: true }))).resolves.toBeNull();
    await expect(fetchDeployedVersion('/BenchBake/version.json', okFetch('raw string'))).resolves.toBeNull();
  });
});

describe('BUILD_STAMP', () => {
  it('is a non-empty string injected at build time', () => {
    expect(typeof BUILD_STAMP).toBe('string');
    expect(BUILD_STAMP.length).toBeGreaterThan(0);
  });
});
