import { useGame } from '../game/store';
import { TastingMap } from '../components/TastingMap';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { CommentCard } from '../components/CommentCard';

const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 680,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
};

/**
 * FranchiseHandover — Phase 2 opens here (M08 scope 1, DESIGN.md transition):
 * the recipe card and the winning tasting map carry over EXACTLY as Phase 1
 * made them, the jury's closing line widens the goal, and the only new
 * mechanic — the instruction card — is announced. One Continue button.
 */
export function FranchiseHandover() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null; // unreachable: the shell only mounts this in Phase 2

  const b = franchise.playerBatter;

  return (
    <div data-testid="franchise-handover" style={STAGE_STYLE}>
      <h1 style={{ margin: 0, fontSize: 22 }}>The Franchise</h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14, textAlign: 'center' }}>
        Your winning recipe goes out into the world. Four bakeries will bake
        it in their own kitchens, with their own ovens and their own habits.
      </p>

      <Panel title="From the jury, on the way out">
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          “This is one kitchen, one day, one jury. Before this recipe enters
          the national cookbook, four other kitchens must be able to bake it
          just as well.”
        </p>
      </Panel>

      {/* data-tour targets: the M14 delta tour spotlights these three. */}
      <div data-tour="handover-recipe">
        <Panel title="Your recipe card — the one that won">
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 4,
              color: 'var(--cocoa)',
              fontSize: 14,
            }}
          >
            <li>🍫 {Math.round(b.chocolate)} parts chocolate</li>
            <li>🌾 {Math.round(b.flour)} parts flour</li>
            <li>🥚 {Math.round(b.eggs)} parts eggs</li>
            <li>🧈 {Math.round(b.butter)} parts butter</li>
            <li>🥄 spreading evenness {Math.round(b.evenness)}/100</li>
            <li>
              🔥 oven heat {Math.round(franchise.playerSettings.heat)} · steam{' '}
              {Math.round(franchise.playerSettings.humidity)} · fan{' '}
              {Math.round(franchise.playerSettings.fan)}
            </li>
          </ul>
        </Panel>
      </div>

      <Panel title="The tray they will be compared against">
        <div style={{ maxWidth: 300 }}>
          <TastingMap tray={franchise.playerTray} />
        </div>
      </Panel>

      <CommentCard title="One new tool for you">
        Instruction cards: you tell each kitchen exactly which steps to follow
        and which freedoms to allow. Then their trays tell the story.
      </CommentCard>

      <div data-tour="handover-cert">
        <CommentCard title="What certification takes">
          When the kitchens' maps match each other AND your tray, piece by
          piece, your recipe earns the certified stamp and enters the national
          cookbook. Three rounds of cards is all the season allows.
        </CommentCard>
      </div>

      {/* data-tour="handover-cards": the delta tour's step-2 spotlight. */}
      <div data-tour="handover-cards">
        <ChunkyButton
          testId="franchise-open-editor"
          onClick={() => dispatch({ type: 'openCardEditor' })}
        >
          Write the instruction cards →
        </ChunkyButton>
      </div>
    </div>
  );
}
