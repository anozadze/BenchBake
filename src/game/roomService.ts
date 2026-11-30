/**
 * BenchBake — classroom live mode (M15): rooms, progress events, teacher board.
 *
 * Mirrors the greenhouse benchmark's classroom plumbing (AndySAnker/
 * self-driving-greenhouse src/js/4_board.js), on the existing Supabase
 * backend, in the shape of scoreService.ts (M07): lazy client, append-only
 * INSERTs, offline retry with 2s→8s→30s backoff, view-based reads.
 *
 *   ?room=monday            the room name (sanitized greenhouse-style)
 *   room_events             append-only event table (anon INSERT/SELECT)
 *   room_live               view: the newest event per player, a finish always
 *                           beating progress (the greenhouse's "never let a
 *                           late progress update replace a final result")
 *
 * Rate discipline (the greenhouse's rule: a classroom shares one internet
 * address): progress posts are RARE — campaign/round start, each round end,
 * finish. Superseded pending events are dropped (newest per player wins),
 * identical to scoreService's newest-pending-per-code queue.
 *
 * Sibling of scoreService.ts, same rules: scenes never touch the network
 * (RoomPoster + RoomBoard host components call this module). No JSX here.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { isValidName } from './scoreService';
import { decodeResultCode } from './resultCode';
import { isCloudUnavailableError } from './cloudError';

/* ============================================================================
 * TYPES
 * ========================================================================== */

export type RoomEventKind = 'progress' | 'finished';

/** One room_events row as the `room_live` view returns it (snake_case mapped). */
export interface RoomEventRow {
  room: string;
  playerCode: string;
  playerName: string | null;
  kind: RoomEventKind;
  /** Progress events: the round being played (0-based) + its label. */
  roundIndex: number | null;
  roundLabel: string | null;
  /** Finished events: the campaign result. */
  finalScore: number | null;
  roundsWon: number | null;
  roundsLost: number | null;
  durationSeconds: number | null;
  certification: boolean;
  /** 'player' = posted by the playing device; 'manual' = typed on the board. */
  source: 'player' | 'manual';
  createdAt: string;
}

/** What one event the client posts contains (the rest is server default). */
export interface RoomEventInput {
  kind: RoomEventKind;
  roundIndex?: number;
  roundLabel?: string;
  finalScore?: number;
  roundsWon?: number;
  roundsLost?: number;
  durationSeconds?: number;
  certification?: boolean;
}

/** One board row: the newest state of one player in the room. */
export interface RoomActivityRow {
  playerCode: string;
  playerName: string | null; // null renders as "Anonymous baker" (M07 language)
  playing: boolean;
  roundLabel: string | null; // playing rows: "playing · Qualifier 1"
  finalScore: number | null; // finished rows
  roundsWon: number | null;
  roundsLost: number | null;
  durationSeconds: number | null;
  certification: boolean;
  manual: boolean;
  createdAt: string;
}

export type RoomBoardStatus = 'loading' | 'ready' | 'offline' | 'error';

/** Same result contract as saveService/scoreService (§5 service style). */
export type CloudResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true } // no env config, or network failed
  | { ok: false; error: string };

/** Status of the finish event's post — drives the result-code panel's line. */
export type RoomFinishStatus = 'idle' | 'trying' | 'sent' | 'unreachable';

/* ============================================================================
 * ROOM NAME (greenhouse LIVE pattern: ?class=monday, sanitized, ≤ 40 chars)
 * ========================================================================== */

/**
 * The room from the URL: `?room=monday` — lowercase, `[^a-z0-9_-]` stripped,
 * capped at 40 chars, exactly like the greenhouse's class name. A baked-in
 * default (window.BENCHBAKE_ROOM) may stand in when the link carries no
 * ?room= — the greenhouse's window.SDL_CLASS mechanism. Null = no room:
 * the whole feature stays invisible (no posts, no board toggle).
 */
export function sanitizeRoom(raw: string): string | null {
  return raw.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40) || null;
}

let cachedRoom: string | null | undefined;

