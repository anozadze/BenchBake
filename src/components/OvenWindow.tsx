import type { ReactNode } from 'react';

/**
 * OvenWindow — the oven-door stage (STYLE.md §7), re-skinned to Warm Bakery
 * (M12): rounded corners, a chocolate frame with a soft outer ring, radial
 * oven glow inside (--wb palette). --oven-dark is the ONE sanctioned dark
 * context in the UI, so children sit on a dark inset well that keeps the glow
 * visible around them while text keeps ≥4.5:1 (--oven-text on the well ≈ 5.7:1
 * over the --wb-orange glow — audited in the M12 self-audit row).
 * Used by Test Oven and Service Oven.
 */
export function OvenWindow({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        borderRadius: 18,
        border: '6px solid var(--choc)',
        outline: '2px solid var(--wb-border)',
        boxShadow: 'var(--wb-shadow)',
        background:
          'radial-gradient(circle at 50% 42%, var(--wb-amber) 0%, var(--wb-orange) 46%, var(--oven-dark) 100%)',
        padding: '20px 14px',
        minHeight: 180,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 10,
      }}
    >
      <div
        style={{
          background: 'rgba(32, 24, 16, 0.65)',
          borderRadius: 14,
          padding: '12px 18px',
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
