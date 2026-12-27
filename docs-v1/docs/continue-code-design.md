# Continue-code design (M06 groundwork)

Groundwork for [M06 — Save/resume & continue code](roadmap/M06-save-continue-code.md). This doc fixes the code format, the generation/normalization rules, and the (on-paper) service-module interface for the future M06 session. No game code is written here.

## 1. Format

```
BAKE-7F3K      ← display form
   7F3K        ← stored form (the primary key, prefix stripped)
```

- Display form: `BAKE-` + 4 characters, one dash, always uppercase.
- Stored form: the 4 characters only. The `BAKE-` prefix is **display-only decoration** — it contributes zero entropy and is never stored or typed as significant. The Supabase primary key is the 4 chars, so the DB check constraint stays simple.
- Only 4 characters follow the prefix, never confused with other UI codes.

## 2. Alphabet and unguessability

Alphabet: **Crockford Base32** — `0123456789ABCDEFGHJKMNPQRSTVWXYZ` (32 symbols; the letters I, L, O, U never appear).

Why this alphabet:

- 32 symbols = exactly 8 per 256 random bits, so one random byte maps to one symbol via `byte & 31` with **no modulo bias and no rejection sampling**.
- I/L/O/U are excluded from *generated* codes, and normalization (§4) maps look-alikes onto canonical symbols on entry, so `0/O` and `1/I/L` ambiguity is neutralized without losing the 32-symbol count.

Entropy math (spec checklist: "≥ 1 in 10⁶ per format"):

| Quantity | Value |
|---|---|
| Combinations | 32⁴ = **1,048,576** |
| Real entropy | 32⁴ = 2²⁰ = **exactly 20.0 bits** |
| Guess a *specific* live code | 1 in 1,048,576 ✓ (≥ 10⁶) |
| Guess *any* live code, N active | N / 1,048,576 — e.g. N = 100 (full classroom) → ≈ 1 in 10,486 |

4 characters meets the checklist exactly (1,048,576 ≥ 1,000,000) with the shortest human-friendly code. The real exposure is "guess any live code", which stays ≥ 1 in 10,000 at classroom scale (N ≤ 100) — and a hit only yields a stranger's brownie save, no personal data. If the owner ever wants headroom, the format extends by one character (32⁵ ≈ 3.4 × 10⁷) without changing anything else; not needed for the spec.

Generation collisions: with N existing codes, each generation collides with probability N/1,048,576 (≈ 0.1% at N = 1000). The unique primary key makes a collision a hard error — the client regenerates and retries (§5).

## 3. Generation algorithm

```ts
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function generateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  let code = '';
  for (const b of bytes) code += ALPHABET[b & 31];   // 256 = 8 × 32 → unbiased
  return code;                                        // e.g. "7F3K"
}
```

- `crypto.getRandomValues` (Web Crypto, available in all evergreen browsers, secure contexts). **No fallback**: if `crypto` is missing, cloud save is disabled rather than downgraded to `Math.random` — a guessable code would defeat the whole security model.
- Display to the player as `BAKE-` + code (e.g. `BAKE-7F3K`).

## 4. Normalization on entry

Player-typed input is canonicalized **before** validation or any network call:

1. Trim, uppercase, strip **all** dashes and spaces (`bake-7f 3k` → `7F3K`).
2. Map look-alikes onto canonical symbols: `O → 0`, `I → 1`, `L → 1`, `U → V` (these letters never occur in generated codes, so the mapping is unambiguous).
3. Validate against `^[0-9A-HJKMNP-TV-Z]{4}$`. Failure = inline "that code doesn't look right" message; never a network call.

The stored/queried code is always the canonical 4 chars, matching the DB check constraint.

## 5. Service module design (on paper only — for M06 to implement)

Location: `src/game/saveService.ts` (thin module; per the M06 spec's session note, **scenes never touch the network** — only the store/shell calls this). Supabase client is created lazily inside the module from `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; if either is absent, every cloud function returns `{ ok: false, offline: true }` and the game stays fully playable from local autosave (M06 scope item 5).

```ts
type SaveState = /* the serializable game state the store already holds */;

type CloudResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true }     // no env config, or network failed
  | { ok: false; error: string };    // e.g. code not found, conflict after retries

interface SaveService {
  generateCode(): string;                     // canonical 4 chars (§3)
  formatCode(code: string): string;           // "7F3K" → "BAKE-7F3K" (display)
  normalizeCode(input: string): string | null;// §4; null = invalid format

  saveGame(code: string, state: SaveState): Promise<CloudResult<null>>;  // upsert (LWW)
  loadGame(code: string): Promise<CloudResult<SaveState>>;               // select by code
}
```

Behavior contract for the M06 session:

- **Primary path is local.** The store autosaves the full state to `localStorage` on every meaningful state change, synchronously. Cloud save is secondary and debounced (e.g. after round end / scene transitions), fire-and-forget.
- **Last-write-wins per code.** Single-player, one human, deliberate cross-device resume: the newest committed upsert simply wins. `updated_at` (server-side trigger) exists for debugging, not for merge logic. Client never sends timestamps; it upserts the whole save.
- **Offline-tolerant retry.** On failure with `{ ok: false, offline: true }`, keep only the newest pending payload per code (drop superseded ones — LWW means older payloads are worthless) and retry with backoff (≈ 2s → 8s → 30s, capped) plus once on the `online` event. Cap retries per session; never block gameplay or navigation on a save.
- **Resume.** `loadGame` takes the normalized code, fetches the save, and the store hydrates from it. Because the simulation is deterministic pure functions over state data, the save JSON must contain the complete serializable state (including any seed data a tray carries) — resumed runs then produce identical future trays (M06 acceptance item).
- **Code generation on first save.** Generate once per campaign, keep it in state so it survives reloads; on a unique-violation error from `saveGame`, regenerate and retry once.
- **No delete** from the client; saves persist (dashboard cleanup only).

## 6. Schema

Defined by `supabase/migrations/20261129_saves.sql` (see also [supabase-setup.md](supabase-setup.md)): `saves(code text PK, save jsonb, created_at, updated_at)` + anon insert/select/update RLS policies. The RLS tradeoff (unguessable codes as the only protection; the public anon key can technically read/write all rows) is owner-accepted and logged in DECISIONS.md.
