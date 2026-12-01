/**
 * BenchBake — guided tour data (M14, "the greenhouse standard").
 *
 * Pure data + one pure parser — no JSX, no DOM, no React (src/game/ is
 * JSX-free). The overlay component lives in src/components/GuidedTour.tsx;
 * the shells decide WHEN a tour opens (fresh visit / replay request) — this
 * module only says WHAT the steps are and HOW the `?tour=off` dev switch
 * parses, so both are unit-testable.
 *
 * Greenhouse rules the owner asked for (benchmark: self-driving-greenhouse):
 *   - the tour walks the REAL scenes (the shells navigate on step change),
 *   - short sentences, plain words, warm bakery voice (DESIGN.md),
 *   - full tour on the first visit; later phases get a short delta tour
 *     ("only the new features in Round 2").
 *
 * Each step spotlights one element via its `data-tour` attribute (the value
 * in `target`) and explains it in one or two short sentences. A step with
 * `scene: null` stays on the current scene.
 */

/** One guided-tour step. Pure data — serializable, testable. */
export interface TourStep {
  /**
   * Scene to show this step over (GameShell tab name, e.g. 'Test Oven').
   * null = stay on the current scene (steps whose target is already visible,
   * and the whole franchise delta tour — its stages change by buttons only).
   */
  scene: string | null;
  /** The `data-tour` attribute value of the element to spotlight. */
  target: string;
  /** Step title — short, friendly. */
  title: string;
  /** The teaching content: 1–3 SHORT sentences, plain words. */
  body: string;
}

/**
 * The Phase 1 full tour — shown once on a fresh visit (no save flag).
 * Teaching contract (M14 checklist): after reading these steps alone, a
 * reader who has never seen the game can say what each oven does.
 */
export const PHASE1_TOUR: TourStep[] = [
  {
    scene: 'Bakery',
    target: 'bakery-mix',
    title: 'Welcome to your bakery! 🧁',
    body: 'This is the Bakery. The four sliders mix your batter: chocolate for flavor, flour for structure, eggs to bind it together, butter for moisture. Small changes matter — the ovens are honest.',
  },
  {
    scene: 'Bakery',
    target: 'bakery-prep',
    title: 'Spread it evenly',
    body: 'Spreading evenness is how smoothly you fill the tray. High evenness bakes evenly. Patchy spreading bakes unevenly — and the bigger ovens will punish it.',
  },
  {
    scene: 'Test Oven',
    target: 'test-window',
    title: 'The Test Oven: cheap practice',
    body: 'It bakes one small piece in seconds and tells you exactly why it turned out this way. Use it to learn your mix — it costs the least time.',
  },
  {
    scene: 'Service Oven',
    target: 'service-window',
    title: 'The Service Oven: the real tray',
    body: 'This oven bakes a full tray — 3×3, nine pieces — under real kitchen stress. Set heat and fan, then peek through the window while it bakes. (Steam is the big oven’s knob.) It costs more time than the Test Oven.',
  },
  {
    scene: 'Competition Kitchen',
    target: 'competition-dials',
    title: 'The Competition Kitchen: blind and official',
    body: 'The big oven has no gauges and no window — you set it, you wait. Only this tray counts when the jury judges the final. It costs the most time, so commit.',
  },
  {
    scene: 'Tasting Map',
    target: 'tasting-map',
    title: 'The Tasting Map: your report card',
    body: 'Every tray is cut into pieces — 25 in the big oven, 9 in the Service Oven — and each piece gets a score. Warm colors struggled, green pieces shone. Tap a piece to read why it baked that way.',
  },
  {
    scene: null,
    target: 'hint-bar',
    title: "When time's up, the jury tastes",
    body: 'When the round clock in the top right runs out, the jury scores your official tray and leaves notes for your next mix. Ever unsure what to do next? The hint right here tells you. That is everything — happy baking! 🧑‍🍳',
  },
];

/**
 * The Phase 2 delta tour — shown once when the franchise unlocks (the
 * greenhouse "only the new features" pattern; the M14 spec allows 2–3
 * steps). Runs over the handover scene; nothing here needs navigation.
 */
export const FRANCHISE_TOUR: TourStep[] = [
  {
    scene: null,
    target: 'handover-recipe',
    title: 'Your recipe travels',
    body: 'Four franchise kitchens will now bake YOUR winning recipe — each in its own kitchen, with its own ovens and its own habits.',
  },
  {
    scene: null,
    target: 'handover-cards',
    title: 'You write instruction cards',
    body: 'For each kitchen you write one card: what to follow exactly, and what they may decide themselves. Clear cards bake trays that match yours.',
  },
  {
    scene: null,
    target: 'handover-cert',
    title: 'Match all four maps to get certified',
    body: 'When every kitchen’s tray matches yours piece by piece, your recipe earns the certified stamp. The season allows three rounds of cards.',
  },
];

/**
 * Pure parser for the `?tour=off` URL parameter — the deterministic way for
 * the e2e harness (and any teacher who wants a quiet classroom) to dismiss
 * the tour. Mirrors parseTurboFactor in store.ts: absent/anything-but-'off'
 * means the tour behaves normally.
 */
export function parseTourDisabled(search: string): boolean {
  return new URLSearchParams(search).get('tour') === 'off';
}

/** The live `?tour=off` switch, read once per call (DOM-guarded). */
export function isTourDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  return parseTourDisabled(window.location.search);
}

/** The aria-live announcement for a step change ("Step 2 of 7. …"). */
export function stepAnnouncement(step: TourStep, index: number, total: number): string {
  return `Step ${index + 1} of ${total}. ${step.title}. ${step.body}`;
}
