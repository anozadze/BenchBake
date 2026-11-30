import { useGame, latestRecord } from '../game/store';
import type { RoundRecord } from '../game/store';
import { TastingMap } from '../components/TastingMap';
import { CommentCard } from '../components/CommentCard';
import { Panel } from '../components/Panel';
import { ChunkyButton } from '../components/ChunkyButton';
import { PixelIcon } from '../components/pixel';
import { useCountUp } from '../components/useCountUp';
import { NameSetup } from '../components/NameSetup';
import { RoomFinishPanel } from '../components/RoomFinishPanel';
import { BakerFigure, useAvatar } from '../components/characters';
import { BakerProfileCard, MeaArtifactPanel } from '../components/MeaArtifact';

/* ============================================================================
 * Shared pieces (render-only — all scoring already happened in src/game/)
 * ========================================================================== */

/** Centered stage column shared by all jury modes. */
const STAGE_STYLE: React.CSSProperties = {
  maxWidth: 680,
  margin: '0 auto',
  padding: '24px 16px 40px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 16,
};

/** The jury's big score: Baloo 2, display-size (STYLE.md §4 map/verdict voice). */
function BigScore({ score, testId }: { score: number; testId?: string }) {
  // Pixel juice: the score counts up in discrete steps (reduced-motion snaps).
  const shown = useCountUp(score);
  return (
    <span
      data-testid={testId}
      style={{
        fontFamily: 'var(--font-display)',
        fontWeight: 800,
        fontSize: 56,
        lineHeight: 1,
        color: 'var(--choc)',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {shown}
    </span>
  );
}

/** The official tray, through the SHARED tasting map — never restyled here. */
function OfficialTray({ record }: { record: RoundRecord }) {
  // Defensive: a round can end with nothing baked (official = undefined cast
  // to Tray in the store). The shared map needs cells, so guard honestly.
  if (!record.tray?.cells) {
    return (
      <Panel title="The official tray">
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          No tray made it to the table this round.
        </p>
      </Panel>
    );
  }
  return (
    <Panel title="The official tray">
      <TastingMap tray={record.tray} />
    </Panel>
  );
}

/** The verdict's comments as CommentCards, '×N' when many pieces share one. */
function VerdictComments({ record }: { record: RoundRecord }) {
  if (record.verdict.comments.length === 0) return null;
  return (
    <div style={{ width: '100%', display: 'grid', gap: 8 }}>
      {record.verdict.comments.map(({ text, count }) => (
        <CommentCard key={text} title={count > 1 ? `×${count} pieces` : undefined}>
          {text}
        </CommentCard>
      ))}
    </div>
  );
}

/* ============================================================================
 * Mode A — stage 'jury': the round-end tasting
 * ========================================================================== */

function JuryTasting() {
  const { state, dispatch } = useGame();
  const record = latestRecord(state);
  if (!record) return null; // unreachable in practice; keeps TS honest
  const avatar = useAvatar();

  const emptyTable = record.verdict.score === 0;

  return (
    <div data-testid="jury-stage" style={STAGE_STYLE}>
      <h1 style={{ margin: 0, fontSize: 22 }}>{record.roundLabel}</h1>
      <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
        {emptyTable
          ? 'The jury steps up to the table…'
          : 'The jury takes a piece from every corner of the tray.'}
      </p>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        {/* M12: the player's baker judges the tray (pose library, grip-correct) */}
        <span aria-hidden style={{ flex: 'none' }}>
          <svg viewBox="0 0 72 150" width={56} height={117} style={{ overflow: 'visible' }}>
            <BakerFigure variant={avatar} pose="judge" />
          </svg>
        </span>
        <BigScore score={record.verdict.score} testId="jury-score" />
        <p
          style={{
            margin: 0,
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 18,
            color: 'var(--choc)',
            maxWidth: 320,
          }}
        >
          {record.verdict.headline}
        </p>
      </div>

      {emptyTable && (
        <p role="status" style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          An empty table — it happens to every baker once. The next round is a
          fresh start.
        </p>
      )}

      {/* Easter egg (owner's EST. 1923 rolling pin): the engraving on the
          jury table's front edge — flat-2D, decorative, aria-hidden. */}
      <svg
        data-testid="jury-table-engraving"
        viewBox="0 0 320 26"
        width={240}
        height={20}
        aria-hidden
        style={{ flex: 'none' }}
      >
        <rect x={4} y={2} width={312} height={22} rx={6} fill="#c98a4b" stroke="var(--wb-ink)" strokeWidth={2} />
        <rect x={4} y={2} width={312} height={6} rx={3} fill="var(--wb-cream)" opacity="0.4" />
        <text
          x={160}
          y={18.5}
          textAnchor="middle"
          fontFamily="var(--font-display)"
          fontWeight={700}
          fontSize={10.5}
          letterSpacing={2.5}
          fill="var(--wb-deep)"
        >
          · EST. 1923 ·
        </text>
      </svg>

      <OfficialTray record={record} />
      <VerdictComments record={record} />

      {/* M18 MEA: the filed protocol sheet + post-bake justification, shown
          next to the actual tasting map at the jury reveal (draft answer 3). */}
      {record.mea && <MeaArtifactPanel mea={record.mea} />}

      <ChunkyButton
        testId="jury-continue"
        onClick={() => dispatch({ type: 'continueFromJury' })}
      >
        Continue →
      </ChunkyButton>
    </div>
  );
}

/* ============================================================================
 * Modes B + C — stage 'campaignEnd': the campaign conclusion
 * ========================================================================== */

/** The jury's closing line on a win — the Phase 2 hook (DESIGN.md). */
const WIN_CLOSING_LINE =
  'This is one kitchen, one day, one jury. Before this recipe enters the ' +
  'national cookbook, four other kitchens must be able to bake it just as well.';

/** Plain-English lessons for a lost final — kind, diagnostic, no science. */
const LOST_LESSONS = [
  'The winning bar is a tray that bakes evenly, edge to edge — the little and mid ovens show you how to get there.',
  'Only the big oven’s tray counts, but the small ovens are where the recipe gets tuned.',
  // Glossary tooltip (M14): "qualifier" is game vocabulary — glossed in place.
  'Every qualifier taught you something the next campaign can use.',
];

function CampaignEnd({
  onSeeScoreboard,
}: {
  onSeeScoreboard?: () => void;
}) {
  const { state, dispatch } = useGame();
  const record = latestRecord(state);
  if (!record) return null; // unreachable in practice; keeps TS honest

  const won = state.campaign.outcome?.kind === 'won';

  return (
    <div data-testid="campaign-end" style={STAGE_STYLE}>
      <h1 style={{ margin: 0, fontSize: 22 }}>The Final — jury’s verdict</h1>

      <h2
        data-testid="campaign-outcome"
        style={{
          margin: 0,
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 26,
          color: 'var(--choc)',
          textAlign: 'center',
        }}
      >
        {won ? (
          <>
            You won the finals! <PixelIcon name="trophy" size={22} />
          </>
        ) : (
          'The jury wanted more — you lost this time.'
        )}
      </h2>

      <p
        style={{
          margin: 0,
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 20, /* large text (≥18.66px bold) → the 3:1 accent floor applies (§9) */
          color: 'var(--accent-dark)',
          textAlign: 'center',
        }}
      >
        {record.verdict.headline}
      </p>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}
      >
        <BigScore score={record.verdict.score} />
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14, maxWidth: 280 }}>
          {won
            ? 'The room glowed. The whole jury agrees: that tray was worth the day.'
            : 'Not this day — but the bakery keeps every lesson you learned.'}
        </p>
      </div>

      <OfficialTray record={record} />
      <VerdictComments record={record} />

      {/* M18: the final's MEA artifact next to the map, and the persistent
          baker profile (rank/tier/bests) with the next-tier replay action. */}
      {record.mea && <MeaArtifactPanel mea={record.mea} />}
      <BakerProfileCard
        profile={state.profile}
        onNextTier={() => dispatch({ type: 'startNextTier' })}
      />

      {won ? (
        <Panel title="From the jury, on the way out">
          <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
            “{WIN_CLOSING_LINE}”
          </p>
        </Panel>
      ) : (
        <Panel title="What to remember">
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 8,
              color: 'var(--cocoa)',
              fontSize: 14,
            }}
          >
            {LOST_LESSONS.map((lesson, i) => (
              <li
                key={lesson}
                title={
                  i === 2
                    ? 'Qualifier: a round before the final. Do well and you advance.'
                    : undefined
                }
              >
              <PixelIcon name="cookie" size={14} /> {lesson}
            </li>
            ))}
          </ul>
        </Panel>
      )}

      {state.saveCode !== null && !state.nameDecided && (
        <div data-testid="name-setup" style={{ width: '100%' }}>
          <NameSetup
            code={state.saveCode}
            defaultName={state.playerName}
            onSave={(n) => dispatch({ type: 'setPlayerName', name: n })}
            onAnonymous={() => dispatch({ type: 'setPlayerName', name: null })}
          />
        </div>
      )}

      {/* M15: the classroom result-code fallback — hidden entirely when no
          room is on the link (infra around the unchanged game). */}
      <RoomFinishPanel />

      {onSeeScoreboard && (
        <ChunkyButton testId="board-open" onClick={() => onSeeScoreboard?.()}>
          See the scoreboard →
        </ChunkyButton>
      )}

      {won && (
        <ChunkyButton
          testId="franchise-enter"
          onClick={() => dispatch({ type: 'enterFranchise' })}
        >
          Send the recipe to four franchise kitchens →
        </ChunkyButton>
      )}
      <ChunkyButton
        ghost
        testId="campaign-restart"
        onClick={() => dispatch({ type: 'restartCampaign' })}
      >
        Bake the whole thing again
      </ChunkyButton>
    </div>
  );
}

/* ============================================================================
 * Defensive mode — any other stage (kitchen): the Jury tab is not in the
 * scene tabs any more, but the scene stays honest if it ever mounts early.
 * ========================================================================== */

function JuryWaiting() {
  return (
    <div style={STAGE_STYLE}>
      <Panel title="The jury">
        <p style={{ margin: 0, color: 'var(--cocoa)', fontSize: 14 }}>
          The jury takes the stage at the end of each round.
        </p>
      </Panel>
    </div>
  );
}

/**
 * Jury — M05 scene. One component, three real modes by campaign.stage:
 * 'jury' → the round-end tasting; 'campaignEnd' → the won/lost conclusion;
 * anything else → a defensive waiting panel. Reads state via useGame(),
 * dispatches only (no game logic here).
 */
export function Jury({ onSeeScoreboard }: { onSeeScoreboard?: () => void }) {
  const { state } = useGame();
  const stage = state.campaign.stage;

  if (stage === 'jury') return <JuryTasting />;
  if (stage === 'campaignEnd')
    return <CampaignEnd onSeeScoreboard={onSeeScoreboard} />;
  return <JuryWaiting />;
}
