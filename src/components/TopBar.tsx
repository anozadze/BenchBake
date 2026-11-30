import { TimerPill } from './TimerPill';

import { playCue, setMuted } from '../game/audio';

/** Top bar on every scene: wordmark left, round context center-left,
 *  kitchen timer pill right (STYLE.md §2). `timerLabel` is the LIVE clock
 *  readout ("00:07" while a run counts down, "--:--" when idle).
 *  M14: optional read-aloud toggle right of the context line — rendered
 *  whenever `onToggleReadAloud` is passed (the shells wire it to the
 *  persisted `readAloud` preference).
 *  M11: sound toggle (STYLE.md §8 "off by default, toggle in top bar") —
 *  rendered whenever `onToggleSound` is passed; every screen with audio
 *  passes it. Same shape as the read-aloud toggle: 44px round button,
 *  aria-pressed carries the state, 🔇/🔊 glyph, --choc fill when sound is
 *  on (--oven-text on --choc = 10.70:1; --cocoa on --panel-soft = 7.01:1 —
 *  both pass the §9 floors; no new colors). */
export function TopBar({
  context,
  timerLabel = '--:--',
  readAloud,
  onToggleReadAloud,
  soundOn,
  onToggleSound,
}: {
  context: string;
  timerLabel?: string;
  readAloud?: boolean;
  onToggleReadAloud?: () => void;
  soundOn?: boolean;
  onToggleSound?: () => void;
}) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 16px',
        flexWrap: 'wrap',
        /* M12 Warm Bakery: the demo's amber top bar */
        background: 'linear-gradient(180deg, var(--wb-topbar-a), var(--wb-topbar-b))',
        borderBottom: '2px solid var(--wb-topbar-border)',
      }}
    >
      <svg width="30" height="30" viewBox="0 0 34 34" aria-hidden style={{ flex: 'none' }}>
        <rect x="2" y="6" width="30" height="22" rx="7" fill="var(--wb-orange)" />
        <rect x="6" y="10" width="22" height="14" rx="5" fill="var(--wb-amber)" />
        <circle cx="12" cy="17" r="3.4" fill="#5b3a1e" />
        <circle cx="21" cy="17" r="3.4" fill="#5b3a1e" />
        <rect x="13" y="2" width="8" height="4" rx="2" fill="var(--wb-shade)" />
      </svg>
      <span
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 18,
          color: 'var(--choc)', /* --choc on the amber topbar ≈ 9.9:1 (§9, M12 audit) */
          letterSpacing: '0.2px',
        }}
      >
        BenchBake
      </span>
      <span
        style={{
          flex: 1,
          color: 'var(--cocoa)',
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        {context}
      </span>
      {onToggleSound && (
        <button
          type="button"
          className="sound-toggle"
          data-testid="sound-toggle"
          aria-pressed={soundOn ?? false}
          aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
          title={soundOn ? 'Turn sound off' : 'Turn sound on'}
          onClick={() => {
            // M11 hotfix: immediate audible confirmation when turning sound ON
            // (flip the module flag now — the save-driven AudioPrefs effect
            // would unmute a tick later and drop this cue).
            if (soundOn) setMuted(true);
            else {
              setMuted(false);
              playCue('ui-click');
            }
            onToggleSound();
          }}
          style={{
            minWidth: 44,
            minHeight: 44,
            borderRadius: 999,
            border: 'none',
            cursor: 'pointer',
            fontSize: 20,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: soundOn ? 'var(--choc)' : 'var(--panel-soft)',
            color: soundOn ? 'var(--oven-text)' : 'var(--cocoa)',
            fontFamily: 'var(--font-display)',
            /* NO inline outline: keyboard focus keeps the :focus-visible ring. */
          }}
        >
          <span aria-hidden>{soundOn ? '🔊' : '🔇'}</span>
        </button>
      )}
      {onToggleReadAloud && (
        <button
          type="button"
          className="read-aloud-toggle"
          data-testid="read-aloud-toggle"
          aria-pressed={readAloud ?? false}
          aria-label="Read the screen aloud"
          title="Read the screen aloud"
          onClick={onToggleReadAloud}
          style={{
            minWidth: 44,
            minHeight: 44,
            borderRadius: 999,
            border: 'none',
            cursor: 'pointer',
            fontSize: 20,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: readAloud ? 'var(--choc)' : 'var(--panel-soft)',
            color: readAloud ? 'var(--oven-text)' : 'var(--cocoa)',
            fontFamily: 'var(--font-display)',
            /* NO inline outline: keyboard focus keeps the :focus-visible ring
               (M06 reviewer precedent — inline 'none' killed it before). */
          }}
        >
          <span aria-hidden>{readAloud ? '🔊' : '🔈'}</span>
        </button>
      )}
      <TimerPill label={timerLabel} />
    </header>
  );
}
