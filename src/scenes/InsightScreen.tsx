import { useGame } from '../game/store';
import { FAILURES, type FailureInfo, type FailureKind } from '../game/failures';
import { InsightCard } from '../components/InsightCard';
import { ChunkyButton } from '../components/ChunkyButton';
import { BakerFigure, useAvatar } from '../components/characters';
import { MAX_TIER, tierLabel } from '../game/profile';

/**
 * Defensive fallback: the shell only mounts this screen when the campaign
 * ended with a named FailureKind, so this content should never be seen — but
 * a missing/unknown outcome must not blank the player's screen.
 */
const FALLBACK_FAILURE: FailureInfo = {
  kind: 'crowdedTray', // only so the record is complete; never re-detected here
  title: 'A kitchen moment',
  emoji: '🧁',
  headline: 'Something did not go to plan — and that is fine.',
  whatHappened: 'The round ended in a way nobody planned. Every bake teaches something.',
  lessons: [
    'Use the cheap little oven to learn before the big ovens commit your time.',
    'The next campaign is a fresh start — the bakery is forgiving.',
  ],
};

/** Warm dim backdrop (STYLE.md §6): a soft chocolate tint over --bg. */
const BACKDROP_STYLE: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 20,
  padding: '24px 16px 40px',
  background:
    'linear-gradient(rgba(74, 44, 26, 0.14), rgba(74, 44, 26, 0.26))',
  animation: 'insight-dim 300ms ease both',
};

/**
 * InsightScreen — full-screen stage for campaign.stage === 'insight' (M05
 * scope 3). The shell mounts it with the TopBar above. STYLE.md §6: no
 * screen-shake, no harsh flash — a warm dim + the diagnostic InsightCard.
 * Reads the FailureKind from state.campaign.outcome.reason and dispatches
 * restartCampaign (game logic stays in src/game/).
 */
export function InsightScreen() {
  const { state, dispatch } = useGame();
  const avatar = useAvatar();

  const outcome = state.campaign.outcome;
  const kind: FailureKind | null =
    outcome?.kind === 'lost' && outcome.reason !== 'jury' ? outcome.reason : null;
  const failure = kind ? FAILURES[kind] : FALLBACK_FAILURE;

  return (
    <div data-testid="insight-screen" style={BACKDROP_STYLE}>
      {/* M12: the player's baker writes the lesson down (pose library) */}
      <span aria-hidden style={{ flex: 'none' }}>
        <svg viewBox="0 0 72 150" width={52} height={108} style={{ overflow: 'visible' }}>
          <BakerFigure variant={avatar} pose="write" />
        </svg>
      </span>
      <InsightCard failure={failure} titleTestId="insight-title" />
      <ChunkyButton onClick={() => dispatch({ type: 'restartCampaign' })}>
        Take the lesson back to the bakery
      </ChunkyButton>
      {/* M18: a failure-ended campaign can also replay at the next tier
          (startNextTier accepts the insight stage; same profile kept). */}
      {state.profile.tier < MAX_TIER && (
        <ChunkyButton
          ghost
          testId="insight-next-tier"
          onClick={() => dispatch({ type: 'startNextTier' })}
        >
          {`Or take on ${tierLabel(state.profile.tier + 1)} →`}
        </ChunkyButton>
      )}
      <style>{`@keyframes insight-dim { from { opacity: 0; } to { opacity: 1; } }`}</style>
    </div>
  );
}
