import type { ReactNode } from 'react';
import './CommentCard.css';

/**
 * CommentCard — one small rounded well showing a single tasting comment
 * (STYLE.md: comment wells on --panel-soft, sliding in). Used by the
 * TastingMap scene and the Test Oven insight display.
 */
export function CommentCard({
  title,
  children,
}: {
  /** Small heading above the comment, e.g. the cell's score line. */
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="comment-card" role="note">
      {title && <span className="comment-card__title">{title}</span>}
      <p className="comment-card__text">{children}</p>
    </div>
  );
}
