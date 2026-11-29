import type { ReactNode } from 'react';

/**
 * OvenWindow — the oven door (STYLE.md §7), restyled to the pixel-art
 * direction (2026-11-29): square chunky corners, a near-black pixel frame
 * with a chocolate outer ring, radial oven glow inside. --oven-dark is the
 * ONE sanctioned dark context in the UI, so all text placed inside must use
 * --oven-text. The glow peaks in --accent (2.3:1 behind text — STYLE.md §9),
 * so children sit on a dark inset well (--oven-dark at 65%) that keeps the
 * glow visible around them while restoring ≥4.5:1 text contrast. Used by
 * Test Oven and Service Oven.
 */
export function OvenWindow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        borderRadius: 0,
        border: '8px solid var(--px-outline)',
        boxShadow: '0 0 0 4px var(--choc), var(--shadow-panel)',
        background:
          'radial-gradient(circle at 50% 42%, var(--accent) 0%, var(--oven-warm) 48%, var(--oven-dark) 100%)',
        padding: '24px 16px',
        minHeight: 180,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          background: 'rgba(32, 32, 32, 0.65)',
          borderRadius: 14,
          padding: '14px 20px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          color: 'var(--oven-text)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
