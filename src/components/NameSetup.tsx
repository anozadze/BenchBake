import { useState } from 'react';
import { Panel } from './Panel';
import { ChunkyButton } from './ChunkyButton';
import { formatCode } from '../game/saveService';
import { isValidName } from '../game/scoreService';

/**
 * NameSetup — M07 one-time "who is baking?" step, shown on the campaign-end
 * screen (the parent decides visibility). The continue code — not the name —
 * is the identity; the name is only what others read next to the score.
 *
 * STYLE.md: Panel card, ChunkyButtons (≥44px), input styled like the
 * StartScreen code input, --bad only for the error message at the large-text
 * tier (§9). Pure presentation: validation via the game's pure helper.
 */
export function NameSetup({
  code,
  defaultName,
  onSave,
  onAnonymous,
}: {
  code: string;
  /** Name-at-start: the baker's name chosen on the start screen, prefilled
   *  here as the default — no re-entry forced, "Stay anonymous" still works. */
  defaultName?: string | null;
  onSave: (name: string) => void;
  onAnonymous: () => void;
}) {
  const [name, setName] = useState(defaultName ?? '');
  const valid = isValidName(name);
  // Inline error only once the player actually typed something — never on a
  // fresh, untouched field.
  const showError = name.length > 0 && !valid;

  function save() {
    if (!valid) return;
    onSave(name.trim());
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    minWidth: 44,
    minHeight: 44,
    padding: '8px 14px',
    borderRadius: 14,
    border: '2px solid var(--panel-soft)',
    background: 'var(--panel-soft)',
    color: 'var(--choc)',
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    fontSize: 16,
    /* NO inline outline here: an inline 'none' would beat the :focus-visible
       rule below (same pattern as StartScreen's code input). */
  };

  return (
    <Panel title="You're on the board! 🏅">
      <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 14 }}>
        {defaultName
          ? 'Your baker’s name is prefilled — save it as-is, edit it, or stay anonymous. Your code '
          : 'Pick a name others will see next to your score — your code '}{' '}
        <strong
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            color: 'var(--choc)',
          }}
        >
          {formatCode(code)}
        </strong>{' '}
        is who you are either way.
      </p>

      <input
        data-testid="name-input"
        className="name-setup-input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') save();
        }}
        placeholder="Flora"
        maxLength={20}
        aria-label="Display name"
        aria-invalid={showError || undefined}
        style={inputStyle}
      />

      {showError && (
        <p
          role="alert"
          data-testid="name-error"
          style={{
            margin: '10px 0 0',
            color: 'var(--bad)', /* 4.02:1 on panel — large-text tier only (§9): 19px/800 ≥ 3:1 */
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: 19,
          }}
        >
          2–20 characters — letters, numbers, spaces and . ' _ - only.
        </p>
      )}

      <p
        data-testid="name-preview"
        style={{ margin: '10px 0 12px', color: 'var(--cocoa)', fontSize: 14 }}
      >
        You'll appear as{' '}
        <strong
          style={{
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 15,
            color: 'var(--choc)',
          }}
        >
          {name.trim() || 'Anonymous baker'}
        </strong>{' '}
        · {formatCode(code)}
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <ChunkyButton testId="name-save" disabled={!valid} onClick={save}>
          Save name
        </ChunkyButton>
        <ChunkyButton ghost testId="name-anonymous" onClick={onAnonymous}>
          Stay anonymous
        </ChunkyButton>
      </div>

      <style>{`
        /* Keyboard focus indicator (STYLE.md §9), StartScreen pattern:
           restore the ring for keyboard focus only; mouse focus is
           suppressed by the :not(:focus-visible) rule. */
        .name-setup-input:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .name-setup-input:focus:not(:focus-visible) { outline: none; }
      `}</style>
    </Panel>
  );
}
