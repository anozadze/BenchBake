import { useEffect, useRef, useState } from 'react';

import {
  APRONS,
  HAIR_COLORS,
  HAIRSTYLES,
  PRESETS,
  SKINS,
  resolveAvatar,
  type AvatarChoice,
} from '../game/avatar';

import { ApronSwatch, BakerFigure, CircleSwatch, HeadSwatch } from './characters';

import { ChunkyButton } from './ChunkyButton';

/**
 * AvatarEditor — the full baker editor as a MENU overlay (owner pick
 * 2026-11-30 late: "entering avatar selection from the main menu opens a full
 * editor overlay"; layout inspired by the owner's screenshot but adapted to
 * Warm Bakery flat-2D — NOT its colors/3D):
 *
 *   left   category menu — small line icons + label + chevron (44px rows)
 *   center grid of square rounded option thumbnails (one per option; the
 *          selected tile gets a clear 3px --wb-shade selection border)
 *   right  LARGE live character preview (flat-2D front view on a subtle
 *          platform) with a rounded "Finished editing" pill beneath
 *
 * Categories are adapted to our matrix: Presets, Skin, Hairstyle, Hair
 * color, Apron. Keyboard reachable (native buttons, Esc closes, Tab trapped
 * in the dialog, focus returns to the opener on close), all targets ≥ 44px,
 * STYLE.md §9 contrast pairs only (choc/cocoa inks on panel fills; the
 * primary pill is --wb-shade + white = 4.78:1), and the three zones stack
 * vertically on narrow screens (phone 400×850).
 *
 * HARNESS CONTRACT: the option buttons keep the EXACT existing data-testids
 * (`avatar-picker` container + `avatar-preset-*` / `avatar-skin-*` /
 * `avatar-hair-*` / `avatar-haircolor-*` / `avatar-apron-*`), so any e2e
 * that picks avatars keeps working — it just needs to open the editor first
 * (`start-edit-avatar` on the start screen).
 */

type Category = 'presets' | 'skin' | 'hair' | 'hairColor' | 'apron';

interface CategoryDef {
  id: Category;
  label: string;
  /** Small line icon, stroke style, --cocoa (aria-hidden). */
  icon: React.JSX.Element;
}

const ICON_PROPS = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'var(--cocoa)',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

const CATEGORIES: CategoryDef[] = [
  {
    id: 'presets',
    label: 'Presets',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3.5l2.1 5.4 5.4 2.1-5.4 2.1L12 18.5l-2.1-5.4-5.4-2.1 5.4-2.1z" />
      </svg>
    ),
  },
  {
    id: 'skin',
    label: 'Skin',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="12" r="8" />
        <path d="M9 13.5q3 2.4 6 0" />
      </svg>
    ),
  },
  {
    id: 'hair',
    label: 'Hairstyle',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="13" r="6" />
        <path d="M6.5 11.5C7 7.5 9.5 5 12 5s5 2.5 5.5 6.5" />
      </svg>
    ),
  },
  {
    id: 'hairColor',
    label: 'Hair color',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 3.5c3 3.8 5.5 6.6 5.5 9.5a5.5 5.5 0 1 1-11 0c0-2.9 2.5-5.7 5.5-9.5z" />
      </svg>
    ),
  },
  {
    id: 'apron',
    label: 'Apron',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M8 4h8v4l-1.2 12H9.2L8 8z" />
        <path d="M8 4l2 4M16 4l-2 4" />
      </svg>
    ),
  },
];

const CHEVRON = (
  <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--cocoa)" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