export function getRoom(): string | null {
  if (cachedRoom !== undefined) return cachedRoom;
  let raw = '';
  try {
    raw = new URLSearchParams(window.location.search).get('room') ?? '';
  } catch {
    raw = '';
  }
  if (!raw && typeof window !== 'undefined') {
    raw = String((window as { BENCHBAKE_ROOM?: unknown }).BENCHBAKE_ROOM ?? '');
  }
  cachedRoom = sanitizeRoom(raw);
  return cachedRoom;
}

/* ============================================================================
 * CLIENT (mirrors scoreService's lazy client — a small sibling copy rather
 * than coupling the two services; both read the same env pair)
 * ========================================================================== */

let clientPromise: Promise<SupabaseClient> | null = null;

/** M12: dynamic import — see saveService.getClient (bundle trim). */
async function getClient(): Promise<SupabaseClient | null> {
  if (clientPromise) return clientPromise;
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  clientPromise = import('@supabase/supabase-js').then((m) => m.createClient(url, key));
  return clientPromise;
}

/** True when the room feature could actually talk to Supabase (env present). */
export function isRoomConfigured(): boolean {
  return (import.meta.env.VITE_SUPABASE_URL as string | undefined) !== undefined &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) !== undefined;
}

/* ============================================================================
 * POST: rare progress events, offline-retried (greenhouse rate discipline)
 * ========================================================================== */

const BACKOFF_MS = [2000, 8000, 30000];
// Room events give up after 3 tries (~10s on the 2s→8s ladder) so the finish
// screen surfaces its result-code fallback fast — the greenhouse relays 3×
// (~4.5s) for the same reason. Score rows keep the full 8-try queue.
const MAX_ATTEMPTS = 3;

interface QueuedEvent {
  room: string;
  playerCode: string;
  playerName: string | null;
  input: RoomEventInput;
}

/** Newest pending event per player code (older ones are display-worthless). */
const pending = new Map<string, { event: QueuedEvent; attempts: number }>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let onlineHookInstalled = false;

function scheduleRetry(playerCode: string, delay: number): void {
  const existing = timers.get(playerCode);
  if (existing !== undefined) clearTimeout(existing);
  timers.set(
    playerCode,
    setTimeout(() => {
      timers.delete(playerCode);
      void flush(playerCode);
    }, delay),
  );
}

async function flush(playerCode: string): Promise<void> {
  const item = pending.get(playerCode);
  if (!item) return;
  const res = await postRoomEvent(item.event);
  if (res.ok) {
    if (pending.get(playerCode) === item) pending.delete(playerCode);
    if (item.event.input.kind === 'finished') setFinishStatus('sent');
    return;
  }
  if ('offline' in res) {
    item.attempts += 1;
    if (item.attempts >= MAX_ATTEMPTS) {
      pending.delete(playerCode); // give up for this session; the result code still works
      if (item.event.input.kind === 'finished') setFinishStatus('unreachable');
      return;
    }
    scheduleRetry(playerCode, BACKOFF_MS[Math.min(item.attempts - 1, BACKOFF_MS.length - 1)]);
    return;
  }
  // Hard error (constraint violation / bad keys): retrying cannot fix it.
  pending.delete(playerCode);
  if (item.event.input.kind === 'finished') setFinishStatus('unreachable');
}

function installOnlineHook(): void {
  if (onlineHookInstalled || typeof window === 'undefined') return;
  onlineHookInstalled = true;
  window.addEventListener('online', () => {
    for (const code of pending.keys()) scheduleRetry(code, 0);
  });
}

/** Single INSERT attempt into room_events. Never throws. */
async function postRoomEvent(event: QueuedEvent): Promise<CloudResult<null>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { error } = await db.from('room_events').insert({
      room: event.room,
      player_code: event.playerCode,
      player_name: event.playerName,
      kind: event.input.kind,
      round_index: event.input.roundIndex ?? null,
      round_label: event.input.roundLabel ?? null,
      final_score: event.input.finalScore ?? null,
      rounds_won: event.input.roundsWon ?? null,
      rounds_lost: event.input.roundsLost ?? null,
      duration_seconds: event.input.durationSeconds ?? null,
      certification: event.input.certification === true,
      source: 'player',
    });
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: null };
  } catch {
    return { ok: false, offline: true };
  }
}

/**
 * Fire-and-forget queueRoomEvent: posts once, keeps the newest pending event
 * per player code for offline retries. Never blocks gameplay.
 */
