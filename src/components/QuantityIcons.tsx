import { PixelFromEmoji } from './pixel';

/**
 * QuantityIcons — small physical-quantity pictograms under an ingredient
 * slider (owner feedback 2026-11-29: "the values 0–100 have no clear physical
 * meaning"). The value maps to 1–5 icons in 20-point buckets (e.g. 1 egg at
 * 0–20, 5 eggs at 80–100); the unfilled remainder is shown dimmed, so the row
 * doubles as a chunky gauge. Restyled to the pixel-art direction: each emoji
 * symbol renders as its pixel icon via the shared alias table. Pure
 * presentation.
 */
export function QuantityIcons({ icon, value }: { icon: string; value: number }) {
  const filled = Math.min(5, Math.max(1, Math.floor(value / 20) + 1));
  return (
    <span
      aria-hidden
      style={{
        display: 'block',
        marginTop: 2,
        lineHeight: 1,
        userSelect: 'none',
      }}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} style={{ opacity: i < filled ? 1 : 0.25, marginRight: 4 }}>
          <PixelFromEmoji emoji={icon} size={15} />
        </span>
      ))}
    </span>
  );
}
