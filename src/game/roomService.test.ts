/**
 * Unit tests for the M15 room board's pure aggregation: one row per player, a
 * FINISH always beating a progress row (the greenhouse's "never let a late
 * progress update replace a final result"), newest first, and the local
 * "clear this screen" filter. The network/queue parts are covered by the
 * classroom e2e against the mock Supabase.
 */

import { describe, expect, it } from 'vitest';
import { aggregateRoomActivity, sanitizeRoom, type RoomEventRow } from './roomService';

function event(overrides: Partial<RoomEventRow> & { playerCode: string }): RoomEventRow {
  return {
    room: 'monday',
    playerName: null,
    kind: 'progress',
    roundIndex: 0,
    roundLabel: 'Qualifier 1',
    finalScore: null,
    roundsWon: null,
    roundsLost: null,
    durationSeconds: null,
    certification: false,
    source: 'player',
    createdAt: '2026-11-30T09:00:00.000Z',
    ...overrides,
  };
}

describe('room name sanitization (greenhouse ?class= pattern)', () => {
  it('lowercases, strips disallowed characters, caps at 40', () => {
    expect(sanitizeRoom('Monday')).toBe('monday');
    expect(sanitizeRoom(' Monday 8am! ')).toBe('monday8am');
    expect(sanitizeRoom('room/../etc')).toBe('roometc');
    expect(sanitizeRoom('a'.repeat(60))).toBe('a'.repeat(40));
    expect(sanitizeRoom('///')).toBeNull();
    expect(sanitizeRoom('')).toBeNull();
  });
});

describe('aggregateRoomActivity', () => {
  it('shows one row per player, newest first', () => {
    const rows = aggregateRoomActivity(
      [
        event({ playerCode: 'AAAA', createdAt: '2026-11-30T09:00:00.000Z' }),
        event({
          playerCode: 'BBBB',
          createdAt: '2026-11-30T09:05:00.000Z',
          roundIndex: 1,
          roundLabel: 'Qualifier 2',
        }),
      ],
      0,
    );
    expect(rows.map((r) => r.playerCode)).toEqual(['BBBB', 'AAAA']);
    expect(rows[1].playing).toBe(true);
    expect(rows[1].roundLabel).toBe('Qualifier 1');
  });

  it('a FINISH always beats a later progress row (greenhouse rule)', () => {
    const rows = aggregateRoomActivity(
      [
        event({
          playerCode: 'AAAA',
          kind: 'finished',
          finalScore: 88,
          roundsWon: 3,
          roundsLost: 0,
          durationSeconds: 240,
          createdAt: '2026-11-30T09:00:00.000Z',
        }),
        // A late progress post arrives AFTER the finish (retry queue, other
        // device): it must NOT demote the finished result.
        event({ playerCode: 'AAAA', createdAt: '2026-11-30T09:10:00.000Z' }),
      ],
      0,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].playing).toBe(false);
    expect(rows[0].finalScore).toBe(88);
    expect(rows[0].createdAt).toBe('2026-11-30T09:00:00.000Z');
  });

  it('the newest finish wins when several exist (certification repost)', () => {
    const rows = aggregateRoomActivity(
      [
        event({
          playerCode: 'AAAA',
          kind: 'finished',
          finalScore: 72,
          certification: false,
          createdAt: '2026-11-30T09:00:00.000Z',
        }),
        event({
          playerCode: 'AAAA',
          kind: 'finished',
          finalScore: 72,
          certification: true,
          createdAt: '2026-11-30T09:30:00.000Z',
        }),
      ],
      0,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].certification).toBe(true);
  });

  it('merges manual (typed) entries and dedupes them against live rows', () => {
    const manual: RoomEventRow = {
      ...event({
        playerCode: 'CCCC',
        kind: 'finished',
        finalScore: 64,
        roundsWon: 2,
        roundsLost: 1,
        durationSeconds: 200,
      }),
      source: 'manual',
      createdAt: '2026-11-30T09:20:00.000Z',
    };
    const rows = aggregateRoomActivity(
      [
        event({ playerCode: 'AAAA', createdAt: '2026-11-30T09:00:00.000Z' }),
        manual,
        // The teacher's insert landed on the server too — same code, same
        // result: the per-player collapse keeps ONE row.
        {
          ...manual,
          source: 'player',
          createdAt: '2026-11-30T09:21:00.000Z',
        },
      ],
      0,
    );
    expect(rows).toHaveLength(2);
    const cc = rows.find((r) => r.playerCode === 'CCCC');
    expect(cc?.playing).toBe(false);
    expect(cc?.finalScore).toBe(64);
    // Newest finished row wins regardless of source: the later server copy.
    expect(cc?.manual).toBe(false);
  });

  it('a manual entry newer than the live rows wins the collapse', () => {
    const manual: RoomEventRow = {
      ...event({
        playerCode: 'CCCC',
        kind: 'finished',
        finalScore: 64,
      }),
      source: 'manual',
      createdAt: '2026-11-30T09:40:00.000Z',
    };
    const rows = aggregateRoomActivity(
      [
        event({
          playerCode: 'CCCC',
          kind: 'finished',
          finalScore: 64,
          createdAt: '2026-11-30T09:00:00.000Z',
        }),
        manual,
      ],
      0,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].manual).toBe(true);
  });

  it('clearing hides rows up to the timestamp only — newer rows survive', () => {
    const clearedAt = Date.parse('2026-11-30T09:00:00.000Z');
    const rows = aggregateRoomActivity(
      [
        event({ playerCode: 'AAAA', createdAt: '2026-11-30T08:50:00.000Z' }),
        event({ playerCode: 'BBBB', createdAt: '2026-11-30T09:10:00.000Z' }),
      ],
      clearedAt,
    );
    expect(rows.map((r) => r.playerCode)).toEqual(['BBBB']);
  });

  it('skips rows without a player code', () => {
    const rows = aggregateRoomActivity(
      [event({ playerCode: '', createdAt: '2026-11-30T09:00:00.000Z' })],
      0,
    );
    expect(rows).toEqual([]);
  });
});