export function queueRoomEvent(
  room: string,
  playerCode: string,
  playerName: string | null,
  input: RoomEventInput,
): void {
  if (input.kind === 'finished') setFinishStatus('trying');
  pending.set(playerCode, {
    event: { room, playerCode, playerName, input },
    attempts: pending.get(playerCode)?.attempts ?? 0,
  });
  installOnlineHook();
  void flush(playerCode);
}

/* ============================================================================
 * FINISH-POST STATUS (tiny store — the result-code panel reads it via
 * useSyncExternalStore; the panel itself never calls the network)
 * ========================================================================== */

let finishStatus: RoomFinishStatus = 'idle';
const finishListeners = new Set<() => void>();

export function subscribeRoomFinishStatus(listener: () => void): () => void {
  finishListeners.add(listener);
  return () => finishListeners.delete(listener);
}

export function getRoomFinishStatus(): RoomFinishStatus {
  return finishStatus;
}

function setFinishStatus(status: RoomFinishStatus): void {
  if (finishStatus === status) return;
  finishStatus = status;
  for (const listener of finishListeners) listener();
}

/**
 * The player side marks an unreachable finish without queueing (no Supabase
 * env on this device): the result-code panel then shows the teacher line.
 */
export function markRoomFinishUnreachable(): void {
  setFinishStatus('unreachable');
}

/* ============================================================================
 * CROSS-RELOAD POST MARKERS (ScorePoster's isScorePosted pattern, M07) —
 * a progress event must not re-post on every reload of the same campaign.
 * ========================================================================== */

function postedKey(playerCode: string, key: string): string {
  return `benchbake-room-posted:${playerCode}:${key}`;
}

/** Whether this event (code + key, e.g. 'progress:1' / 'finished') was posted. */
export function wasRoomEventPosted(playerCode: string, key: string): boolean {
  try {
    return localStorage.getItem(postedKey(playerCode, key)) === '1';
  } catch {
    return false;
  }
}

export function markRoomEventPosted(playerCode: string, key: string): void {
  try {
    localStorage.setItem(postedKey(playerCode, key), '1');
  } catch {
    // localStorage unavailable: the in-memory refs in RoomPoster still dedupe
    // within the session; only the cross-reload knowledge is lost.
  }
}

/* ============================================================================
 * READ: the room_live view (newest event per player, finish beats progress)
 * ========================================================================== */

function toRoomEventRow(row: Record<string, unknown>): RoomEventRow {
  const kind = row.kind === 'finished' ? 'finished' : 'progress';
  return {
    room: String(row.room ?? ''),
    playerCode: String(row.player_code ?? ''),
    playerName: row.player_name === null || row.player_name === undefined ? null : String(row.player_name),
    kind,
    roundIndex: row.round_index === null || row.round_index === undefined ? null : Number(row.round_index),
    roundLabel: row.round_label === null || row.round_label === undefined ? null : String(row.round_label),
    finalScore: row.final_score === null || row.final_score === undefined ? null : Number(row.final_score),
    roundsWon: row.rounds_won === null || row.rounds_won === undefined ? null : Number(row.rounds_won),
    roundsLost: row.rounds_lost === null || row.rounds_lost === undefined ? null : Number(row.rounds_lost),
    durationSeconds: row.duration_seconds === null || row.duration_seconds === undefined ? null : Number(row.duration_seconds),
    certification: row.certification === true,
    source: row.source === 'manual' ? 'manual' : 'player',
    createdAt: String(row.created_at ?? ''),
  };
}

/** The room's newest event per player (the room_live view), newest first. */
export async function fetchRoomEvents(room: string): Promise<CloudResult<RoomEventRow[]>> {
  const db = await getClient();
  if (!db) return { ok: false, offline: true };
  try {
    const { data, error } = await db
      .from('room_live')
      .select('*')
      .eq('room', room)
      .order('created_at', { ascending: false })
      .limit(50);
    if (isCloudUnavailableError(error)) return { ok: false, offline: true };
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data ?? []).map(toRoomEventRow) };
  } catch {
    return { ok: false, offline: true };
  }
}

/* ============================================================================
 * AGGREGATION (pure, unit-tested): fetched view rows + the board's local
 * manual entries + the local "clear this screen" timestamp → activity rows.
 * ========================================================================== */

