import type { ReactNode } from 'react';
import { Panel } from '../components/Panel';

/** Shared placeholder body for M01 scene stubs — no game content yet. */
export function ScenePlaceholder({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <div style={{ padding: '16px 16px 32px' }}>
      <h1 style={{ margin: '0 0 12px', fontSize: 19 }}>{title}</h1>
      <Panel title="Placeholder">
        <p style={{ margin: 0, color: 'var(--cocoa)' }}>{note}</p>
        {children}
      </Panel>
    </div>
  );
}
