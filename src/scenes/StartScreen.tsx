import { useState, type ReactNode } from 'react';

import { Panel } from '../components/Panel';

import { ChunkyButton } from '../components/ChunkyButton';

import { AvatarEditor } from '../components/AvatarEditor';

import { BakerFigure } from '../components/characters';

import { WarmBakeryBanner } from '../components/WarmStory';

import { resolveAvatar, type AvatarChoice } from '../game/avatar';

import { formatCode } from '../game/saveService';

import { isValidName } from '../game/scoreService';

import { getRoom } from '../game/roomService';

import { BUILD_STAMP } from '../game/versionCheck';

import type { LocalSave } from '../game/saveFile';

/** Result of the async continue-code load, rendered inline (never an alert). */
export type CodeEntryResult = { ok: true } | { ok: false; error: string };

/** The warm-trio card colors (owner pick, landing pass): accent / good / tan. */
const CARD_BORDER: Record<'accent' | 'good' | 'cocoa', string> = {
  accent: 'var(--wb-orange)',
  good: 'var(--good)',
  cocoa: 'var(--tan)',
};

/**
 * One option card of the landing row (landing pass, owner-confirmed): uniform
 * shape (flex column, action pinned to the bottom via marginTop:auto),
 * distinguished by a colored top border in the card's warm-trio tone.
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
        borderRadius: 20,
        boxShadow: 'var(--wb-shadow)',
        border: '1.5px solid var(--wb-border)',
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
  return (
    <div style={{ marginTop: 'auto', paddingTop: 6, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
      {children}
    </div>
  );
}

/**
 * The founding plaque (easter egg, owner's EST. 1923 rolling pin): a small
 * brass plaque on the start screen — flat-2D, --wb-* family, choc text on
 * amber (well above the §9 floor). Pure decoration with honest text.
 */
function FoundingPlaque() {
  return (
    <svg
      data-testid="est-1923-plaque"
      viewBox="0 0 120 34"
      width={96}
      height={27}
      role="img"
      aria-label="Founding plaque: established 1923"
      style={{ flex: 'none' }}
    >
      <rect x={2} y={2} width={116} height={30} rx={7} fill="var(--wb-amber)" stroke="var(--wb-ink)" strokeWidth={2.2} />
      <rect x={6} y={6} width={108} height={22} rx={4.5} fill="none" stroke="var(--wb-shade)" strokeWidth={1.4} />
      <circle cx={10} cy={17} r={1.8} fill="var(--wb-shade)" />
      <circle cx={110} cy={17} r={1.8} fill="var(--wb-shade)" />
      <text
        x={60}
        y={21.5}
        textAnchor="middle"
        fontFamily="var(--font-display)"
        fontWeight={800}
        fontSize={12.5}
        letterSpacing={1.5}
        fill="var(--choc)"
      >
        EST. 1923
      </text>
    </svg>
  );
}

