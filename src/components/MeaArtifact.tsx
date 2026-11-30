import { Panel } from './Panel';
import { ChunkyButton } from './ChunkyButton';
import { protocolSheetLines, type MeaArtifact } from '../game/mea';
import { MAX_TIER, bakerTitle, tierLabel, type BakerProfile } from '../game/profile';

/**
 * M18 MEA artifact panel — the player's protocol sheet + post-bake
 * justification, shown at the jury reveal NEXT TO the official tasting map
 * (draft answer 3). Formative/ungraded: the copy says so; scoring never
 * reads this data. STYLE.md tokens only: --choc/--cocoa text on --panel.
 */
export function MeaArtifactPanel({ mea }: { mea: MeaArtifact }) {
  return (
    <div style={{ width: '100%' }}>
      <Panel title="Your protocol sheet — filed before the bake">
        <div data-testid="mea-artifact">
          <p style={{ margin: '0 0 8px', color: 'var(--cocoa)', fontSize: 13 }}>
            {mea.sheet.roundLabel} — written down before the big oven ran blind.
          </p>
          <ol
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 6,
              color: 'var(--cocoa)', // 7.63:1 on --panel (§9)
              fontSize: 14,
            }}
          >
            {protocolSheetLines(mea.sheet).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <p style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 14 }}>
            <strong style={{ color: 'var(--choc)' }}>After the bake:</strong>{' '}
            {mea.justification
              ? `“${mea.justification}”`
              : 'no note written — the tray speaks for itself.'}
          </p>
          <p style={{ margin: '8px 0 0', color: 'var(--cocoa)', fontSize: 12 }}>
            For the record only — the jury scores the tray, not the words.
          </p>
        </div>
      </Panel>
    </div>
  );
}

/**
 * M18 persistent baker profile card (campaign end): rank/title per
 * certification + best scores, the current replay tier, and the next-tier
 * replay action. Pure presentation of save-carried state.
 */
export function BakerProfileCard({
  profile,
  onNextTier,
}: {
  profile: BakerProfile;
  onNextTier?: () => void;
}) {
  const canNext = profile.tier < MAX_TIER;
  return (
    <div style={{ width: '100%' }} data-testid="baker-profile">
      <Panel title="Your baker profile">
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
            display: 'grid',
            gap: 6,
            color: 'var(--cocoa)', // 7.63:1 on --panel (§9)
            fontSize: 14,
          }}
        >
          <li>
            <strong style={{ color: 'var(--choc)' }}>Rank:</strong> {bakerTitle(profile)}
          </li>
          <li>
            <strong style={{ color: 'var(--choc)' }}>Stage:</strong> {tierLabel(profile.tier)}
          </li>
          <li>
            Campaigns: {profile.campaignsWon} won of {profile.campaignsPlayed} played
          </li>
          <li>Best final score: {profile.bestFinalScore}</li>
          <li>Certifications: {profile.certifiedCount}</li>
        </ul>
        {onNextTier && canNext && (
          <div style={{ marginTop: 12 }}>
            <ChunkyButton testId="next-tier" onClick={onNextTier}>
              {`Take on ${tierLabel(profile.tier + 1)} →`}
            </ChunkyButton>
            <p style={{ margin: '8px 0 0', color: 'var(--cocoa)', fontSize: 12 }}>
              Replay the campaign with a busier kitchen — same ovens, higher rush.
            </p>
          </div>
        )}
        {onNextTier && !canNext && (
          <p style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 12 }}>
            You have reached the top stage — bake it again any time.
          </p>
        )}
      </Panel>
    </div>
  );
}
