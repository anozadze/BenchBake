import type { FailureInfo } from '../game/failures';
import './InsightCard.css';
import { PixelFromEmoji } from './pixel';

/**
 * InsightCard — the failure-diagnostics card (STYLE.md §7 component
 * inventory). A warm, rounded panel (never red-alarm) that shows a failure
 * state's emoji + title + headline prominently, then what happened, then the
 * lessons as a friendly "What to remember:" list. Failure screens are always
 * teaching something (AGENT.md tone rules); flaw wording may use --bad
 * sparingly inside the copy itself, never as alarm styling.
 *
 * Pure presentation: all content comes in as a FailureInfo; the scene decides
 * when to show it.
 */
export function InsightCard({
  failure,
  titleTestId,
}: {
  failure: FailureInfo;
  /** Optional stable test hook for the title heading (e2e harness). */
  titleTestId?: string;
}) {
  return (
    <section className="insight-card" aria-labelledby={titleTestId ?? undefined}>
      <div className="insight-card__emoji" aria-hidden="true">
        <PixelFromEmoji emoji={failure.emoji} size={44} />
      </div>
      <h1 className="insight-card__title" data-testid={titleTestId}>
        {failure.title}
      </h1>
      <p className="insight-card__headline">{failure.headline}</p>
      <p className="insight-card__body">{failure.whatHappened}</p>

      <h2 className="insight-card__lessons-title">What to remember:</h2>
      <ul className="insight-card__lessons">
        {failure.lessons.map((lesson) => (
          <li key={lesson} className="insight-card__lesson">
            {lesson}
          </li>
        ))}
      </ul>
    </section>
  );
}
