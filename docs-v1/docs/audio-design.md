# BenchBake — Audio & SFX Design (M11 groundwork)

**Status:** groundwork (auxiliary Phase-2 session, 2026-11-29). Nothing in `src/` is wired yet — this document and `scripts/audio-gen.cjs` + `public/audio/` are the contract M11 implements.
**Tone law:** STYLE.md §1/§8 — cozy, soft, warm; **failure sounds are friendly-diagnostic, never red-alarm**. Sound is off by default with a top-bar toggle (STYLE.md §8); M11 persists the toggle in the save state (M11 spec scope 3).

## 1. Format & conventions (binding for M11)

| Property | Convention | Why |
|---|---|---|
| Sample rate | 48 000 Hz | Browser-native resample target; clean on phone + desktop |
| Bit depth / encoding | 16-bit PCM WAV (mono for SFX, stereo only if an ambient loop ever needs it) | Lossless, tiny decoder surface, zero dependencies in the generator; the whole set is < ~1.5 MB so OGG transcoding is **not** worth a second asset set |
| SFX length | ≤ 1.2 s; UI taps ≤ 0.25 s | Short = cozy; nothing overlaps the next beat of play |
| Envelopes | Soft attack 5–30 ms, exponential release; **no clicks at sample 0 or last sample** (envelope reaches 0) | STYLE: warm, never jarring |
| Pitch content | Sine/triangle partials around 220–880 Hz; noise only heavily low-passed (oven hiss) | Softness = limited top end |
| Loudness | Peak-normalized to ≈ −6 dBFS per file; SFX gain stages in §2 | One normalization pass, M11 never per-file-tweaks |
| Loop points | Ambient files loop seamlessly (integer number of waveform periods, fade-free junction — the generator guarantees the first and last sample match); SFX never loop | Ambient crossfades are M11's job; loop-ready files make that trivial |
| Autoplay | **No audio before first user interaction.** M11 unlocks the `AudioContext`/element playback on the first `pointerdown`/`keydown` (M11 spec scope 4, phone-safe) | Browser autoplay policy |
| Reduced audio | Respect the OS muted/reduced-media preference where detectable (`navigator.userActivation` gate + honor the persisted mute); the mute toggle wins over everything and defaults OFF (no sound) | STYLE.md §8 "off by default"; analogous to `prefers-reduced-motion` respect for motion |
| Loading | Lazy: files are fetched on first cue request, never on page load (M11 spec: no asset delays first load) | First-paint cost = 0 |
| License | All files are **synthesized by this repo's own script** (`scripts/audio-gen.cjs`) — no third-party assets, no license rows needed beyond "generated in-repo, public-domain-equivalent" (log once in DECISIONS.md at M11) | M11 spec: licenses recorded; self-generated sidesteps attribution entirely |

## 2. Sound inventory — event → file → character

Every file lives in `public/audio/<name>.wav`. Gain = suggested multiplier relative to the ≈ −6 dBFS peak (M11 wires these as constants in one module).

### Phase 1 — bakery & ovens

| Game event | File | Character / recipe | Gain |
|---|---|---|---|
| Slider thumb crosses a step / drag tick | `ui-tick.wav` | 8 ms sine blip, ~1 300 Hz, barely-there | 0.35 |
| Button press (ChunkyButton) | `ui-click.wav` | 25 ms warm triangle thock (~260 Hz + soft noise tap) | 0.6 |
| Bake started (oven door closes / preheat) | `oven-start.wav` | Low soft thump (~110 Hz sine, 80 ms) + 300 ms gentle filtered hiss swell | 0.7 |
| Bake finished / tray ready | `oven-ding.wav` | Two-note warm bell (E5→A5 sines with soft overtone), 0.7 s, friendly "ding" not an alarm | 0.8 |
| Oven door opens to retrieve | `oven-door.wav` | Short creak-free puff: lowpassed noise 150 ms + soft 180 Hz thud | 0.5 |
| Tray lands on the cooling rack | `tray-land.wav` | 120 ms soft double-thud (brownie weight, not ceramic clink) | 0.6 |
| Round timer enters last 2 min | `timer-warning.wav` | Two gentle low blips (~330 Hz), 0.4 s total — a nudge, not a siren; pairs with the STYLE §6 timer-pill pulse | 0.65 |
| Round time up ("Time's up" panel) | `times-up.wav` | Soft three-note descending phrase (A4–F4–D4), resolves warmly, 0.9 s | 0.7 |

