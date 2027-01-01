# FlowMusic tracks — scene mapping

Tracks generated in the Flow Music browser tab and downloaded into this folder.
Naming convention: `NN_<scene-slug>.mp3` — `NN` = scene number (00 = menu/title anchor),
so game code and agents can map file → scene without guessing.

All scenes 00–06 are mapped. Any NEW file that appears here afterwards is a variation or
re-render — assign it a scene explicitly before wiring it.

| File | Scene | Notes |
|---|---|---|
| `Cozy Bakery Rag.mp3` | 00 — menu / title (anchor, "Bakery Ragtime Stroll", ~1:47) | pre-existing; already wired in `src/game/audio.ts` — do not rename |
| `01_anticipation_baking-wait-jury-reveal.mp3` | 1 — Anticipation: baking wait & jury reveal (30 s loop, ~110 BPM) | downloaded 2026-12-29 15:52 |
| `02_reflective_insight-screen-season-end.mp3` | 2 — Reflective: insight screen & season end (30 s loop, ~80 BPM) | downloaded 2026-12-29 15:54 |
| `03_wandering_phase2-map.mp3` | 3 — Wandering: Phase 2 franchise map (30 s loop, ~120 BPM) | downloaded 2026-12-29 15:56 |
| `04_inquisitive_investigation-compare.mp3` | 4 — Inquisitive: investigation & tray comparison (30 s loop, ~128 BPM) | downloaded 2026-12-29 15:58 |
| `05_mysterious-evening_harbour-bakehouse-finale.mp3` | 5 — Mysterious evening: Harbour Bakehouse finale (30 s loop, ~84 BPM, minor) | downloaded 2026-12-29 16:03 |
| `06_celebratory_certified-ending.mp3` | 6 — Celebratory: certified ending (30 s loop, ~132 BPM, triumphant) | downloaded 2026-12-29 16:10 |
| `07_classroom-lecture.mp3` | 7 — Classroom lecture: RDE/GDE/MEA lessons & Phase-2 recap (30 s loop, ~96 BPM) | downloaded 2027-01-01 13:43 |

## Prompts used

Shared reference line (prepend to every variation):
"Same ragtime piano style and instrumentation as a classic bakery ragtime stroll ("Bakery Ragtime Stroll"), but..."

### 01 Anticipation — baking wait & jury reveal
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but with a
gentle building pulse: brushed snare and a rising left-hand stride pattern, light tension
under the melody, like something good is about to come out of the oven. Tempo ~110 BPM,
major key, warm. No vocals, no electric instruments. Seamless loop, 30 seconds, ending
exactly where it began."

### 02 Reflective — insight screen & season end
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but slower and
softer: ~80 BPM, sparse piano with a music-box melody on top, wistful but hopeful, like
quietly reading the lab notebook after a failed bake. Major key with a touch of
melancholy. No vocals. Seamless loop, 30 seconds, ending exactly where it began."

### 03 Wandering — Phase 2 franchise map
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but with a
slightly adventurous bounce: walking bass that struts upward, warm clarinet-like synth
doubling the melody an octave down, like exploring the neighbourhood on a free afternoon.
~120 BPM, major key, cheerful. No vocals. Seamless loop, 30 seconds, ending exactly
where it began."

### 04 Inquisitive — investigation & tray comparison
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but playful and
curious: strong syncopated off-beats, pizzicato-style plucked accents, like tiptoeing
through someone else's kitchen to find out what their oven does differently. ~128 BPM,
major key. No vocals. Seamless loop, 30 seconds, ending exactly where it began."

### 05 Mysterious evening — Harbour Bakehouse finale
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but in a minor
key at dusk by the harbour: low piano chords, a muted trumpet-like synth far in the
background, slow wave-like swells, mysterious and wondrous, never scary. ~84 BPM.
No vocals. Seamless loop, 30 seconds, ending exactly where it began."

### 06 Celebratory — certified ending
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but fuller and
triumphant: piano plus light horn-like synth stabs and a happy brush-drum swing, like
confetti in sound when the recipe is certified. ~132 BPM, major key, big finish.
No vocals. Seamless loop, 30 seconds, ending exactly where it began."

### 07 Classroom — lecture scenes (RDE / GDE / MEA lessons and Phase-2 recap)
"Instrumental ragtime piano, same style as a classic bakery ragtime stroll, but calm and
attentive, like a teacher explaining a diagram at the board: a steady, gentle oom-pah left
hand, a clear singing melody with a few soft 'aha' accents, warm and encouraging, never
rushed. ~96 BPM, major key. No vocals, no electric instruments. Seamless loop, 30 seconds,
ending exactly where it began."

## Wiring

Map scene → file in `src/game/audio.ts` (scene number matches the `NN_` prefix).
Pilot/menu title already wired to `Cozy Bakery Rag.mp3`.
