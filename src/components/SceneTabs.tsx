/** Rounded scene tabs directly under the top bar (STYLE.md §2, re-skinned to
 *  Warm Bakery at M12: pill cards — the active tab is a warm --wb-tab card
 *  with a hairline border and soft shadow). Tap targets ≥ 44px.
 *  `icons` maps scene names to a pixel icon shown before the label (owner
 *  feedback: recognizable per-scene symbols; M12 demotes the pixel renderer
 *  to icons/small glyphs, so these stay pixel). */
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
            className="scene-tab"
            onClick={() => onSelect(scene)}
            aria-current={isActive ? 'page' : undefined}
            style={{
              minHeight: 44,
              padding: '8px 16px',
              cursor: 'pointer',
              borderRadius: 14,
              border: isActive ? '2px solid var(--wb-tab-border)' : '2px solid transparent',
              fontFamily: 'var(--font-display)',
              fontSize: 15,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              background: isActive ? 'var(--wb-tab)' : 'transparent',
              boxShadow: isActive ? 'var(--wb-shadow)' : 'none',
              /* active label --choc on --wb-tab = 11.5:1; inactive --cocoa on the
                 page tiles = 6.6:1 (§9 floors, M12 audit) */
              color: isActive ? 'var(--choc)' : 'var(--cocoa)',
              transition: 'background 200ms ease, color 200ms ease, box-shadow 200ms ease',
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
