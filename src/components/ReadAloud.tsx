import { useEffect, useRef } from 'react';
import { useGame } from '../game/store';
import { cancelSpeech, speak } from '../game/speech';

/**
 * The scene text read aloud: everything inside <main>, minus the decorative
 * layers (pixel-art SVGs carry no words; inline <style> blocks and
 * aria-hidden helpers must not be spoken). Used by ReadAloudEffect.
 */
export function readableText(): string | null {
  if (typeof document === 'undefined') return null;
  const main = document.querySelector('main');
  if (!main) return null;
  const clone = main.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('svg, style, script, [aria-hidden="true"], [data-no-read]')
    .forEach((el) => el.remove());
  // The clone is detached, so innerText degrades to textContent — that is
  // exactly what we want after the removals above (all remaining text).
  const text = (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
  return text.length > 0 ? text : null;
}

/**
 * ReadAloudEffect — the engine behind the TopBar read-aloud toggle (M14).
 * Renders nothing; watches `scopeKey` (a stable name for "what is on
 * screen") and the persisted `readAloud` preference:
 *
 *   - toggle ON  → the toggle handler in App speaks the scene directly
 *     (the click is the user action),
 *   - scene change while ON → cancel + read the new scene,
 *   - toggle OFF / tour opens → cancel (the tour speaks its own steps),
 *   - page load with the preference already ON → stay silent until the scope
 *     actually changes: speech starts only after a real navigation
 *     (spec: read-aloud never autoplays).
 *
 * The "silent until the scope changes" gate is a ref compared against its
 * own initial value — deliberately immune to StrictMode's dev double
 * effect-invocation, which defeats a firstRun boolean.
 */
export function ReadAloudEffect({ scopeKey, paused = false }: { scopeKey: string; paused?: boolean }) {
  const { state } = useGame();
  const mountScope = useRef(scopeKey);

  useEffect(() => {
    if (!state.readAloud) {
      cancelSpeech();
      return;
    }
    if (paused) {
      cancelSpeech(); // the GuidedTour owns the mic while it is open
      return;
    }
    if (scopeKey === mountScope.current) return; // no user action since mount
    cancelSpeech();
    const text = readableText();
    if (text) speak(text);
  }, [scopeKey, state.readAloud, paused]);

  return null;
}
