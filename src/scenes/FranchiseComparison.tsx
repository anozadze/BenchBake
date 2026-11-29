import { useGame } from '../game/store';
import {
  KITCHENS,
  MAX_CARD_ITERATIONS,
  exactStepCount,
} from '../game/franchise';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { PixelFromEmoji } from '../components/pixel';

const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 900,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

/** Your map and the four franchise maps share rows on wide screens. */
const MAP_GRID_STYLE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: 16,
  alignItems: 'start',
};

/**
 * FranchiseComparison — the map comparison screen (M08 scope 5): your
 * kitchen's map beside the four franchise maps, each with the kitchen's own
 * staff comments and its card's time cost. From here the player refines and
 * resends (up to the season's 3-card budget, ROADMAP.md pacing constraint).
 * Scoring/certification is M09 — the maps speak for themselves here.
 */
export function FranchiseComparison() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  const last = franchise?.results[franchise.results.length - 1];
  if (!franchise || !last) return null; // the comparison only opens on a filed iteration

  const canRefine = franchise.iteration < MAX_CARD_ITERATIONS;
  const cardsLeft = MAX_CARD_ITERATIONS - franchise.iteration;

  return (
    <div data-testid="franchise-comparison" style={STAGE_STYLE}>
      <h1 style={{ margin: 0, fontSize: 20 }}>
        Card round {last.index} — the maps come back
      </h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13 }}>
        Your tray beside theirs, same grid, same colors. Franchise time so
        far: <strong>{Math.round(franchise.timeSpentSeconds)}s</strong>.
      </p>

      <div style={MAP_GRID_STYLE}>
        <div data-testid="compare-player" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>🏠 Your kitchen</h3>
          <div style={{ maxWidth: 220 }}>
            {/* The comparison language: the player's tray, byte-identical rendering. */}
            <TastingMap tray={franchise.playerTray} />
          </div>
        </div>
        {KITCHENS.map((profile) => {
          const run = last.runs[profile.id];
          const exact = exactStepCount(last.cards[profile.id]);
          return (
            <div
              key={profile.id}
              data-testid={`compare-${profile.id}`}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>
                <PixelFromEmoji emoji={profile.emoji} size={20} /> {profile.name}
              </h3>
              <div style={{ maxWidth: 220 }}>
                <TastingMap tray={run.tray!} />
              </div>
              {run.comments.map((comment) => (
                <CommentCard key={comment}>{comment}</CommentCard>
              ))}
              <span style={{ color: 'var(--cocoa)', fontSize: 12 }}>
                {exact === 0 ? 'All freedoms allowed' : `${exact} exact step${exact > 1 ? 's' : ''}`}{' '}
                · baked in {run.durationSeconds}s
              </span>
            </div>
          );
        })}
      </div>

      {canRefine ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13, textAlign: 'center' }}>
            {cardsLeft === 1
              ? 'One round of cards left this season.'
              : `${cardsLeft} rounds of cards left this season.`}
          </p>
          <ChunkyButton
            testId="franchise-refine"
            onClick={() => dispatch({ type: 'refineCards' })}
          >
            Refine the cards &amp; resend →
          </ChunkyButton>
        </div>
      ) : (
        <Panel title="The season's cards are spent">
          <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
            Three rounds of instructions is all the season allowed. The
            kitchens bake on with the last cards they got — how their trays
            compare is now the story to read.
          </p>
        </Panel>
      )}
    </div>
  );
}