### Jury & outcomes

| Game event | File | Character / recipe | Gain |
|---|---|---|---|
| Jury comment card slides in / map reveal (per stagger wave) | `jury-reveal.wav` | Single airy sine "plink" (~660 Hz, 150 ms) — plays once per reveal wave, not per cell (25 cells would be noise) | 0.45 |
| Jury final score reveal | `jury-score.wav` | Small ascending 3-note arpeggio, 0.6 s, neutral-warm (doesn't pre-judge win/loss) | 0.6 |
| Round won / campaign won | `win.wav` | Warm 4-note major-pentatonic rise with a soft triangle bass note, 1.2 s, cozy fanfare | 0.85 |
| Round lost (jury bar missed) | `loss.wav` | Gentle descending minor phrase, ends on a warm resolved note — sympathetic, not sad-trombone; 1.0 s | 0.7 |

### Failure-state insight stings (friendly-diagnostic)

Each of the three failure states gets its **own subtle sting** so the sound itself is diagnostic, but all three share the same warm, low-key grammar — no red-alarm anywhere.

| Game event | File | Character / recipe | Gain |
|---|---|---|---|
| "Test Oven Champion" insight screen | `insight-champion.wav` | Bright little flourish that *deflates* quickly (rising 3 notes → soft low landing), 0.9 s — "impressive in miniature…" | 0.7 |
| "Competition Gambler" insight screen | `insight-gambler.wav` | Ticking feel: two soft clock-tick taps + a low sighing tone, 1.0 s — time ran out | 0.7 |
| "Crowded Tray" insight screen | `insight-crowded.wav` | Slightly wobbly double-blip (detuned pair, ~5 Hz beat), 0.8 s — everything at once, uneven | 0.7 |

### Phase 2 — franchise, certification, drift

| Game event | File | Character / recipe | Gain |
|---|---|---|---|
| Instruction card written / sent to a kitchen | `card-sent.wav` | Paper "shff" (band-passed noise, 200 ms) + soft confirming blip | 0.5 |
| Franchise kitchen result map arrives | `map-arrives.wav` | Soft two-tone doorbell (C5–G4), 0.5 s | 0.55 |
| Drift episode: correct accusation | `drift-found.wav` | Little "aha" — major third blip pair with a sparkle tail, 0.8 s | 0.7 |
| Drift episode: wrong accusation | `drift-miss.wav` | Low soft "hm" — single muted tone with downward bend, 0.6 s; friendly-diagnostic, matches M10's non-dead-end copy | 0.6 |
| Best-practice rule unlocked | `rule-unlock.wav` | Warm chord bloom (3 sines, slow 0.3 s attack), 1.0 s | 0.6 |
| Certification stamp | `certify.wav` | Hearty two-hit stamp (soft thud + satisfying low thock), 0.5 s — the Phase-2 payoff sound | 0.8 |
| Grand final entered / campaign complete | `grand-final.wav` | Fuller 5-note warm fanfare, longest file (1.2 s) | 0.85 |

### Ambient loops (mood layers, crossfaded by M11)

| Mood / scene context | File | Character | Loop |
|---|---|---|---|
| Bakery calm (Bakery, Tasting Map, Test Oven — default scenes) | `ambient-bakery.wav` | Very quiet warm pad: soft C-major add9 drone (sines at C3/G3/E4/D5) with a slow 0.1 Hz amplitude sway, lowpassed hiss like a distant fridge/oven hum | seamless, 8 s |
| Tense qualifier (Service/Competition during qualifiers, stress rising) | `ambient-tense.wav` | Same pad a semitone darker (B-minor-ish), slightly faster sway, subtle pulse every 2 s — pressure without alarm | seamless, 8 s |
| Final / grand final | `ambient-final.wav` | Fuller chord (F–A–C–E warm stack) + faint shimmer partial, slowest sway — ceremony, not climax | seamless, 8 s |

Ambient gain is very low (≈ 0.15–0.25); M11 crossfades ≈ 1 s on scene change. All three are generated with exact-integer-period partials so the loop junction is sample-continuous.

## 3. M11 wiring contract (paper only — implement in M11)

One thin module, suggested `src/game/audio.ts` (or a `src/audio/` service — scene-builder must not call `Audio` directly either way):

```ts
type Cue = 'ui-tick' | 'ui-click' | 'oven-start' | 'oven-ding' | 'oven-door'
  | 'tray-land' | 'timer-warning' | 'times-up' | 'jury-reveal' | 'jury-score'
  | 'win' | 'loss' | 'insight-champion' | 'insight-gambler' | 'insight-crowded'
  | 'card-sent' | 'map-arrives' | 'drift-found' | 'drift-miss' | 'rule-unlock'
  | 'certify' | 'grand-final';
type AmbientMood = 'bakery' | 'tense' | 'final' | null;

playCue(cue: Cue): void;          // fire-and-forget, lazy-loads the file on first use
setAmbient(mood: AmbientMood): void; // crossfades loops; null = fade out
setMuted(muted: boolean): void;   // persisted in save state; default true (off)
unlock(): void;                   // called on first pointerdown/keydown; no-op before then
```

Rules for M11:
- **Scenes only request named cues.** No scene constructs audio objects, no per-scene gain hacks — gains live in the module's table (§2).
- One cue per user event; `jury-reveal` fires per reveal *wave*, not per cell.
- The mute toggle in the top bar (STYLE.md §8) drives `setMuted`; the value rides the existing save state so it persists across sessions and devices (M11 acceptance).
- `unlock()` must be attached before any `playCue` can sound; before unlock, cue calls are silently dropped (this satisfies phone autoplay policy).
- Ambient changes are idempotent (`setAmbient('bakery')` twice = no restart).

## 4. Regenerating the assets

```bash
node scripts/audio-gen.cjs
```

- No dependencies (Node builtins only). Overwrites `public/audio/*.wav` deterministically — every sample is computed from fixed constants, so re-runs are byte-identical (same spirit as the deterministic sim).
- Each file is a pure function of its recipe in the script; to retune a sound, edit its recipe block and re-run. The script also self-verifies every written file (re-reads the RIFF header and asserts format/rate/length).
- Committed files are the source of truth for the site; the script exists so they can be tweaked/regenerated without any audio tooling.

## 5. Deliberate choices (simplest-sensible, per the interview rule)

- **WAV over OGG/MP3:** total set ≈ 1.5 MB uncompressed — lazy-loaded, so it never touches first paint; transcoding would add tooling for no user-visible gain. Revisit only if the ambient loops grow beyond ~3 × 8 s stereo.
- **Sound off by default:** STYLE.md §8 predates M11's "sound on" option; the style guide wins (a first visit should never surprise with audio). The toggle state is remembered thereafter.
- **No music composition:** ambient = synthesized warm pads, not melodies — fits "never jarring" and avoids the M11 out-of-scope item (licensed music) entirely. If the owner later wants real music, the ambient slot swaps to licensed files without touching the contract above.
- **One sting per failure state** instead of a shared generic sting: the diagnostic-tone idea mirrors the game's "failure teaches" principle and costs three small files.

---

**M11 implementation note (2026-11-30):** this contract is now implemented verbatim as `src/game/audio.ts` — one thin module (`playCue`/`setAmbient`/`setMuted`/`unlock`, `Cue`/`AmbientMood` types, gains as the `CUE_GAINS` constants from §2, `AMBIENT_GAIN` 0.2, 1 s crossfades, lazy fetch+decode cache, unlock-on-first-pointerdown/keydown). The wiring map (which scene/event requests which cue) and the mood mapping are logged in DECISIONS.md's M11 rows; STYLE.md §8's M11 amendment records the top-bar toggle's shape. Sound is OFF by default (`soundOn: false` in the save) per STYLE.md §8.

**M11 follow-up (2026-11-30, owner request):** the §2 ambient pads (ambient-bakery/tense/final) were deleted and the ambient slot now plays ONE owner-provided licensed track — `public/audio/music.wav` ("Bakery Ragtime Stroll (Smoothed Lead)" by MentalReflection90, Google Flow Music; creator-granted royalty-free license, SynthID watermark intact — see `public/audio/MUSIC-CREDIT.txt` and DECISIONS.md). This is exactly the swap §5 anticipated ("the ambient slot swaps to licensed files without touching the contract"): the §3 module contract (`playCue`/`setAmbient`/`setMuted`/`unlock`) is unchanged; all moods resolve to the same file.
