import type { ReactNode } from 'react';

/** Rounded card per STYLE.md, re-skinned Warm Bakery (M12 §12): paper fill,
 *  hairline --wb-border, soft warm shadow (the demo's card look). */
export function Panel({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section
      style={{
        background: 'var(--panel)',
        borderRadius: 'var(--radius)',
        border: '1.5px solid var(--wb-border)',
        boxShadow: 'var(--wb-shadow)',
        padding: '16px 18px',
      }}
    >
      {title && (
        <h2 style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700 }}>
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
