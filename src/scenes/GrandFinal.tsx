import { useGame } from '../game/store';
import { KITCHENS } from '../game/franchise';
import { CERTIFICATION_THRESHOLDS } from '../game/certification';
import { OverlapMap } from '../components/OverlapMap';
import { CertifiedStamp } from '../components/CertifiedStamp';
import { CommentCard } from '../components/CommentCard';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';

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
 * GrandFinal — Phase 2's conclusion (M09 scope 5), reachable only through
 * the certification stamp: the recipe enters the national cookbook, written
 * so that every kitchen can bake it. The scores and the overlap map are
 * shown one last time — certification, not raw deliciousness, was the
 * currency of Part 2 (PHASE2.md).
 */
export function GrandFinal() {
  const { state, dispatch } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;

  // The certified comparison: the last iteration earned the stamp.
  const last = franchise.results[franchise.results.length - 1];
  const b = franchise.playerBatter;

  return (
    <div data-testid="grand-final" style={STAGE_STYLE}>
      <h1 style={{ margin: 0, fontSize: 22 }}>The national cookbook</h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14, textAlign: 'center' }}>
        Four kitchens, four ovens, four sets of habits — and every tray came
        back the same. Your recipe is no longer a lucky tray: it is a recipe
        anyone can bake.
      </p>

      <CertifiedStamp />

      {last?.reproducibility !== undefined && (
        <Panel title="What the maps said">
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
            <li>
              🗺️ Reproducibility <strong>{last.reproducibility}</strong> (over{' '}
              {CERTIFICATION_THRESHOLDS.reproducibility}) — the four kitchens' maps match each
              other, piece by piece.
            </li>
            <li>
              🏠 Fidelity <strong>{last.fidelity}</strong> (over{' '}
              {CERTIFICATION_THRESHOLDS.fidelity}) — their average tray matches yours.
            </li>
            <li>
              ⏱️ The franchise season took{' '}
              <strong>{Math.round(franchise.timeSpentSeconds)}s</strong> and{' '}
              {franchise.results.length} card round{franchise.results.length > 1 ? 's' : ''}.
            </li>
          </ul>
          <div style={{ marginTop: 12, width: '100%', maxWidth: 360 }}>
            <OverlapMap
              trays={[
                franchise.playerTray,
                ...KITCHENS.map((p) => last.runs[p.id].tray!),
              ]}
              label="The five maps overlaid: average score per piece"
            />
          </div>
        </Panel>
      )}

      <Panel title="Your recipe, as it enters the book">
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

      <CommentCard title="From the jury">
        “One kitchen, one day, one jury — that was never the whole test. Four
        kitchens, same brownie: THAT is a result. Congratulations.”
      </CommentCard>

      <ChunkyButton
        testId="grand-final-restart"
        onClick={() => dispatch({ type: 'restartCampaign' })}
      >
        Bake a new campaign
      </ChunkyButton>
    </div>
  );
}
