/**
 * BenchBake — read-aloud (M14): a thin Web Speech API wrapper.
 *
 * No dependency, no network, no audio files (M14 out-of-scope: audio is
 * M11's). Lives in src/game/ beside saveService/cloudSync — the same "thin
 * browser-API wrapper" lane; scenes and components never touch
 * speechSynthesis directly, they go through speak/cancelSpeech.
 *
 * Rules from the M14 spec: off by default (the caller checks the
 * preference), stops/cancels on navigation or toggle, never autoplays (the
 * shells only speak after a user action — the ReadAloudEffect skips its
 * first run), and every call is defensive: a browser without speechSynthesis
 * (or a forbidden call) must never throw into the game.
 *
 * Long text is split into sentence-sized utterances: Chrome historically
 * truncates a single long utterance mid-read; queued short ones read fully,
 * and cancel() clears the whole queue in one call.
 */

/** Whether this browser offers speech synthesis at all. */
export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Split text into short utterance-sized chunks on sentence boundaries. */
export function chunkForSpeech(text: string, maxChars = 180): string[] {
  const sentences = text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?…])\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current.length > 0 && current.length + sentence.length + 1 > maxChars) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current.length > 0 ? `${current} ${sentence}` : sentence;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/** Speak `text` (queued sentence chunks). No-op without speech support. */
export function speak(text: string): void {
  if (!speechSupported()) return;
  const textClean = text.trim();
  if (!textClean) return;
  try {
    for (const chunk of chunkForSpeech(textClean)) {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = 'en';
      utterance.rate = 1;
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // Speech blocked/unavailable (e.g. no user activation yet): silent no-op —
    // read-aloud is a comfort feature, never a blocker.
  }
}

/** Stop any current + queued speech. Safe to call any time. */
export function cancelSpeech(): void {
  if (!speechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Same contract as speak(): never throw into the game.
  }
}
