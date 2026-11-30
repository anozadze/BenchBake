import type { ReactNode } from 'react';

/**
 * TrayPopup — the fixed bottom-right popup when a bake lands, re-skinned to
 * Warm Bakery (M12): rounded card, soft warm shadow, hairline border, smooth
 * pop-in (.bb-pop-in). Doubles as the milestone/improvement celebratory popup
 * (first tray ever, first tray per oven, new-best trays). role=status,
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
        borderRadius: 18,
        border: '1.5px solid var(--wb-border)',
        boxShadow: 'var(--wb-shadow)',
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
            border: 'none',
            borderRadius: 14,
            background: 'var(--wb-shade)', /* new primary fill: white label 4.79:1 (§9, M12) */
            boxShadow: '0 3px 0 var(--wb-deep)',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: '#ffffff',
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
            border: 'none',
            borderRadius: 14,
            background: 'var(--panel-soft)',
            boxShadow: '0 3px 0 var(--tan)',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 14,
            color: 'var(--cocoa)',
          }}
        >
          Later
        </button>
      </div>
    </div>
  );
}