/**
 * StartScreen — the app-start resume flow (M06 scope 4) with the landing pass
 * (vibe/landing-pixel-intro, folded in restyled): the three options sit
 * side-by-side as uniform warm-trio cards over the calm Warm Bakery banner.
 * Also carries the avatar matrix picker, the name-at-start input, the tour
 * replay, the story replay and the build badge. Shown once per page load,
 * before the kitchen.
 *
 * STYLE.md: Panel/cards, ChunkyButtons (≥44px targets), --choc/--cocoa text,
 * --bad only for error messages, no new colors or fonts.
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
  onShowStory,
}: {
  saved: LocalSave | null;
  /** Whether Supabase env vars are present (cloud save/resume wired). */
  cloudConfigured: boolean;
  /** The persisted baker choice (full option matrix). */
  avatar: AvatarChoice;
  onPickAvatar: (patch: Partial<AvatarChoice>) => void;
  /** Name-at-start: the baker's board name chosen here (default at campaign end). */
  playerName: string | null;
  onSetStartName: (name: string | null) => void;
  onContinue: () => void;
  onStartNew: () => void;
  onEnterCode: (code: string) => Promise<CodeEntryResult>;
  /** Replay the guided tour over the live scenes (M14). */
  onShowTour: () => void;
  /** Replay the kickoff story (landing pass, restyled). */
  onShowStory: () => void;
}) {
  const [codeInput, setCodeInput] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  // Owner pick: avatar selection from the main menu opens the FULL EDITOR
  // overlay (AvatarEditor) — the card below only carries the live preview
  // + the entry button.
  const [editorOpen, setEditorOpen] = useState(false);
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

  const copyStyle: React.CSSProperties = { margin: 0, color: 'var(--cocoa)', fontSize: 14 };

  const variant = resolveAvatar(avatar);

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
      <WarmBakeryBanner />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Welcome back to the bakery 🧁</h1>
        <FoundingPlaque />
      </div>
      {/* easter-egg flavor line (never teaching content): the 1923 reference */}
      <p style={{ margin: -8, fontSize: 12.5, color: 'var(--cocoa)' }}>
        Family-run since 1923 — the rolling pin predates the recipes.
      </p>

      {/* Avatar personalization — entering avatar selection from the main menu
          opens the full editor overlay (owner pick): left category menu, center
          option grid, right large live preview + "Finished editing" pill. The
          card here carries the live preview + the entry button; the choice
          persists in the save and the baker appears in the bakery/oven
          illustrations. Rendered outside the Provider, so the shell passes
          value + onPick. */}
      <Panel title="Pick your baker">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <svg
            viewBox="0 0 72 150"
            width={54}
            height={112}
            role="img"
            aria-label="Your chosen baker"
            data-testid="start-avatar-preview"
            style={{ overflow: 'visible', flex: 'none' }}
          >
            <BakerFigure variant={variant} pose="stand" />
          </svg>
          <div style={{ flex: 1, minWidth: 240, maxWidth: 560 }}>
            <p style={{ margin: '0 0 10px', color: 'var(--cocoa)', fontSize: 13 }}>
              This is you in the kitchen — your baker stirs the batter and slides the trays in.
            </p>
            <ChunkyButton testId="start-edit-avatar" onClick={() => setEditorOpen(true)}>
              ✏️ Customize your baker
            </ChunkyButton>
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

      {/* Landing pass: the three options as uniform warm-trio cards. */}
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
        </StartCard>
      </div>

      {/* M14 tour replay + landing-pass story replay, side by side. */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <ChunkyButton ghost testId="start-tour" onClick={onShowTour}>
          👋 Show me around
        </ChunkyButton>
        <ChunkyButton ghost testId="start-story" onClick={onShowStory}>
          🎬 Watch the bakery story
        </ChunkyButton>
      </div>

      {/* Cache-busting build stamp: lets the owner (and support) see which
          build a phone is actually running when a cached shell is suspected.
          Small, non-intrusive; --cocoa on the page = 6.6:1 (§9 floor met). */}
      <p
        data-testid="build-badge"
        style={{ margin: 0, fontSize: 11, color: 'var(--cocoa)', fontFamily: 'var(--font-body)' }}
      >
        Build {BUILD_STAMP} ·{' '}
        {/* M13: instructor debrief sheet lives next to the game, linked from the
            menu footer only — instructor-only language never appears in-game. */}
        <a
          data-testid="instructor-link"
          href={`${import.meta.env.BASE_URL}debrief.html`}
          style={{ color: 'var(--cocoa)', textDecoration: 'underline' }}
        >
          For instructors
        </a>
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
        [data-testid='build-badge'] a:focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
      `}</style>

      {/* Full editor overlay (owner pick): avatar selection lives here, not
          inline. Option buttons keep the standing avatar-* testids, so the
          e2e contract is stable. */}
      {editorOpen && (
        <AvatarEditor
          value={avatar}
          onPick={onPickAvatar}
          onClose={() => {
            setEditorOpen(false);
            // return keyboard focus to the entry button
            requestAnimationFrame(() => {
              document.querySelector<HTMLElement>('[data-testid="start-edit-avatar"]')?.focus();
            });
          }}
        />
      )}
    </div>
  );
}
