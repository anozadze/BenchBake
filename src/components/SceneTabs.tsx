/** Rounded scene tabs directly under the top bar; the active tab merges
 *  visually with the page background (STYLE.md §2). Tap targets ≥ 44px. */
export function SceneTabs({
  scenes,
  active,
  onSelect,
}: {
  scenes: string[];
  active: string;
  onSelect: (scene: string) => void;
}) {
  return (
    <nav
      aria-label="Scenes"
      style={{
        display: 'flex',
        gap: 6,
        padding: '2px 12px 0',
        overflowX: 'auto',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {scenes.map((scene) => {
        const isActive = scene === active;
        return (
          <button
            key={scene}
            onClick={() => onSelect(scene)}
            aria-current={isActive ? 'page' : undefined}
            style={{
              minHeight: 44,
              padding: '8px 16px',
              border: 'none',
              cursor: 'pointer',
              borderRadius: '14px 14px 0 0',
              fontFamily: 'var(--font-display)',
              fontSize: 15,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              background: isActive ? 'transparent' : 'var(--panel-soft)',
              color: isActive ? 'var(--accent-dark)' : 'var(--cocoa)', /* accent-dark: contrast on cream */
              transition: 'background 200ms ease, color 200ms ease',
            }}
          >
            {scene}
          </button>
        );
      })}
    </nav>
  );
}
