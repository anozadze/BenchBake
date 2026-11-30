import { useId } from 'react';
import type { ReactNode } from 'react';
import { PixelFromEmoji } from './pixel';

import { playCue } from '../game/audio';
import './Slider.css';

/**
 * Slider — the universal batter-tuning input (STYLE.md §2): accent-colored
 * thumb, label + value readout, ≥44px touch target, keyboard-reachable.
 * `icon` shows a small emoji before the label (dial/ingredient symbols,
 * owner feedback 2026-11-29); `footer` renders extra content under the input
 * (e.g. the quantity pictograms).
 * M11: every step the thumb crosses plays the soft `ui-tick` cue
 * (docs/audio-design.md §2 "slider tick").
 */
export function Slider({
  label,
  value,
  onChange,
  hint,
  icon,
  footer,
}: {
  label: string;
  /** Current value 0–100. */
  value: number;
  onChange: (value: number) => void;
  /** Optional one-line help under the label. */
  hint?: string;
  /** Optional emoji shown before the label. */
  icon?: string;
  /** Optional extra content under the input. */
  footer?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="slider">
      <div className="slider__head">
        <label className="slider__label" htmlFor={id}>
          {icon && (
            <span aria-hidden style={{ marginRight: 6, display: 'inline-flex', alignItems: 'center' }}>
              <PixelFromEmoji emoji={icon} size={16} />
            </span>
          )}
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
        onChange={(e) => {
          playCue('ui-tick'); // M11: one soft tick per step crossed
          onChange(Number(e.target.value));
        }}
      />
      {footer}
    </div>
  );
}
