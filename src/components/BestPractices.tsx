import { useGame } from '../game/store';
import { DRIFT_EPISODES } from '../game/driftEpisodes';
import { Panel } from './Panel';

/**
 * BestPractices — M10 scope 5: the season's earned best-practice rules on a
 * summary screen that stays available for the rest of Phase 2. Rendered on
 * the card editor (the hub the player returns to between comparisons), so a
 * rule earned in an episode stays visible for the rest of the season.
 *
 * A SKIPPED case is shown as not-yet-learned (its rule stays locked — the
 * lesson must be earned, not listed). Renders nothing until a first case has
 * been heard, so a first-season player's card editor is unchanged.
 */
export function BestPractices() {
  const { state } = useGame();
  const progress = state.franchise?.episode;
  if (!progress) return null;
  const heard = progress.solved.length + progress.dismissed.length;
  if (heard === 0) return null;

  return (
    <Panel title="Best practices — what the drift cases taught">
      <div style={{ display: 'grid', gap: 10 }}>
        {DRIFT_EPISODES.map((def) => {
          const solved = progress.solved.includes(def.id);
          const dismissed = progress.dismissed.includes(def.id);
          return (
            <div
              key={def.id}
              data-testid={`best-practice-${def.id}`}
              style={{
                /* §9 numeric audit: --good on --panel is 2.88:1 (< 3:1
                   non-text), so the border uses --cocoa (7.63:1) when earned
                   and --tan (3.34:1) when not; the ✓ + wording carry the
                   state (never color alone). */
                borderLeft: `4px solid ${solved ? 'var(--cocoa)' : 'var(--tan)'}`,
                paddingLeft: 12,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--choc)' }}>
                {solved ? '✓ ' : ''}
                {def.rule.title}
              </div>
              {solved ? (
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--cocoa)' }}>
                  {def.rule.body}
                </p>
              ) : (
                <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--cocoa)' }}>
                  {dismissed
                    ? 'Case skipped — this rule is still locked.'
                    : 'Case still open — solve it to learn this rule.'}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
