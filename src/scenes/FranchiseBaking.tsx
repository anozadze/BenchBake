import { useGame } from '../game/store';
import { KITCHENS } from '../game/franchise';
import { Panel } from '../components/Panel';
import { PixelFromEmoji } from '../components/pixel';

/**
 * FranchiseBaking — the short parallel-bake stage between sending the cards
 * and the comparison (M08 scope 4). All four kitchens bake at once; the
 * shell's tick advances them and the store opens the comparison screen the
 * moment the last tray lands. Render-only.
 */
export function FranchiseBaking() {
  const { state } = useGame();
  const franchise = state.franchise;
  if (!franchise) return null;

  return (
    <div
      data-testid="franchise-baking"
      style={{
        maxWidth: 680,
        margin: '0 auto',
        padding: '24px 16px 40px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <h1 style={{ margin: 0, fontSize: 20 }}>The kitchens are baking…</h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13 }}>
        All four got your cards at once. Trays come back when they come back.
      </p>
      {KITCHENS.map((profile) => {
        const run = franchise.runs[profile.id];
        return (
          <Panel key={profile.id}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 16 }}>
                <PixelFromEmoji emoji={profile.emoji} size={20} /> {profile.name}
              </strong>
              <span
                style={{
                  color: 'var(--cocoa)',
                  fontSize: 13,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {run?.tray ? 'Tray on its way ✅' : `Baking… ${run?.secondsLeft ?? 0}s`}
              </span>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}
