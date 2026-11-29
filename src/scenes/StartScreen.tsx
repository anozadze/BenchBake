import { useState, type ReactNode } from 'react';
import { ChunkyButton } from '../components/ChunkyButton';
import { PixelBakeryBanner } from '../components/PixelStory';
import { formatCode } from '../game/saveService';
import type { LocalSave } from '../game/saveFile';

/** Result of the async continue-code load, rendered inline (never an alert). */
export type CodeEntryResult = { ok: true } | { ok: false; error: string };

/** The warm-trio card colors (owner pick, 2026-11-29): accent / good / tan. */
const CARD_BORDER: Record<'accent' | 'good' | 'cocoa', string> = {
  accent: 'var(--accent)',
  good: 'var(--good)',
  cocoa: 'var(--tan)',
};

/**
 * One option card of the landing row: uniform shape (flex column, action
 * pinned to the bottom via marginTop:auto), distinguished by a colored top
 * border in the card's own warm-trio tone.
 */
function StartCard({
  tone,
  title,
  children,
}: {
  tone: 'accent' | 'good' | 'cocoa';
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        background: 'var(--panel)',
        borderRadius: 'var(--radius)',
        boxShadow: 'var(--shadow-panel)',
        borderTop: `6px solid ${CARD_BORDER[tone]}`,
        padding: '14px 16px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        minWidth: 0,
      }}
    >
      <h2
        style={{
          margin: 0,
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 17,
          color: 'var(--choc)',
        }}
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Action area pinned to the card bottom (uniform card heights in the row). */
function CardAction({ children }: { children: ReactNode }) {
  return <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>{children}</div>;
}

/**
 * StartScreen — the app-start resume flow (M06 scope 4), redesigned 2026-11-29
 * (owner feedback): the three options sit side-by-side as uniform cards in
 * the warm trio (continue = accent orange, start over = good green, resume by
 * code = tan/cocoa), over the ambient pixel-bakery banner. Shown once per
 * page load, before the kitchen; the shell decides what it can offer.
 *
 * STYLE.md: Panel-style cards, ChunkyButtons (≥44px targets), --choc/--cocoa
 * text, --bad only for the error message, no new colors or fonts. The
 * continue code reads in Baloo 2 with letter spacing — display decoration.
 */
export function StartScreen({
  saved,
  cloudConfigured,
  onContinue,
  onStartNew,
  onEnterCode,
}: {
  saved: LocalSave | null;
  /** Whether Supabase env vars are present (cloud save/resume wired). */
  cloudConfigured: boolean;
  onContinue: () => void;
  onStartNew: () => void;
  onEnterCode: (code: string) => Promise<CodeEntryResult>;
}) {
  const [codeInput, setCodeInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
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

  const copyStyle: React.CSSProperties = { margin: 0, color: 'var(--cocoa)', fontSize: 14 };

  return (
    <div
      data-testid="start-screen"
      style={{
        flex: 1,
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        padding: '16px 16px 40px',
      }}
    >
      <PixelBakeryBanner />

      <h1 style={{ margin: 0, fontSize: 22 }}>Welcome back to the bakery 🧁</h1>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: 16,
          width: '100%',
          maxWidth: 1080,
          alignItems: 'stretch',
        }}
      >
        {saved && (
          <StartCard tone="accent" title="Your kitchen is waiting">
            <p style={copyStyle}>
              Pick up exactly where you left off — same mix, same ovens, same clock.
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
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
            <CardAction>
              <ChunkyButton testId="start-continue" onClick={onContinue}>
                Continue where you left off →
              </ChunkyButton>
            </CardAction>
          </StartCard>
        )}

        <StartCard tone="good" title={saved ? 'Or start over' : 'Start baking'}>
          <p style={copyStyle}>
            A fresh kitchen: three rounds, three ovens, one jury.
          </p>
          <CardAction>
            <ChunkyButton
              tone="good"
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
          </CardAction>
        </StartCard>

        <StartCard tone="cocoa" title="Playing on another device?">
          <p style={copyStyle}>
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
              tone="cocoa"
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
                margin: '4px 0 0',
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
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--cocoa)' }}>
              Cloud resume is not configured on this device — codes will not load,
              but the game saves and continues right here.
            </p>
          )}
        </StartCard>
      </div>
      <style>{`
        /* Keyboard focus indicator (STYLE.md §9): inline outline:none kills the
           default ring, so restore it for keyboard focus only (accent-dark is
           4.2:1 on cream — above the 3:1 non-text floor). */
        .start-code-input:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .start-code-input:focus:not(:focus-visible) { outline: none; }
      `}</style>
    </div>
  );
}
