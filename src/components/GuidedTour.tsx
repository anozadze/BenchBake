import { useCallback, useEffect, useRef, useState } from 'react';
import type { TourStep } from '../game/tour';
import { stepAnnouncement } from '../game/tour';
import { cancelSpeech, speak } from '../game/speech';
import { useGame } from '../game/store';
import './GuidedTour.css';

/**
 * GuidedTour — the spotlight overlay (M14). Walks the REAL scenes: the shell
 * navigates on step change (this component reports steps via onStepChange),
 * and each step dims the page except a rounded hole around the step's
 * `data-tour` target.
 *
 * Mechanics (M14 scope 5 + STYLE.md §9):
 *   - Keyboard: Esc skips, ArrowRight/ArrowLeft move, Tab is trapped inside
 *     the step card (the page behind is click-blocked and inert to focus).
 *   - Focus moves to the step CARD (not the raw target): a focused slider
 *     would eat the arrow keys, and focusing a button could fire it mid-tour.
 *     The card names and describes the target, so keyboard/SR users land on
 *     the step's subject either way (logged in DECISIONS.md).
 *   - Step changes are announced via aria-live (visually hidden region).
 *   - Targets are found after the shell's navigation settles (rAF poll);
 *     until then the card waits centered. Re-measures on scroll/resize.
 *   - prefers-reduced-motion: no glide, no pulse (GuidedTour.css).
 *   - Read-aloud: when the preference is ON, each step change speaks the
 *     step's text; the first step stays silent on an auto-opened tour (same
 *     never-autoplay rule as ReadAloudEffect).
 */

const TARGET_POLL_MS = 1200;

/** Find the step's target element, polling briefly (the shell may still be mounting the scene). */
function findTarget(name: string): HTMLElement | null {
  // The tour's own card also lives in the DOM — never spotlight it.
  return document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
}

