import { useGame } from '../game/store';
import { ChunkyButton } from './ChunkyButton';
import { PixelIcon } from './pixel';
import type { OvenKind } from '../game/simulation';

const OVEN_LABELS: Record<OvenKind, string> = {
  test: 'Test Oven',
  service: 'Service Oven',
  competition: 'Competition Kitchen',
};

interface Hint {
  icon: 'hourglass' | 'bowl' | 'map';
  text: string;
  action: { label: string; scene: string } | null;
}

/**
 * Derive the plain-English "what do I do now?" hint from the game state.
 * The round-end cases are handled by the jury/insight screens in App, so
 * this covers only the active round (kitchen stage).
 */
function nextStepHint(
  active: string,
  runsInFlight: Array<[OvenKind, number]>,
  hasTrays: boolean,
): Hint {
  if (runsInFlight.length > 0) {
    const status = runsInFlight
      .map(([oven, seconds]) => `${OVEN_LABELS[oven]}: ${seconds}s left`)
      .join(' · ');
    return {
      icon: 'hourglass',
      text: `The ovens are working — ${status}. You can keep tuning while they bake.`,
      action: null,
    };
  }
  if (!hasTrays) {
    if (active === 'Bakery') {
      return {
        icon: 'bowl',
        text: 'Next step: tune your mix below, then visit an oven. All three are unlocked — you can bake in several at once.',
        action: null,
      };
    }
    return {
      icon: 'bowl',
      text: 'Next step: mix your batter in the Bakery, then run an oven. All three ovens are unlocked.',
      action: { label: 'To the Bakery →', scene: 'Bakery' },
    };
  }
  return {
    icon: 'map',
    text: 'Fresh trays are waiting on the Tasting Map — read the notes, tune the mix, bake again.',
    action:
      active === 'Tasting Map'
        ? { label: 'Tune the mix →', scene: 'Bakery' }
        : { label: 'Open the Tasting Map →', scene: 'Tasting Map' },
  };
}

/**
 * HintBar — the persistent, prominent next-step hint under the scene tabs
 * (owner feedback: "hints exist but went unnoticed"). Reads state, suggests
 * the next action, and offers a direct jump. No game logic.
 */
export function HintBar({
  active,
  onNavigate,
}: {
  active: string;
  onNavigate: (scene: string) => void;
}) {
  const { state } = useGame();
  const runsInFlight = Object.entries(state.runs) as Array<[OvenKind, number]>;
  const hasTrays = Object.keys(state.trays).length > 0;

  const hint = nextStepHint(active, runsInFlight, hasTrays);

  return (
    <div
      role="status"
      data-tour="hint-bar" /* guided-tour spotlight target (M14) */
      style={{
        margin: '10px 16px 0',
        padding: '10px 14px',
        /* M12 Warm Bakery: the demo's dashed hint card */
        background: 'var(--wb-hint)',
        borderRadius: 14,
        border: '1.5px dashed var(--wb-hint-border)',
        boxShadow: 'var(--wb-shadow)',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center' }} aria-hidden>
        <PixelIcon name={hint.icon} size={22} />
      </span>
      <strong
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 15,
          color: 'var(--choc)',
          flex: 1,
          minWidth: 200,
        }}
      >
        {hint.text}
      </strong>
      {hint.action && (
        <ChunkyButton ghost onClick={() => onNavigate(hint.action!.scene)}>
          {hint.action.label}
        </ChunkyButton>
      )}
    </div>
  );
}
