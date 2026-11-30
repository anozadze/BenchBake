import { useState } from 'react';
import { useGame } from '../game/store';
import { KITCHENS, type KitchenId } from '../game/franchise';
import {
  DRIFT_CAUSES,
  driftEpisode,
  wrongResponse,
  type DriftCause,
} from '../game/driftEpisodes';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { PixelFromEmoji } from '../components/pixel';

const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 900,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
};

/** The calibration maps share rows on wide screens (same grid as the comparison). */
const MAP_GRID_STYLE: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
  gap: 16,
  alignItems: 'start',
};

const H2: React.CSSProperties = { margin: 0, fontSize: 16 };
const BODY: React.CSSProperties = { margin: 0, color: 'var(--cocoa)', fontSize: 14, lineHeight: 1.5 };

/**
 * DriftEpisode — the "Find the drift" detective episode (M10). Three phases:
 *   intro    — the story; open the case files (or skip: the rule stays locked)
 *   deduce   — the calibration maps + staff comments; accuse kitchen × cause
 *   resolved — what actually happened + the best-practice rule, stated plainly
 *
 * Fair by construction: the culprit's tray is the odd one out on the maps,
 * and its staff comments describe exactly what changed. Wrong accusations
 * get wrongResponse()'s friendly, diagnostic reply — never a dead end.
 */
export function DriftEpisode() {
  const { state } = useGame();
  const franchise = state.franchise;
  const active = franchise?.episode.active;
  if (!franchise || !active) return null; // the stage only opens with a case
  const def = driftEpisode(active.id);

  return (
    <div data-testid="drift-episode" style={STAGE_STYLE}>
      {active.phase === 'intro' && <Intro def={def} />}
      {active.phase === 'deduce' && <Deduce def={def} />}
      {active.phase === 'resolved' && <Resolved def={def} resume={franchise.episode.resume} />}
    </div>
  );
}

/* ------------------------------------------------------------------ intro */

function Intro({ def }: { def: ReturnType<typeof driftEpisode> }) {
  const { dispatch } = useGame();
  return (
    <>
      <h1 style={{ margin: 0, fontSize: 20 }}>🕵️ {def.title} — a drift case</h1>
      <Panel title="This morning at the franchise">
        <p style={BODY}>{def.intro}</p>
      </Panel>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <ChunkyButton dark testId="drift-begin" onClick={() => dispatch({ type: 'beginDriftDeduce' })}>
          Open the case files →
        </ChunkyButton>
        <ChunkyButton ghost testId="drift-skip" onClick={() => dispatch({ type: 'skipDriftEpisode' })}>
          Skip this case
        </ChunkyButton>
      </div>
      <p style={{ ...BODY, textAlign: 'center', fontSize: 12 }}>
        Skipping closes the case without its rule — the best-practices board
        keeps it locked until a season solves it.
      </p>
    </>
  );
}

/* ----------------------------------------------------------------- deduce */

