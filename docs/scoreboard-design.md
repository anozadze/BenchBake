# Scoreboard design (M07 groundwork)

Groundwork for [M07 — Global scoreboard](roadmap/M07-global-scoreboard.md). This doc fixes the board scene's UI sketch (per STYLE.md), the (on-paper) service-module interface, and how score integrity relates to the continue code. No game code is written here; the schema lives in `supabase/migrations/20261129_scores.sql`, owner setup in [supabase-setup.md](supabase-setup.md).

## 1. Score entry rules (what counts as a run)

- **One submission per finished campaign.** A row is written only when the campaign reaches `campaignEnd` (won or lost). Nothing is written mid-run, on failure-state exits, or on restart.
- **`final_score`** = the final round's official jury score, 0–100 (the mean of the official Competition tray; the same number the Jury stage shows, win bar `FINAL_WIN_MEAN = 70`).
- **`rounds_won` / `rounds_lost`** = across the campaign's 3 rounds, how many ended with a jury score at/above the win bar (70) vs. below it. The win bar is applied uniformly to qualifiers too — simplest sensible rule; the M07 session may refine it.
- **`duration_seconds`** = deterministic oven-budget time consumed across the campaign (sum of run costs; ≤ 330 in practice). NOT wall-clock — wall time rewards slow readers and breaks the game's "time is the only currency" story.
- **`name`** = optional display name; `null` renders as "Anonymous baker".
- **Replays** insert a new row; the board shows each code's best. So a replay "updates the player's own best" on the board exactly when it actually beats it — losing scores never dethrone a player (M07 acceptance item 1, satisfied at display level; see §4).

## 2. Board scene — UI sketch (per STYLE.md, binding)

**How it's reached.** Two entries, both through the existing shell chrome:

1. A **Scoreboard tab** among the rounded `SceneTabs` under the top bar (same chrome as Bakery/Ovens/Map/Jury — the board is a scene, not a modal; owner layout decision: scene-based full screens, never one dashboard).
2. From the **campaign-end screen**, a primary `ChunkyButton` "See the scoreboard" — the natural post-run moment. From there, back to the shell tabs.

**Layout (phone-first).** One centered column, max-width 1280px on desktop, no left/right panels — the board is a list, not a three-panel scene:

```
┌──────────────────────────────────────┐
│ TopBar (wordmark · context · timer)  │
│ [Bakery][Ovens][Map][Jury][Board]    │  ← active tab merges with bg
│                                      │
│  🏆 The Board          (Baloo 2, 20px, --choc)        │
│  ┌────────────────────────────────┐  │
│  │ 1  Flora      BAKE-7F3K        │  │  Panel card, radius 16–20px,
│  │    88  ·  3 rounds won         │  │  soft offset shadow (§2)
│  ├────────────────────────────────┤  │
│  │ 2  Anonymous   BAKE-9QP2       │  │
│  │    74  ·  1 round won          │  │
│  ├────────────────────────────────┤  │
│  │ 7  YOU         BAKE-4A2C       │  │  ← own row: 3px --choc outline
│  │    71  ·  2 rounds won         │  │    (same language as a selected
│  └────────────────────────────────┘  │    map cell, §5)
│  [ Play again ]      [ Back ]        │  ChunkyButton primary/ghost
└──────────────────────────────────────┘
```

**What a row shows:** rank number (Baloo 2), display name (or "Anonymous baker" in `--cocoa`), the player's own code small in `--tan` (identity is the point — a classroom reads codes aloud), big final score (Baloo 2, `--accent-dark` for text-on-light per §9), a rounds-won chip (same chip language as the shell's round-event line), duration in `mm:ss` as secondary text. No new colors, fonts or components: rows are `Panel` cards / `--panel-soft` zebra fills, everything from the §7 inventory.

**States:**

- **Loading:** 3–5 skeleton rows in `--panel-soft`, no spinner; ≤ 400ms fade-in per §6.
- **Empty:** one warm panel — "No brownies on the board yet. Finish a bake and claim the top!" + a ghost button to the Bakery. Friendly, never a dead end.
- **Error / offline:** one warm panel — "The board is out of reach right now (offline?)" + a retry `ChunkyButton`. The game stays fully playable; the board is read-only decoration, never a blocker.
- **Own row not on the board yet** (no finished campaign): board renders normally; the "you" highlight simply doesn't appear, and the campaign-end CTA is the nudge.
- **Motion:** rows pop in top-down with the sanctioned 30–50ms stagger (§6); own-row outline appears with a 200ms fade. Nothing else moves.

**Name setup (spec scope 2):** a small one-time step on the campaign-end / first-save flow: one text input (2–20 chars, client-side character whitelist, e.g. letters, digits, spaces, `' - _ .`), a preview line showing how the row will read ("You'll appear as **Flora** · BAKE-7F3K"), and a visible "Stay anonymous" ghost option that simply skips the name. The code — not the name — is the identity; entering a code anywhere always resolves to that player.

