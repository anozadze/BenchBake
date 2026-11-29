import type { ReactNode } from 'react';

/** Rounded card per STYLE.md: radius 16–20px, soft offset shadow. */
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
        boxShadow: 'var(--shadow-panel)',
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
