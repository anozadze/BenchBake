import type { ReactNode } from 'react';

/**
 * OvenWindow — the rounded oven door (STYLE.md §7): 8px solid --choc border,
 * radial oven glow inside. --oven-dark is the ONE sanctioned dark context in
 * the UI, so all text placed inside must use --oven-text. Used by the Test
 * Oven scene now; Service Oven and Competition Kitchen later.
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
        gap: 8,
        textAlign: 'center',
        color: 'var(--oven-text)',
      }}
    >
      {children}
    </div>
  );
}