## 3. Client service interface (on paper only — for the M07 session)

Location: `src/game/scoreService.ts`, a sibling of `saveService.ts` (same shape, same rules: **scenes never touch the network** — the shell/store calls this). Supabase client created lazily from `import.meta.env.VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`; absent env ⇒ everything returns `{ ok: false, offline: true }` and the game stays fully playable.

```ts
type CloudResult<T> =
  | { ok: true; data: T }
  | { ok: false; offline: true }     // no env config, or network failed
  | { ok: false; error: string };    // e.g. constraint violation after retries

interface ScoreEntry {           // what the store assembles at campaignEnd
  code: string;                  // canonical 4 chars (the identity)
  name: string | null;           // optional display name
  finalScore: number;            // 0–100, final jury score
  roundsWon: number;             // 0–3
  roundsLost: number;            // 0–3
  durationSeconds: number;       // oven-budget seconds consumed
}

interface ScoreRow extends ScoreEntry {
  certification: boolean;        // reserved, false until M09
  createdAt: string;             // server timestamp, display only
}

interface ScoreService {
  submitCampaignScore(entry: ScoreEntry): Promise<CloudResult<null>>;
  fetchTop(n: number): Promise<CloudResult<ScoreRow[]>>;          // from `scoreboard` view
  fetchOwnRow(code: string): Promise<CloudResult<ScoreRow | null>>;
}
```

Behavior contract for the M07 session:

- **Submit is fire-and-forget at `campaignEnd`.** One row per finished campaign, INSERT-only (`on conflict` is not applicable — no unique constraint on `code`). It must never block or delay the campaign-end screen: fire it, render the screen, and let the board scene fetch fresh data when opened.
- **Offline-tolerant, saveService-style.** On `{ ok: false, offline: true }`, keep the newest pending entry **per code** in memory (older pending entries for the same code are worthless — the board keeps the best row anyway, and only the newest run's context matters) and retry with backoff (≈ 2s → 8s → 30s, capped) plus once on the `online` event. Cap retries per session. If the tab closes first, the score is simply not posted — no localStorage queue; a lost submission at classroom scale is acceptable, and the campaign result is still in the save (the M07 session may later add a "repost last result" affordance; not groundwork).
- **Fetch = read the `scoreboard` view.** `fetchTop(n)` selects the first n rows ordered by `final_score desc, created_at asc` (the view already dedupes to best-per-code). `fetchOwnRow(code)` selects the view row whose `code` matches, used to highlight the player's row and to answer "did my replay beat my best?".
- **Board scene fetches on open**, not on a timer. No polling, no subscriptions — a classroom doesn't need live scores, and the free tier prefers quiet.
- **Privacy:** the payload carries exactly name + code + scores (M07 acceptance item 4). Nothing else — no email, no device id, no timestamps the player didn't already reveal by playing.

## 4. Score integrity & the continue code

The continue code **doubles as the player's identity** (owner decision, ROADMAP): there are no accounts, so "who am I on the board" = "which code do I hold". Consequences, deliberately accepted:

- **Submission requires only a code.** The DB cannot verify a campaign happened — anyone with the public anon key can POST rows with arbitrary scores and made-up codes. Made-up codes are harmless-ish: they just create fresh anonymous identities (the M06 threat model again). The check constraints (0–100, 0–3 rounds, name length) bound the *shape* of abuse, not its existence.
- **Append-only is the integrity anchor.** With anon UPDATE allowed (as `saves` has), anyone could rewrite *any* existing board row — one request rewrites the whole board, and classroom trust evaporates. INSERT-only means the worst an abuser can do is **add** noise; real scores are never edited or erased. This is why `scores` gets no anon UPDATE/DELETE where `saves` does: a private save is protected by its unguessable code, but a **public** leaderboard's rows are readable, copyable targets — the same `using/check (true)` grant would hand the board to anyone.
- **Impersonation is bounded by code entropy.** Posting a fake *higher* score under someone's code requires knowing it: ≈ 1 in 10⁴ blind guess at N = 100 active players (20-bit space, [continue-code-design.md](continue-code-design.md) §2). And the victim's real best is never destroyed — a dashboard cleanup removes the fake row. Full-table name visibility is bounded by the same math plus the no-personal-data rule.
- **The board's best-per-code view is itself an integrity feature:** duplicate/filler rows collapse into one entry per identity, so spam only pollutes, never multiplies.
- **Accepted tradeoff (logged in DECISIONS.md):** no captcha, no server-side run validation, no rate limits beyond the check constraints — disproportionate for ~100 students. Revisit only if abuse appears (cheap upgrades then: Supabase Edge Function with rate limiting in front of inserts, or a honeypot field).
