import type { ReactNode } from 'react';

/**
 * OvenWindow — the rounded oven door (STYLE.md §7): 8px solid --choc border,
 * radial oven glow inside. --oven-dark is the ONE sanctioned dark context in
 * the UI, so all text placed inside must use --oven-text. The glow peaks in
 * --accent (2.3:1 behind text — STYLE.md §9), so children sit on a dark
 * inset well (--oven-dark at 65%) that keeps the glow visible around them
 * while restoring ≥4.5:1 text contrast. Used by Test Oven and Service Oven.
 */
export function OvenWindow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        borderRadius: 20,
        border: '8px solid var(--choc)',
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
          background: 'rgba(60, 36, 19, 0.65)',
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
