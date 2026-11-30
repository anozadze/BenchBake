import { OVEN_RUN_SECONDS } from '../game/store';
import { PixelIcon } from './pixel';

/**
 * FlowCard — the "How a round flows" primer (owner feedback pass #1), now
 * PERSISTENT across all kitchen scenes (deferred-item fold-in, 2026-11-29):
 * rendered by the shell under the hint bar, collapsible anywhere so it never
 * crowds a scene it isn't needed on. Open state is shell-owned and survives
 * scene switches. Read-only presentation: OVEN_RUN_SECONDS is a constant.
 */
export function FlowCard({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <div
      style={{
        margin: '10px 16px 0',
        background: 'var(--panel)',
        borderRadius: 'var(--radius)',
        border: '1.5px solid var(--wb-border)',
        boxShadow: 'var(--wb-shadow)',
        overflow: 'hidden',
      }}
    >
      <button
        onClick={onToggle}
        aria-expanded={open}
        style={{
          minHeight: 44,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 14px',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 15,
          color: 'var(--choc)',
          textAlign: 'left',
        }}
      >
        <PixelIcon name="bowl" size={18} />
        How a round flows
        <span style={{ marginLeft: 'auto', color: 'var(--cocoa)' }}>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <div style={{ padding: '0 14px 12px' }}>
          <p
            style={{
              margin: '0 0 10px',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: 15,
              color: 'var(--choc)',
            }}
          >
            <PixelIcon name="bowl" size={16} /> Mix → <PixelIcon name="flame" size={16} /> Bake →{' '}
            <PixelIcon name="map" size={16} /> Taste → tweak and repeat
          </p>
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 6,
              color: 'var(--cocoa)',
              fontSize: 14,
            }}
          >
            <li>
              <PixelIcon name="ovensmall" size={16} /> <strong>Test Oven</strong> —{' '}
              {OVEN_RUN_SECONDS.test}s · one perfect piece that tells you everything about your
              mix. Cheap learning.
            </li>
            <li>
              <PixelIcon name="tray" size={16} /> <strong>Service Oven</strong> —{' '}
              {OVEN_RUN_SECONDS.service}s · a real tray you can peek at through the window. The
              workhorse.
            </li>
            <li>
              <PixelIcon name="trophy" size={16} /> <strong>Competition Kitchen</strong> —{' '}
              {OVEN_RUN_SECONDS.competition}s · the official tray the jury counts — and it never
              lets you peek.
            </li>
          </ul>
          <p style={{ margin: '10px 0 0', color: 'var(--cocoa)', fontSize: 13 }}>
            All three run at once — each bake costs its seconds from the shared round timer, so
            spend them where you learn the most.
          </p>
        </div>
      )}
    </div>
  );
}
