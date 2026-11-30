/**
 * BenchBake — the jury (M05).
 *
 * Pure jury commentary: turns a tray's own diagnostics and the sim's fixed
 * comment vocabulary into short, characterful, diagnostic jury lines. No
 * science terms (AGENT.md tone rules) — the jury is a kind judge, not an
 * examiner (STYLE.md §1). Deterministic: same tray → same verdict.
 *
 * No React/DOM imports — consumable by the store (round end) and the Jury scene.
 */

import { CELL_COMMENTS, type Tray } from './simulation';
import { FINAL_WIN_MEAN } from './rounds';

/** One jury line, with how many pieces earned it. */
export interface JuryComment {
  text: string;
  count: number;
}

/** The complete jury verdict for one tray. */
export interface JuryVerdict {
  /**
   * The jury's score: the tray's mean over baked cells, 0 when nothing was
   * baked (an empty table scores 0 — the jury tastes only warm air).
   */
  score: number;
  /** One-line overall verdict. */
  headline: string;
  /** Characterful per-flaw/per-praise lines, most important first. */
  comments: JuryComment[];
  /** Whether this tray passes the jury's bar (the final's win line). */
  passed: boolean;
}

/**
 * Jury phrasing for every comment in the sim's fixed vocabulary. Keys MUST
 * stay in sync with CELL_COMMENTS — a missing key would drop a flaw silently.
 * Multiple phrasings per flaw; picked deterministically by the count so the
 * same tray always gets the same line.
 */
const JURY_LINES: Record<string, [string, string]> = {
  [CELL_COMMENTS.rawCenter]: [
    'The middle is still wet batter, dear.',
    'Raw in the middle — it never got a chance to cook through.',
  ],
  [CELL_COMMENTS.burntEdge]: [
    'Edges burnt to a crisp — far too hot.',
    'These edges are toast. The oven ran away with them.',
  ],
  [CELL_COMMENTS.dryCrumb]: [
    'Dry as toast — where did the moisture go?',
    'Crumbly and dry. A shame, really.',
  ],
  [CELL_COMMENTS.soggyBase]: [
    'A soggy base — this one never got to breathe.',
    'Soggy underneath. Dense batter in wet air, I suspect.',
  ],
  [CELL_COMMENTS.fallsApart]: [
    'It falls apart the moment I touch it — where is the binding?',
    'The piece will not hold its shape. The crumb needs more to hold on to.',
  ],
  [CELL_COMMENTS.gooeyMiddle]: [
    'Lovely and gooey — just a touch underdone.',
    'Gooey in the middle. Almost wonderful.',
  ],
  [CELL_COMMENTS.crispEdge]: [
    'A nice crisp edge — well done.',
    'Crisp edges, just as they should be.',
  ],
  [CELL_COMMENTS.fudgyJustRight]: [
    'Fudgy and rich — exactly as promised.',
    'Now THAT is a fudgy brownie.',
  ],
  [CELL_COMMENTS.cakeyJustRight]: [
    'Light and cakey — a lovely crumb.',
    'Cakey, airy, polite. Very nice.',
  ],
  [CELL_COMMENTS.evenCrumb]: [
    'Evenly baked all through — care went into this.',
    'An even crumb edge to edge. Well spread!',
  ],
  [CELL_COMMENTS.perfectBite]: [
    'Perfect bite. No notes!',
    'The perfect bite. I shall remember this one.',
  ],
  [CELL_COMMENTS.offBalance]: [
    'The mix is off-balance — one flavor shouts over the rest.',
    'Something in the mix dominates. Rebalance it.',
  ],
};

/** Verdict headline + pass bar by mean score (thresholds at the bottom). */
const HEADLINE_GREAT_MIN = 85;
const HEADLINE_GOOD_MIN = 70;
const HEADLINE_HOPEFUL_MIN = 50;

/**
 * The jury's bar: the final-round win line, imported from rounds.ts so the
 * pass verdict and the campaign's win condition can never drift apart
 * (playtest-reviewer M05 finding 2).
 */
const PASS_BAR = FINAL_WIN_MEAN;

/** The verdict for a tray with nothing baked (or no tray at all). */
const EMPTY_TABLE_HEADLINE = 'You brought no tray — the jury tastes only warm air.';

/**
 * Score one tray the way the jury would. Pure: reads only the tray's
 * diagnostics, comments and visibility — no new science, no randomness.
 */
export function juryVerdict(tray: Tray | undefined): JuryVerdict {
  const d = tray?.diagnostics;
  if (!tray || !d || d.bakedCells === 0 || d.meanScore === null) {
    return {
      score: 0,
      headline: EMPTY_TABLE_HEADLINE,
      comments: [{ text: 'Next time, bake something and bring it out.', count: 1 }],
      passed: false,
    };
  }

  const score = Math.round(d.meanScore);
  const passed = score >= PASS_BAR;

  const headline =
    score >= HEADLINE_GREAT_MIN
      ? 'A tray to remember. The room glows.'
      : score >= HEADLINE_GOOD_MIN
        ? 'A good tray — the room nods along.'
        : score >= HEADLINE_HOPEFUL_MIN
          ? 'Promising… but the room wanted more.'
          : 'Oh dear. The room went very quiet.';

  // One characterful line per distinct comment, in the sim's own tray order,
  // most frequent first (deterministic tie-break: vocabulary order above).
  const counts = new Map<string, number>();
  for (const cell of tray.cells) {
    if (cell.score !== null && cell.comment) {
      counts.set(cell.comment, (counts.get(cell.comment) ?? 0) + 1);
    }
  }
  const comments: JuryComment[] = [...counts.entries()]
    .map(([comment, count]) => {
      const lines = JURY_LINES[comment] ?? [comment];
      // Deterministic pick: the first line for singles, the second when many
      // pieces share the same flaw (variety without randomness).
      const text = count > 2 ? lines[1] : lines[0];
      return { text, count };
    })
    .sort((a, b) => b.count - a.count);

  return { score, headline, comments, passed };
}
