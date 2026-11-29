import type { ReactNode } from 'react';

/**
 * TrayPopup — the fixed bottom-right popup when a bake lands, restyled to
 * the pixel-art direction (square chunky card, near-black pixel border,
 * stepped pop-in via .bb-pop-in). Doubles as the milestone/improvement
 * celebratory popup (deferred feedback-item fold-in, 2026-11-29): a
 * milestone gets a trophy icon and a bold celebratory title. role=status,
 * auto-dismiss owned by the shell.
 */
export interface PopupData {
  /** Milestone headline (improvement/first popups); plain toast when null. */
  milestoneTitle: string | null;
  icon: ReactNode;
  /** e.g. "Test Oven" */
  ovenLabel: string;
  meanScore: number | null;
}

export function TrayPopup({
  popup,
  onOpenMap,
  onLater,
}: {
  popup: PopupData;
  onOpenMap: () => void;
  onLater: () => void;
}) {
  return (
    <div
      role="status"
      className="bb-pop-in"
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        zIndex: 20,
        maxWidth: 320,
        padding: '12px 14px',
        background: 'var(--panel)',
        borderRadius: 0,
        border: '3px solid var(--px-outline)',
        boxShadow: '0 0 0 3px var(--choc), var(--shadow-panel)',
        display: 'grid',
        gap: 6,
      }}
    >
      <strong
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 800,
          fontSize: 15,
          color: 'var(--choc)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {popup.icon}
        {popup.milestoneTitle ?? `${popup.ovenLabel} tray is done!`}
      </strong>
      {popup.meanScore !== null && (
        <span style={{ fontSize: 14, color: 'var(--cocoa)' }}>
          Average score:{' '}
          <strong
            style={{
              color: 'var(--accent-dark)',
              fontSize: 19, /* large text (≥18.66px bold) → the 3:1 accent floor applies (§9) */
              fontWeight: 800,
            }}
          >
            {Math.round(popup.meanScore)}
          </strong>
        </span>
      )}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          onClick={onOpenMap}
          style={{
            minHeight: 44,
            padding: '8px 14px',
            cursor: 'pointer',
            border: '2px solid var(--px-outline)',
            borderRadius: 0,
            background: 'var(--choc)', /* dark pixel button: --panel label = 10:1 (§9) */
            boxShadow: '0 3px 0 var(--px-outline)',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: 'var(--panel)',
          }}
        >
          Open the Tasting Map →
        </button>
        <button
          onClick={onLater}
          style={{
            minHeight: 44,
            padding: '8px 14px',
            cursor: 'pointer',
            border: '2px solid var(--px-outline)',
            borderRadius: 0,
            background: 'var(--panel-soft)',
            boxShadow: '0 3px 0 var(--tan)',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: 'var(--choc)',
          }}
        >
          Later
        </button>
      </div>
    </div>
  );
}
