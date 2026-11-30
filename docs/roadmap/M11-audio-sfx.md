# M11 — Audio & SFX

**Depends on:** M10 (all gameplay exists; audio last avoids rework)

## Goal
Ambient bakery music, oven/buzzer sounds, and jury reaction stings — with a persistent mute toggle.

## Scope
1. Ambient loop per mood (Bakery, tense qualifier, final); crossfades between scenes.
2. SFX set: oven timer, buzzer/ding, jury reaction stings, UI taps.
3. Mute toggle persisted in save state; default sensible (sound on, or per platform norm).
4. Mobile-safe autoplay handling (audio unlocks on first interaction).
5. Assets self-hosted, lightweight (no runtime network dependency beyond the site itself).

## Out of scope
Voice acting. Music composition from scratch — use appropriately licensed free assets, license noted in `DECISIONS.md`.

## Acceptance checklist
- [x] Audio plays correctly on phone browsers (autoplay unlocked by first tap) — `scripts/e2e/audio.mjs` (400×850): no AudioContext and zero audio fetches before the first interaction; a trusted first tap creates exactly one context and `resume()` reaches state `running`; cues then fetch + play. Unit: `src/game/audio.test.ts` (unlock gating, drop-before-unlock, drop-while-muted).
- [x] Mute persists across sessions and devices via the save state — `soundOn` (default **false** = OFF per STYLE.md §8, which overrides this spec's "sound on" option) rides `GameState`, `coerceGameState` coerces pre-M11 saves to false, `setSoundOn` action; e2e reload test: toggle state survives reload both ways; cross-device via the M06 save (same serialized state). Unit: store.test.ts "sound preference" block.
- [x] No audio asset delays first load (lazy-loaded) — WAVs are fetched + decoded on first cue request only, cached by name; e2e asserts zero `/audio/` fetches before the first interaction; ambient is not even fetched while muted. Unit: lazy-cache test in audio.test.ts.
- [x] Licenses recorded in `DECISIONS.md` — all 25 WAVs are synthesized in-repo by `scripts/audio-gen.cjs` (deterministic); no third-party assets, recorded as "generated in-repo, public-domain-equivalent" in the M11 DECISIONS rows. Unit test pins every cue name to an existing file in `public/audio/`.
- [x] `playtest-reviewer` plays a round with sound and verifies the mute path — reviewer round 2 verdict **PASS** (HEAD a5f6d0b): win campaign played with sound ON (every documented cue observed firing, ambient crossfades bakery→tense→final, zero console errors), gambler insight sting + times-up verified, mute drops all cues, reload persists `soundOn`, keyboard operation verified; toggle present and 44px on every screen incl. jury/insight/campaignEnd/board. Round-1 must-fixes (toggle on jury/insight/campaignEnd TopBars; ambient fetched while muted) fixed and re-verified with regression tests + e2e assertion.

## Session notes
Spawn `scene-builder`. Keep an audio module in `src/game/` or a thin service; scenes only request named cues.
