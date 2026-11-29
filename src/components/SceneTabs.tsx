/** Rounded scene tabs directly under the top bar; the active tab merges
 *  visually with the page background (STYLE.md §2). Tap targets ≥ 44px.
 *  `icons` maps scene names to a pixel icon shown before the label (owner
 *  feedback: recognizable per-scene symbols so scenes read at a glance). */
export function SceneTabs({
  scenes,
  active,
  onSelect,
  icons,
}: {
  scenes: string[];
  active: string;
  onSelect: (scene: string) => void;
  icons?: Record<string, React.ReactNode>;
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
        const icon = icons?.[scene];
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
            {icon && (
              <span aria-hidden style={{ marginRight: 6 }}>
                {icon}
              </span>
            )}
            {scene}
          </button>
        );
      })}
    </nav>
  );
}
