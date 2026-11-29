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
- [ ] Audio plays correctly on phone browsers (autoplay unlocked by first tap)
- [ ] Mute persists across sessions and devices via the save state
- [ ] No audio asset delays first load (lazy-loaded)
- [ ] Licenses recorded in `DECISIONS.md`
- [ ] `playtest-reviewer` plays a round with sound and verifies the mute path

## Session notes
Spawn `scene-builder`. Keep an audio module in `src/game/` or a thin service; scenes only request named cues.
