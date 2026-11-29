import { useId } from 'react';
import './Slider.css';

/**
 * Slider — the universal batter-tuning input (STYLE.md §2): accent-colored
 * thumb, label + value readout, ≥44px touch target, keyboard-reachable.
 */
export function Slider({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  /** Current value 0–100. */
  value: number;
  onChange: (value: number) => void;
  /** Optional one-line help under the label. */
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="slider">
      <div className="slider__head">
        <label className="slider__label" htmlFor={id}>
          {label}
        </label>
        <output className="slider__value" htmlFor={id} aria-live="polite">
          {Math.round(value)}
        </output>
      </div>
      {hint && <span className="slider__hint">{hint}</span>}
      <input
        id={id}
        className="slider__input"
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
