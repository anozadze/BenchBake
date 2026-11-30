import { useState } from 'react';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { AvatarPicker, BakerFigure } from '../components/characters';
import { AVATARS } from '../game/avatar';
import { formatCode } from '../game/saveService';

import { isValidName } from '../game/scoreService';
import { getRoom } from '../game/roomService';

import { BUILD_STAMP } from '../game/versionCheck';
import type { LocalSave } from '../game/saveFile';

/** Result of the async continue-code load, rendered inline (never an alert). */
export type CodeEntryResult = { ok: true } | { ok: false; error: string };

/**
 * StartScreen — the app-start resume flow (M06 scope 4): continue where you
 * left off / start new / enter a code from another device. Shown once per
 * page load, before the kitchen; the shell decides what it can offer.
 *
 * STYLE.md: Panel cards, ChunkyButtons (≥44px targets), --choc/--cocoa text,
 * --bad only for the error message, no new colors or fonts. The continue code
 * reads in the display face with letter spacing — decoration only (Lexend 800 since M12).
 */
export function StartScreen({
  saved,
  cloudConfigured,
  avatar,
  onPickAvatar,
  playerName,
  onSetStartName,
  onContinue,
  onStartNew,
  onEnterCode,
  onShowTour,
}: {
  saved: LocalSave | null;
  /** Whether Supabase env vars are present (cloud save/resume wired). */
  cloudConfigured: boolean;
  /** The persisted baker avatar (M12 personalization). */
  avatar: number;
  onPickAvatar: (index: number) => void;
  /** Name-at-start: the baker's board name chosen here (default at campaign end). */
  playerName: string | null;
  onSetStartName: (name: string | null) => void;
  onContinue: () => void;
  onStartNew: () => void;
  onEnterCode: (code: string) => Promise<CodeEntryResult>;
  /** Replay the guided tour over the live scenes (M14). */
  onShowTour: () => void;
}) {
  const [codeInput, setCodeInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Name-at-start input (local echo of state.playerName; valid values are
  // dispatched straight through — the campaign-end flow defaults to them).
  const [nameInput, setNameInput] = useState(playerName ?? '');
  // Two-step confirm: "Start a new campaign" destroys the local save, so the
  // first click asks, the second click acts (reviewer M06 finding 6).
  const [confirmingNew, setConfirmingNew] = useState(false);

  async function submitCode() {
    setError(null);
    setStatus('loading');
    const result = await onEnterCode(codeInput);
    setStatus('idle');
    if (!result.ok) setError(result.error);
  }

  function copyCode() {
    if (!saved?.code) return;
    navigator.clipboard
      .writeText(formatCode(saved.code))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {
        // Clipboard unavailable (permissions/insecure context): the code is
        // right there in text form — selection still works.
      });
  }

  const codeStyle: React.CSSProperties = {
    fontFamily: 'var(--font-display)',
    fontWeight: 800,
    fontSize: 22,
    letterSpacing: 2,
    color: 'var(--choc)',
  };

  return (
    <div
      data-testid="start-screen"
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: '24px 16px 40px',
      }}
    >
      <h1 style={{ margin: 0, fontSize: 22 }}>Welcome back to the bakery 🧁</h1>

      {/* M12: avatar personalization — pick your baker on the start screen
          (the menu); the choice persists in the save and the baker appears in
          the bakery/oven illustrations. Rendered outside the Provider, so the
          shell passes value + onPick down. */}
      <Panel title="Pick your baker">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <svg
            viewBox="0 0 64 110"
            width={52}
            height={90}
            role="img"
            aria-label="Your chosen baker"
            data-testid="start-avatar-preview"
            style={{ overflow: 'visible', flex: 'none' }}
          >
            <BakerFigure variant={AVATARS[Math.min(AVATARS.length - 1, Math.max(0, avatar))]} pose="stand" />
          </svg>
          <div style={{ flex: 1, minWidth: 200 }}>
            <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 13 }}>
              This is you in the kitchen — your baker stirs the batter and slides the trays in.
            </p>
            <AvatarPicker value={avatar} onPick={onPickAvatar} />
            {/* Name-at-start: optional board name beside the avatar picker.
                Valid values dispatch straight through as the campaign-end
                default (setStartName does NOT mark the name decision, so
                "Stay anonymous" at the campaign end still works). */}
            <div style={{ marginTop: 12 }}>
              <label
                htmlFor="start-name-input"
                style={{ display: 'block', fontSize: 13, color: 'var(--cocoa)', marginBottom: 6 }}
              >
                Baker’s name (optional — shows on the scoreboard)
              </label>
              <input
                id="start-name-input"
                data-testid="start-name-input"
                className="start-name-input"
                value={nameInput}
                onChange={(e) => {
                  const v = e.target.value;
                  setNameInput(v);
                  const t = v.trim();
                  if (t === '') onSetStartName(null);
                  else if (isValidName(t)) onSetStartName(t);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && isValidName(nameInput.trim())) onSetStartName(nameInput.trim());
                }}
                placeholder="Flora"
                maxLength={20}
                aria-label="Baker’s name (optional)"
                aria-invalid={
                  nameInput.trim().length > 0 && !isValidName(nameInput.trim()) ? true : undefined
                }
                aria-describedby={
                  nameInput.trim().length > 0 && !isValidName(nameInput.trim())
                    ? 'start-name-error'
                    : undefined
                }
                style={{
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
                }}
              />
              {nameInput.trim().length > 0 && !isValidName(nameInput.trim()) && (
                <p
                  id="start-name-error"
                  role="alert"
                  data-testid="start-name-error"
                  style={{
                    margin: '10px 0 0',
                    color: 'var(--bad)', /* 4.02:1 on panel — large-text tier only (§9): 19px/800 ≥ 3:1 */
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    fontSize: 19,
                  }}
                >
                  2–20 characters — letters, numbers, spaces and . ’ _ - only.
                </p>
              )}
            </div>
          </div>
        </div>
      </Panel>

      {/* M15: when the link carries a classroom room, say so — progress lands
          on the teacher's class board (greenhouse honesty). */}
      {getRoom() && (
        <p
          data-testid="start-room"
          style={{ margin: 0, color: 'var(--cocoa)', fontSize: 13 }}
        >
          Playing in room “{getRoom()}” — your teacher’s class board sees your
          progress.
        </p>
      )}

      {saved && (
        <Panel title="Your kitchen is waiting">
          <p style={{ margin: '0 0 10px', color: 'var(--cocoa)' }}>
            Pick up exactly where you left off — same mix, same ovens, same clock.
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: 13, color: 'var(--cocoa)' }}>Continue code:</span>
            <span data-testid="start-code-current" style={codeStyle}>
              {saved.code ? formatCode(saved.code) : '—'}
            </span>
            {saved.code && (
              <span role="status">
                <ChunkyButton ghost testId="start-copy" onClick={copyCode}>
                  {copied ? 'Copied!' : 'Copy'}
                </ChunkyButton>
              </span>
            )}
          </div>
          <ChunkyButton testId="start-continue" onClick={onContinue}>
            Continue where you left off →
          </ChunkyButton>
        </Panel>
      )}

      <Panel title={saved ? 'Or start over' : 'Start baking'}>
        <p style={{ margin: '0 0 12px', color: 'var(--cocoa)' }}>
          A fresh kitchen: three rounds, three ovens, one jury.
        </p>
        <ChunkyButton
          ghost={!saved}
          testId="start-new"
          onClick={() => {
            if (!saved || confirmingNew) {
              setConfirmingNew(false);
              onStartNew();
            } else {
              setConfirmingNew(true);
            }
          }}
        >
          {confirmingNew ? 'Really start over? The old kitchen is lost' : 'Start a new campaign'}
        </ChunkyButton>
      </Panel>

      <Panel title="Playing on another device?">
        <p style={{ margin: '0 0 10px', color: 'var(--cocoa)' }}>
          Type the continue code from your other kitchen and your whole campaign
          appears here.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            data-testid="start-code-input"
            className="start-code-input"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && codeInput.trim()) void submitCode();
            }}
            placeholder="BAKE-7F3K"
            aria-label="Continue code"
            aria-describedby={error ? 'start-code-error' : undefined}
            disabled={status === 'loading'}
            style={{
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
              letterSpacing: 2,
              textTransform: 'uppercase',
              /* NO inline outline here: an inline 'none' would beat the
                 :focus-visible rule below (reviewer M06 finding 3). Mouse
                 focus is suppressed by the :not(:focus-visible) rule. */
            }}
          />
          <ChunkyButton
            testId="start-code-submit"
            disabled={status === 'loading' || !codeInput.trim()}
            onClick={() => void submitCode()}
          >
            {status === 'loading' ? 'Opening…' : 'Resume kitchen'}
          </ChunkyButton>
        </div>
        {error && (
          <p
            id="start-code-error"
            role="alert"
            data-testid="start-code-error"
            style={{
              margin: '10px 0 0',
              color: 'var(--bad)', /* 4.02:1 on panel — large-text tier only (§9): 19px/800 ≥ 3:1 */
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: 19,
            }}
          >
            {error}
          </p>
        )}
        {!cloudConfigured && (
          <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--cocoa)' }}>
            Cloud resume is not configured on this device — codes will not load,
            but the game saves and continues right here.
          </p>
        )}
      </Panel>

      {/* M14: the tour's replay affordance — "Show me around" walks the real
          scenes again any time, from the start screen. */}
      <ChunkyButton ghost testId="start-tour" onClick={onShowTour}>
        👋 Show me around
      </ChunkyButton>

      {/* Cache-busting build stamp: lets the owner (and support) see which
          build a phone is actually running when a cached shell is suspected.
          Small, non-intrusive; --cocoa on the page = 6.6:1 (§9 floor met). */}
      <p
        data-testid="build-badge"
        style={{ margin: 0, fontSize: 11, color: 'var(--cocoa)', fontFamily: 'var(--font-body)' }}
      >
        Build {BUILD_STAMP}
      </p>
      <style>{`
        /* Keyboard focus indicator (STYLE.md §9): inline outline:none kills the
           default ring, so restore it for keyboard focus only (accent-dark is
           4.2:1 on cream — above the 3:1 non-text floor). */
        .start-code-input:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .start-code-input:focus:not(:focus-visible) { outline: none; }
        .start-name-input:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .start-name-input:focus:not(:focus-visible) { outline: none; }
      `}</style>
    </div>
  );
}
