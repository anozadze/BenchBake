import { useGame } from '../game/store';
import {
  KITCHENS,
  MAX_CARD_ITERATIONS,
  exactStepCount,
} from '../game/franchise';
import { CERTIFICATION_THRESHOLDS } from '../game/certification';
import { TastingMap } from '../components/TastingMap';
import { OverlapMap } from '../components/OverlapMap';
import { CertifiedStamp } from '../components/CertifiedStamp';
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

/** One big score with its plain-English meaning (the on-screen explanation). */
function ScoreNumber({
  label,
  hint,
  value,
  threshold,
  certified,
}: {
  label: string;
  hint: string;
  value: number;
  threshold: number;
  /** Once the stamp is earned it STICKS — a later, weaker round must not read "needs 70" beside it. */
  certified: boolean;
}) {
  const passes = value >= threshold;
  return (
    <div style={{ flex: '1 1 180px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 28,
            color: 'var(--accent-dark)', // large-text tier: 3.6:1 on cream ≥ 3:1 (§9)
          }}
        >
          {value}
        </span>
        <span
          style={{
            fontSize: 12,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            /* §9 numeric audit: --good as small text is ≈2.5:1 on cream —
               pass state is carried by the WORD, not the color. */
            color: passes || certified ? 'var(--choc)' : 'var(--cocoa)',
          }}
        >
          {passes ? 'over the line ✓' : certified ? 'stamp earned earlier ✓' : `needs ${threshold}`}
        </span>
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--choc)' }}>{label}</div>
      <div style={{ fontSize: 12, color: 'var(--cocoa)' }}>{hint}</div>
    </div>
  );
}

/**
 * FranchiseComparison — the map comparison screen with M09's scores: your
 * kitchen's map beside the four franchise maps, the five maps overlaid
 * (reproducibility made visible), and the two scores computed from the maps
 * alone. Both scores over the gate → the certification stamp and the way
 * to the grand final. After the season's third comparison without the
 * stamp: the honest ending — the recipe couldn't be franchised yet.
 */
export function FranchiseComparison() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  const last = franchise?.results[franchise.results.length - 1];
  if (!franchise || !last) return null; // the comparison only opens on a filed iteration

  const canRefine = franchise.iteration < MAX_CARD_ITERATIONS;
  const cardsLeft = MAX_CARD_ITERATIONS - franchise.iteration;
  const certified = state.certified;
  const repro = last.reproducibility ?? 0;
  const fidelity = last.fidelity ?? 0;
  const kitchenTrays = KITCHENS.map((p) => last.runs[p.id].tray!);
  const seasonOver = !canRefine;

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

      {/* M09: the scores, computed from these maps only. */}
      <Panel title="The scores">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <ScoreNumber
            label="Reproducibility"
            hint="How closely the four kitchens' maps match each other, piece by piece."
            value={repro}
            threshold={CERTIFICATION_THRESHOLDS.reproducibility}
            certified={certified}
          />
          <ScoreNumber
            label="Fidelity"
            hint="How closely their average tray matches yours, piece by piece."
            value={fidelity}
            threshold={CERTIFICATION_THRESHOLDS.fidelity}
            certified={certified}
          />
        </div>
        <div style={{ marginTop: 12, maxWidth: 360 }}>
          <OverlapMap
            trays={[franchise.playerTray, ...kitchenTrays]}
            label="The five maps overlaid: average score per piece"
          />
        </div>
        {!certified && (
          <p style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 13 }}>
            {repro < CERTIFICATION_THRESHOLDS.reproducibility
              ? 'The kitchens are not baking the same tray as each other yet — pin the steps they get wrong, and adjust the numbers for their ovens.'
              : 'They match each other, but not your tray — check which ingredients or steps they are still freestyling.'}
          </p>
        )}
      </Panel>

      {certified ? (
        <>
          <CertifiedStamp />
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <ChunkyButton
              testId="franchise-grand-final"
              onClick={() => dispatch({ type: 'goToGrandFinal' })}
            >
              To the grand final →
            </ChunkyButton>
          </div>
          {canRefine && (
            <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13, textAlign: 'center' }}>
              You certified with {cardsLeft} card round{cardsLeft > 1 ? 's' : ''} to spare — you could
              polish further, but the stamp is already yours.
            </p>
          )}
        </>
      ) : seasonOver ? (
        <Panel title="The season ends without the stamp">
          <p style={{ margin: '0 0 8px', color: 'var(--cocoa)', fontSize: 14 }}>
            Three rounds of instructions is all the season allowed, and the
            kitchens still could not all bake your tray. That is a real
            result, not a defeat:
          </p>
          <p style={{ margin: '0 0 12px', color: 'var(--cocoa)', fontSize: 14 }}>
            A recipe that only just won once — tuned to the edge, spread by
            luck — cannot be franchised. Go back, bake a brownie that is
            robust to other kitchens' ovens and habits, and bring THAT one.
          </p>
          <ChunkyButton
            testId="franchise-restart"
            onClick={() => dispatch({ type: 'restartCampaign' })}
          >
            Start a new campaign
          </ChunkyButton>
        </Panel>
      ) : (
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
      )}
    </div>
  );
}