export function GuidedTour({
  steps,
  onStepChange,
  onFinish,
}: {
  steps: TourStep[];
  /** Fired on mount and on every step change — the shell navigates. */
  onStepChange: (step: TourStep, index: number) => void;
  /** Fired once, on Skip or after the last step's Done. */
  onFinish: () => void;
}) {
  const { state } = useGame();
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [placed, setPlaced] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const step = steps[index];
  const last = index === steps.length - 1;

  // Report each step so the shell can navigate to the step's scene.
  useEffect(() => {
    onStepChange(step, index);
  }, [index, step, onStepChange]);

  // Restore focus to where the player was when the tour opened. (The focus
  // call itself lives with `placed` below: a visibility:hidden card is not
  // focusable, so focus must wait until the card is actually shown.)
  useEffect(() => {
    returnFocusRef.current = document.activeElement;
    return () => {
      cancelSpeech();
      if (returnFocusRef.current instanceof HTMLElement) returnFocusRef.current.focus();
    };
  }, []);

  // The card is visible (target measured, or centered fallback): put focus on
  // the step card — on open AND after every step change, so keyboard users
  // stay on the card while the scene swaps underneath.
  useEffect(() => {
    if (placed) cardRef.current?.focus({ preventScroll: true });
  }, [placed]);

  // Measure the target once it exists (the shell may still be navigating);
  // re-measure on scroll/resize so the hole follows the element.
  useEffect(() => {
    setPlaced(false);
    setRect(null);
    let raf = 0;
    const start = performance.now();
    const measure = () => {
      const el = findTarget(step.target);
      if (el) {
        setRect(el.getBoundingClientRect());
        setPlaced(true);
        return;
      }
      if (performance.now() - start < TARGET_POLL_MS) {
        raf = requestAnimationFrame(measure);
      } else {
        setPlaced(true); // target never appeared: show the card centered
      }
    };
    raf = requestAnimationFrame(measure);
    const remeasure = () => {
      const el = findTarget(step.target);
      if (el) setRect(el.getBoundingClientRect());
    };
    window.addEventListener('resize', remeasure);
    window.addEventListener('scroll', remeasure, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', remeasure);
      window.removeEventListener('scroll', remeasure, true);
    };
  }, [step, index]);

  // Read-aloud: speak each step change (never the very first render — the
  // tour can auto-open without a user gesture, and it must not autoplay).
  // Dev caveat: StrictMode's double effect-invocation defeats this ref gate,
  // so a replay with the preference ON speaks step 1 in dev (arguably right
  // for a user-initiated replay); prod builds stay silent. The binding rule —
  // the app never autoplays on load — holds in both (e2e-verified).
  const spokeRef = useRef(false);
  useEffect(() => {
    if (!state.readAloud) return;
    if (!spokeRef.current) {
      spokeRef.current = true;
      return;
    }
    cancelSpeech();
    speak(`${step.title}. ${step.body}`);
  }, [index, state.readAloud, step.title, step.body]);

  const goNext = useCallback(() => {
    setIndex((i) => Math.min(i + 1, steps.length - 1));
  }, [steps.length]);
  const goBack = useCallback(() => {
    setIndex((i) => Math.max(i - 1, 0));
  }, []);

  const finish = useCallback(() => {
    cancelSpeech();
    onFinish();
  }, [onFinish]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      finish();
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (last) finish();
      else goNext();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goBack();
      return;
    }
    if (e.key === 'Tab') {
      // Minimal focus trap: cycle within the step card.
      const focusables = cardRef.current?.querySelectorAll<HTMLElement>('button');
      if (!focusables || focusables.length === 0) return;
      const first = focusables[0];
      const lastEl = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // Card placement: below the hole, else above, else clamped to the viewport
  // (375px phones: the card spans the width as a bottom sheet).
  const cardStyle = (): React.CSSProperties => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(340, vw - 24);
    const left = rect
      ? Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), vw - width - 12)
      : (vw - width) / 2;
    let top: number;
    if (rect) {
      const below = rect.bottom + 14;
      const above = rect.top - 14 - 260; // 260 ≈ card height; refined after paint
      top = below + 264 < vh ? below : Math.max(12, above);
      if (rect.top + rect.height > vh) top = vh - 264 - 12;
    } else {
      top = (vh - 264) / 2;
    }
    return { left, top, width, visibility: placed ? 'visible' : 'hidden' };
  };

  const holeStyle = (r: DOMRect): React.CSSProperties => ({
    left: r.left - 6,
    top: r.top - 6,
    width: r.width + 12,
    height: r.height + 12,
  });

  return (
    <div className="tour-root" data-testid="guided-tour">
      {/* Click blocker: the page is not operable while a step is open. */}
      <div className="tour-blocker" onClick={finish} aria-hidden />
      {/* The spotlight: a hole over the target; the huge box-shadow dims
          everything else (the dim is part of the hole element). */}
      {rect && <div className="tour-hole" style={holeStyle(rect)} aria-hidden />}
      <div
        ref={cardRef}
        className="tour-card"
        style={cardStyle()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-step-title"
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        <div className="tour-card__top">
          <span className="tour-card__count">
            Step {index + 1} of {steps.length}
          </span>
          <button
            type="button"
            className="tour-skip"
            onClick={finish}
            data-testid="tour-skip"
          >
            Skip tour
          </button>
        </div>
        <h2 id="tour-step-title" className="tour-card__title">
          {step.title}
        </h2>
        <p className="tour-card__body">{step.body}</p>
        <div className="tour-card__nav">
          <button
            type="button"
            className="tour-btn tour-btn--ghost"
            onClick={goBack}
            disabled={index === 0}
            data-testid="tour-back"
          >
            ← Back
          </button>
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="tour-btn tour-btn--dark"
            onClick={last ? finish : goNext}
            data-testid="tour-next"
          >
            {last ? 'Done — let’s bake! 🧁' : 'Next →'}
          </button>
        </div>
      </div>
      {/* Step changes announced to assistive tech (M14 scope 5). */}
      <div className="visually-hidden" aria-live="polite" data-testid="tour-live">
        {stepAnnouncement(step, index, steps.length)}
      </div>
    </div>
  );
}