function Deduce({ def }: { def: ReturnType<typeof driftEpisode> }) {
  const { state, dispatch } = useGame();
  const franchise = state.franchise!;
  const active = franchise.episode.active!;
  // The accusation under construction. Both halves are needed; the confirm
  // stays disabled until both are picked (no misclick accusations).
  const [suspect, setSuspect] = useState<KitchenId | null>(null);
  const [cause, setCause] = useState<DriftCause | null>(null);

  const wrong = wrongResponse(def, active);

  return (
    <>
      <h1 style={{ margin: 0, fontSize: 20 }}>🕵️ {def.title} — the evidence</h1>
      <p style={BODY}>
        Four calibration bakes, your card followed to the letter in every
        kitchen. Your own tray is here for comparison. One kitchen's tray tells
        a different story — find which, and name what changed.
      </p>

      <div style={MAP_GRID_STYLE}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={H2}>🏠 Your kitchen (the reference)</h3>
          <div style={{ maxWidth: 220 }}>
            <TastingMap tray={franchise.playerTray} />
          </div>
        </div>
        {KITCHENS.map((profile) => {
          const bake = active.bakes[profile.id];
          const isSuspect = suspect === profile.id;
          return (
            <div
              key={profile.id}
              data-testid={`drift-map-${profile.id}`}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                outline: isSuspect ? '3px solid var(--choc)' : 'none',
                borderRadius: 12,
                padding: isSuspect ? 6 : 9, // keep the layout steady either way
                margin: -3,
              }}
            >
              <h3 style={H2}>
                <PixelFromEmoji emoji={profile.emoji} size={20} /> {profile.name}
              </h3>
              <div style={{ maxWidth: 220 }}>
                <TastingMap tray={bake.tray} />
              </div>
              {bake.comments.map((comment) => (
                <CommentCard key={comment}>{comment}</CommentCard>
              ))}
            </div>
          );
        })}
      </div>

      <Panel title="Name the drift">
        <p style={{ ...BODY, fontWeight: 700, color: 'var(--choc)' }}>Which kitchen drifted?</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0 14px' }}>
          {KITCHENS.map((profile) => (
            <ChunkyButton
              key={profile.id}
              ghost={suspect !== profile.id}
              pressed={suspect === profile.id}
              testId={`drift-kitchen-${profile.id}`}
              // Select, not toggle: the confirm is the commit point, so
              // re-clicking the current pick never silently un-picks it.
              onClick={() => setSuspect(profile.id)}
            >
              {profile.name}
            </ChunkyButton>
          ))}
        </div>

        <p style={{ ...BODY, fontWeight: 700, color: 'var(--choc)' }}>What changed there?</p>
        <div style={{ display: 'grid', gap: 8, margin: '8px 0 14px' }}>
          {DRIFT_CAUSES.map((c) => (
            <ChunkyButton
              key={c.id}
              ghost={cause !== c.id}
              pressed={cause === c.id}
              testId={`drift-cause-${c.id}`}
              onClick={() => setCause(c.id)}
            >
              {c.label}
            </ChunkyButton>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <ChunkyButton
            dark
            disabled={suspect === null || cause === null}
            testId="drift-accuse"
            onClick={() => {
              if (suspect === null || cause === null) return;
              dispatch({ type: 'accuseDrift', kitchen: suspect, cause });
            }}
          >
            Make the accusation
          </ChunkyButton>
          <ChunkyButton ghost testId="drift-skip" onClick={() => dispatch({ type: 'skipDriftEpisode' })}>
            Skip this case
          </ChunkyButton>
        </div>

        {/* The friendly wrong-answer response: diagnostic, warm, escalating.
            Carried by WORDS (and a --bad lead-in, sanctioned by §3); the
            player is never stuck and never scolded. */}
        {wrong && (
          <div
            data-testid="drift-wrong"
            role="status"
            style={{
              marginTop: 14,
              background: 'var(--panel-soft)',
              borderRadius: 12,
              padding: '10px 14px',
            }}
          >
            {/* §9 numeric audit: --bad on --panel-soft is only 3.7:1 — below
                the body floor, so the lead-in stays --choc; warmth is carried
                by the copy, never by a failing color pair. */}
            <span style={{ fontWeight: 700, color: 'var(--choc)', fontSize: 14 }}>Not quite. </span>
            <span style={{ color: 'var(--choc)', fontSize: 14 }}>{wrong}</span>
          </div>
        )}
      </Panel>
    </>
  );
}

/* --------------------------------------------------------------- resolved */

function Resolved({
  def,
  resume,
}: {
  def: ReturnType<typeof driftEpisode>;
  resume: 'cardEditor' | 'grandFinal';
}) {
  const { dispatch } = useGame();
  return (
    <>
      <h1 style={{ margin: 0, fontSize: 20 }}>✅ Case closed — {def.title}</h1>
      <Panel title="What actually happened">
        <p style={BODY}>{def.reveal}</p>
      </Panel>
      <Panel title={`Best practice: ${def.rule.title}`}>
        <p style={{ ...BODY, fontSize: 15, color: 'var(--choc)', fontWeight: 600 }}>{def.rule.body}</p>
      </Panel>
      <p style={{ ...BODY, textAlign: 'center', fontSize: 13 }}>
        The rule now sits on your best-practices board in the card editor.
      </p>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <ChunkyButton
          dark
          testId="drift-continue"
          onClick={() => dispatch({ type: 'continueFromDriftEpisode' })}
        >
          {resume === 'grandFinal' ? 'To the grand final →' : '← Back to the cards'}
        </ChunkyButton>
      </div>
    </>
  );
}