export function AvatarEditor({
  value,
  onPick,
  onClose,
}: {
  value: AvatarChoice;
  onPick: (patch: Partial<AvatarChoice>) => void;
  onClose: () => void;
}) {
  const resolved = resolveAvatar(value);
  const [cat, setCat] = useState<Category>('presets');
  const dialogRef = useRef<HTMLDivElement>(null);

  // Focus the dialog on open; Esc closes; Tab stays inside the dialog.
  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !dialogRef.current.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const tile = (testId: string, label: string, pressed: boolean, onClick: () => void, swatch: React.JSX.Element) => (
    <button
      key={testId}
      type="button"
      data-testid={testId}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      onClick={onClick}
      className="avatar-editor__tile"
      style={{
        border: pressed ? '3px solid var(--wb-shade)' : '2px solid var(--wb-border)',
        background: pressed ? 'var(--wb-tab)' : 'var(--panel-soft)',
      }}
    >
      <span style={{ display: 'inline-flex' }} aria-hidden>
        {swatch}
      </span>
      <span className="avatar-editor__tile-label" style={{ color: pressed ? 'var(--choc)' : 'var(--cocoa)' }}>
        {label}
      </span>
    </button>
  );

  let tiles: React.JSX.Element[] = [];
  if (cat === 'presets') {
    tiles = PRESETS.map((p) =>
      tile(
        `avatar-preset-${p.id}`,
        p.label,
        resolved.presetId === p.id,
        () => onPick({ ...p.choice }),
        <HeadSwatch skin={SKINS[p.choice.skin].hex} hairId={HAIRSTYLES[p.choice.hair].id} hairColor={HAIR_COLORS[p.choice.hairColor].hex} />,
      ),
    );
  } else if (cat === 'skin') {
    tiles = SKINS.map((s, i) =>
      tile(`avatar-skin-${s.id}`, s.label, value.skin === i, () => onPick({ skin: i }), <CircleSwatch hex={s.hex} />),
    );
  } else if (cat === 'hair') {
    tiles = HAIRSTYLES.map((h, i) =>
      tile(
        `avatar-hair-${h.id}`,
        h.label,
        value.hair === i,
        () => onPick({ hair: i }),
        <HeadSwatch skin={SKINS[value.skin].hex} hairId={h.id} hairColor={HAIR_COLORS[value.hairColor].hex} />,
      ),
    );
  } else if (cat === 'hairColor') {
    tiles = HAIR_COLORS.map((h, i) =>
      tile(`avatar-haircolor-${h.id}`, h.label, value.hairColor === i, () => onPick({ hairColor: i }), <CircleSwatch hex={h.hex} />),
    );
  } else {
    tiles = APRONS.map((a, i) =>
      tile(`avatar-apron-${a.id}`, a.label.replace(' apron', ''), value.apron === i, () => onPick({ apron: i }), <ApronSwatch apron={a.apron} strap={a.strap} />),
    );
  }

  return (
    <div
      className="avatar-editor"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(46,26,12,0.62)', // the sanctioned warm dim (STYLE.md §6/§11)
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Customize your baker"
        data-testid="avatar-editor"
        tabIndex={-1}
        className="avatar-editor__dialog"
      >
        <div className="avatar-editor__head">
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 19, color: 'var(--choc)' }}>
            Customize your baker
          </h2>
          <span style={{ fontSize: 12, color: 'var(--cocoa)' }}>Esc closes</span>
        </div>

        {/* left: category menu — line icon + label + chevron */}
        <nav aria-label="Avatar categories" className="avatar-editor__cats">
          {CATEGORIES.map((c) => {
            const active = cat === c.id;
            return (
              <button
                key={c.id}
                type="button"
                data-testid={`avatar-editor-cat-${c.id}`}
                aria-pressed={active}
                onClick={() => setCat(c.id)}
                style={{
                  minHeight: 44,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  padding: '6px 10px',
                  borderRadius: 12,
                  cursor: 'pointer',
                  border: active ? '2.5px solid var(--wb-shade)' : '2px solid var(--wb-border)',
                  background: active ? 'var(--wb-tab)' : 'var(--panel-soft)',
                  color: active ? 'var(--choc)' : 'var(--cocoa)',
                  fontFamily: 'var(--font-body)',
                  fontWeight: 700,
                  fontSize: 13.5,
                  textAlign: 'left',
                }}
              >
                {c.icon}
                <span style={{ flex: 1 }}>{c.label}</span>
                {CHEVRON}
              </button>
            );
          })}
        </nav>

        {/* center: square rounded option thumbnails, selected gets the border */}
        <div
          data-testid="avatar-picker"
          role="group"
          aria-label={CATEGORIES.find((c) => c.id === cat)?.label ?? 'Options'}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))',
            gap: 10,
            alignContent: 'start',
            alignSelf: 'start',
          }}
        >
          {tiles}
        </div>

        {/* right: LARGE live preview on a subtle platform + Finished pill */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <svg
            viewBox="0 0 200 320"
            data-testid="avatar-editor-preview"
            role="img"
            aria-label="Live preview of your baker"
            className="avatar-editor__figure"
          >
            {/* subtle platform */}
            <ellipse cx="100" cy="298" rx="80" ry="12" fill="var(--wb-tile-b)" stroke="var(--wb-border)" strokeWidth={2} />
            <ellipse cx="100" cy="295" rx="62" ry="8" fill="rgba(90,55,20,0.10)" />
            <g transform="translate(35.2 30.4) scale(1.8)">
              <BakerFigure variant={resolved} pose="stand" />
            </g>
          </svg>
          <ChunkyButton testId="avatar-editor-done" onClick={onClose}>
            Finished editing
          </ChunkyButton>
        </div>
      </div>
      <style>{`
        /* Base (desktop) layout lives HERE, not inline, so the phone media
           query below can actually override it (inline styles would win). */
        .avatar-editor__dialog {
          background: var(--panel);
          border-radius: 20px;
          border: 1.5px solid var(--wb-border);
          outline: 3px solid var(--choc);
          box-shadow: var(--wb-shadow);
          width: min(100%, 980px);
          max-height: 94vh;
          overflow-y: auto;
          padding: 16px 18px 18px;
          display: grid;
          grid-template-columns: 190px minmax(0, 1fr) 250px;
          gap: 14px;
        }
        .avatar-editor__head {
          grid-column: 1 / -1;
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 10px;
        }
        .avatar-editor__cats {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .avatar-editor__figure {
          width: 170px;
          height: auto;
          max-height: 300px;
          overflow: visible;
        }
        .avatar-editor__tile {
          aspect-ratio: 1;
          min-width: 44px;
          min-height: 44px;
          border-radius: 14px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 3px;
          padding: 6px 4px;
        }
        .avatar-editor__tile-label {
          font-family: var(--font-body);
          font-weight: 700;
          font-size: 10.5px;
          line-height: 1.1;
          text-align: center;
        }
        .avatar-editor__dialog :focus-visible {
          outline: 3px solid var(--accent-dark);
          outline-offset: 2px;
        }
        .avatar-editor__dialog .chunky-btn {
          border-radius: 999px; /* the "Finished editing" pill */
          padding-left: 22px;
          padding-right: 22px;
        }
        /* phone (400x850): the three zones stack vertically — the category
           menu becomes a wrapping chip row, the grid stays a grid, the large
           preview + Finished pill go beneath */
        @media (max-width: 760px) {
          .avatar-editor__dialog {
            grid-template-columns: minmax(0, 1fr);
            padding: 12px 14px 14px;
          }
          .avatar-editor__cats {
            flex-direction: row;
            flex-wrap: wrap;
          }
          .avatar-editor__cats button {
            flex: 1 1 30%;
          }
          .avatar-editor__figure {
            width: 120px;
            max-height: 200px;
          }
        }
      `}</style>
    </div>
  );
}