/** Milliseconds since epoch of a row's createdAt (0 when unparseable). */
function eventTime(createdAt: string): number {
  const t = Date.parse(createdAt);
  return Number.isNaN(t) ? 0 : t;
}

/**
 * Collapse events into one row per player: a FINISH always beats progress
 * (greenhouse rule), otherwise the newest event wins; result sorted newest
 * first. `clearedAt` hides older rows on this screen only (local, never a
 * server delete).
 */
export function aggregateRoomActivity(
  events: RoomEventRow[],
  clearedAt: number,
): RoomActivityRow[] {
  const byCode = new Map<string, RoomEventRow>();
  for (const event of events) {
    if (!event.playerCode) continue;
    if (clearedAt > 0 && eventTime(event.createdAt) <= clearedAt) continue;
    const prev = byCode.get(event.playerCode);
    if (!prev) {
      byCode.set(event.playerCode, event);
      continue;
    }
    const eventFinished = event.kind === 'finished';
    const prevFinished = prev.kind === 'finished';
    if (eventFinished && !prevFinished) byCode.set(event.playerCode, event);
    else if (eventFinished === prevFinished && event.createdAt > prev.createdAt) {
      byCode.set(event.playerCode, event);
    }
  }
  return [...byCode.values()]
    .map((event) => ({
      playerCode: event.playerCode,
      playerName: event.playerName,
      playing: event.kind === 'progress',
      roundLabel: event.roundLabel,
      finalScore: event.finalScore,
      roundsWon: event.roundsWon,
      roundsLost: event.roundsLost,
      durationSeconds: event.durationSeconds,
      certification: event.certification,
      manual: event.source === 'manual',
      createdAt: event.createdAt,
    }))
    .sort((a, b) => eventTime(b.createdAt) - eventTime(a.createdAt));
}

/* ============================================================================
 * MANUAL RESULT-CODE ENTRIES (the greenhouse's "Add a result code" form):
 * decoded locally, kept in a per-room localStorage list (the greenhouse's
 * sdl-runs3 pattern), INSERTed fire-and-forget so other screens see them too.
 * ========================================================================== */

function manualKey(room: string): string {
  return `benchbake-room-manual:${room}`;
}

export function readManualEntries(room: string): RoomEventRow[] {
  try {
    const raw = localStorage.getItem(manualKey(room));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e): e is RoomEventRow =>
      typeof e === 'object' && e !== null && typeof (e as RoomEventRow).playerCode === 'string',
    );
  } catch {
    return [];
  }
}

function saveManualEntries(room: string, entries: RoomEventRow[]): void {
  try {
    localStorage.setItem(manualKey(room), JSON.stringify(entries.slice(-100)));
  } catch {
    // localStorage unavailable: the entry still shows for this page load.
  }
}

/** Local "clear this screen" timestamp (greenhouse sdl-cleared-at pattern). */
function clearedKey(room: string): string {
  return `benchbake-room-cleared:${room}`;
}

export function readClearedAt(room: string): number {
  try {
    return Number(localStorage.getItem(clearedKey(room))) || 0;
  } catch {
    return 0;
  }
}

/**
 * Validate + decode a manually typed result code. Returns an error message
 * for the inline form message, or null on success (and appends the entry).
 * The optional name follows the M07 board-name rules (2–20 chars).
 */
export function addManualResultCode(
  room: string,
  nameInput: string,
  codeInput: string,
): string | null {
  const decoded = decodeResultCode(codeInput);
  if (!decoded) return 'That code is not valid. Check for typos.';
  const name = nameInput.trim();
  if (name !== '' && !isValidName(name)) {
    return 'Names are 2–20 letters, numbers or . \' _ -';
  }
  const entry: RoomEventRow = {
    room,
    playerCode: decoded.code,
    playerName: name === '' ? null : name,
    kind: 'finished',
    roundIndex: null,
    roundLabel: null,
    finalScore: decoded.finalScore,
    roundsWon: decoded.roundsWon,
    roundsLost: decoded.roundsLost,
    durationSeconds: decoded.durationSeconds,
    certification: decoded.certification,
    source: 'manual',
    createdAt: new Date().toISOString(),
  };
  saveManualEntries(room, [...readManualEntries(room), entry]);
  // Fire-and-forget: when it lands, the polled view carries the same row and
  // the aggregation's per-player collapse dedupes it (single try, no queue —
  // the local copy already shows it; the greenhouse behaves the same).
  void insertManualEntry(entry);
  return null;
}

