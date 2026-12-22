import type { Ingredient } from "../sim/bake";
import { MAX_SCOOPS } from "../sim/bake";

/** Small drawn pictogram of one ingredient. */
export function IngredientIcon({ kind, size = 26 }: { kind: Ingredient; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": true } as const;
  if (kind === "chocolate")
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="16" rx="3" fill="#6b3f26" stroke="#3d2314" strokeWidth="1.5" />
        <path d="M12 4v16M3 12h18" stroke="#3d2314" strokeWidth="1.3" />
        <path d="M5.5 7h4M14.5 7h4" stroke="#9a6846" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  if (kind === "flour")
    return (
      <svg {...common}>
        <path d="M12 22V9" stroke="#b9862f" strokeWidth="1.6" strokeLinecap="round" />
        {[5, 9.5, 14].map((y) => (
          <g key={y} fill="#e9bd55" stroke="#b9862f" strokeWidth="1">
            <ellipse cx="8.3" cy={y + 1.5} rx="2.1" ry="3.3" transform={`rotate(-32 8.3 ${y + 1.5})`} />
            <ellipse cx="15.7" cy={y + 1.5} rx="2.1" ry="3.3" transform={`rotate(32 15.7 ${y + 1.5})`} />
          </g>
        ))}
        <ellipse cx="12" cy="4" rx="2" ry="3" fill="#e9bd55" stroke="#b9862f" strokeWidth="1" />
      </svg>
    );
  if (kind === "eggs")
    return (
      <svg {...common}>
        <path d="M12 2.5c4 0 7.5 6.2 7.5 11.2a7.5 7.5 0 0 1-15 0C4.5 8.7 8 2.5 12 2.5Z" fill="#fbf1dc" stroke="#b98f5d" strokeWidth="1.5" />
        <path d="M8 12.5c0-2.6 1.2-4.9 2.6-6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M3 10.5 8 6h11l2 3.5v8H3Z" fill="#f4d35e" stroke="#b98b1e" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3 10.5h18M8 6l-1.5 4.5" stroke="#b98b1e" strokeWidth="1.3" />
      <path d="M13 10.5v7" stroke="#fbe9a0" strokeWidth="1.4" />
    </svg>
  );
}

/** Five pictograms as a chunky gauge of how many scoops are in the mix. */
export function QuantityIcons({ kind, scoops }: { kind: Ingredient; scoops: number }) {
  const filled = Math.min(5, Math.ceil((scoops / MAX_SCOOPS) * 5));
  return (
    <span className="qty" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className={i < filled ? "" : "dim"}>
          <IngredientIcon kind={kind} size={13} />
        </span>
      ))}
    </span>
  );
}