/** Single INSERT attempt for a manual entry. Never throws, never retried. */
async function insertManualEntry(entry: RoomEventRow): Promise<void> {
  const db = await getClient();
  if (!db) return; // offline: the local copy still shows the row
  try {
    await db.from('room_events').insert({
      room: entry.room,
      player_code: entry.playerCode,
      player_name: entry.playerName,
      kind: 'finished',
      round_index: null,
      round_label: null,
      final_score: entry.finalScore,
      rounds_won: entry.roundsWon,
      rounds_lost: entry.roundsLost,
      duration_seconds: entry.durationSeconds,
      certification: entry.certification,
      source: 'manual',
    });
  } catch {
    // Offline: the local copy still shows the row (greenhouse saveLocal).
  }
}

/* ============================================================================
 * REACT WIRING: useRoomActivity — the room board's fetch/poll host hook.
 * RoomBoard (components) uses it; scenes stay network-free (the hook wraps
 * this service, the M07 "the shell owns the network" rule kept at the host
 * level). Polls only while enabled — a student who never opens the board
 * tab generates no requests.
 * ========================================================================== */

export interface RoomActivityState {
  status: RoomBoardStatus;
  rows: RoomActivityRow[];
  /** A poll failed while rows were shown — stale note + keep the rows. */
  stale: boolean;
}

export function useRoomActivity(
  room: string | null,
  options: { pollMs?: number; enabled?: boolean } = {},
): RoomActivityState & {
  cleared: boolean;
  retry: () => void;
  addResultCode: (name: string, code: string) => string | null;
  clearScreen: () => void;
} {
  const { pollMs = 10000, enabled = true } = options;
  const [fetched, setFetched] = useState<RoomEventRow[]>([]);
  const [status, setStatus] = useState<RoomBoardStatus>('loading');
  const [stale, setStale] = useState(false);
  const [manual, setManual] = useState<RoomEventRow[]>(() => (room ? readManualEntries(room) : []));
  const [clearedAt, setClearedAt] = useState<number>(() => (room ? readClearedAt(room) : 0));
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!room || !enabled) return;
    let alive = true;
    const load = async (initial: boolean) => {
      const res = await fetchRoomEvents(room);
      if (!alive) return;
      if (!res.ok) {
        if (initial) {
          setStatus('offline' in res ? 'offline' : 'error');
          setFetched([]);
          setStale(false);
        } else {
          setStale(true); // keep showing the last rows (greenhouse behavior)
        }
        return;
      }
      setFetched(res.data);
      setStale(false);
      setStatus('ready');
    };
    void load(true);
    const id = setInterval(() => void load(false), pollMs);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [room, enabled, pollMs, reloadTick]);

  const rows = useMemo(
    () => (room ? aggregateRoomActivity([...fetched, ...manual], clearedAt) : []),
    [room, fetched, manual, clearedAt],
  );

  const retry = useCallback(() => {
    setStatus('loading');
    setStale(false);
    setReloadTick((t) => t + 1);
  }, []);

  const addResultCode = useCallback(
    (name: string, code: string): string | null => {
      if (!room) return 'No room on this link.';
      const error = addManualResultCode(room, name, code);
      if (error !== null) return error;
      setManual(readManualEntries(room));
      return null;
    },
    [room],
  );

  const clearScreen = useCallback(() => {
    if (!room) return;
    const now = Date.now();
    try {
      localStorage.setItem(clearedKey(room), String(now));
    } catch {
      // In-memory only then — still clears this screen for this page load.
    }
    setClearedAt(now);
  }, [room]);

  return { status, rows, stale, cleared: clearedAt > 0, retry, addResultCode, clearScreen };
}

/** Test hook: reset all queue/status state. */
export function resetRoomServiceForTest(): void {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  pending.clear();
  onlineHookInstalled = false;
  finishStatus = 'idle';
  finishListeners.clear();
}
