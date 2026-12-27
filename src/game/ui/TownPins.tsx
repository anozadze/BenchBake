import { useEffect, useRef } from "react";
import { KITCHENS } from "../sim/franchise";
import { useGame } from "../store";

/** Breathing room between a name tag and the edge of the map frame. */
const PIN_PAD = 8;
/**
 * Keeps every kitchen label fully readable. The scene (Town.tsx) pans and zooms freely, so an
 * anchor can leave the map frame — and even at rest a 400px-wide phone puts the front-left tag
 * hard against it — while .town-pins clips at its edges, and the map heading hangs into the
 * frame's top on desktop. Each frame, nudge each label just far enough to sit fully inside the
 * frame (and clear of the heading). The nudge rides on the `translate` property, composing with
 * the centring transform in styles.css; the scene only ever writes the anchor's transform, so
 * the two never fight. A label (and its click target) stays on its house unless it would be
 * clipped — the house itself also stays clickable in the 3D scene.
 */
function useFrameClamp(rootRef: { current: HTMLDivElement | null }) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let raf = 0;
    const clamp = () => {
      raf = requestAnimationFrame(clamp);
      const frame = root.getBoundingClientRect();
      if (frame.width < 2 || frame.height < 2) return; // hidden behind a full-screen card
      // the heading sits above the map, but its text reaches into the frame on wide screens
      const heading = root.closest(".game-shell")?.querySelector<HTMLElement>(".map-heading");
      const headingInset = heading ? Math.max(0, heading.getBoundingClientRect().bottom - frame.top) : 0;
      root.querySelectorAll<HTMLElement>(".town-pin-anchor").forEach((anchor) => {
        const label = anchor.firstElementChild;
        if (!(label instanceof HTMLElement)) return;
        const w = label.offsetWidth, h = label.offsetHeight;
        if (w < 2 || h < 2) return; // not rendered right now
        const at = anchor.getBoundingClientRect();
        const cx = at.left - frame.left, cy = at.top - frame.top;
        // each label is centred on its anchor, so keep its centre clear of every edge
        const dx = Math.min(Math.max(cx, w / 2 + PIN_PAD), frame.width - w / 2 - PIN_PAD) - cx;
        const dy = Math.min(Math.max(cy, h / 2 + headingInset + PIN_PAD), frame.height - h / 2 - PIN_PAD) - cy;
        const nudge = dx || dy ? `${dx.toFixed(1)}px ${dy.toFixed(1)}px` : "";
        if (label.style.getPropertyValue("translate") !== nudge) label.style.setProperty("translate", nudge);
      });
    };
    raf = requestAnimationFrame(clamp);
    return () => cancelAnimationFrame(raf);
  }, [rootRef]);
}

/** Name tags of the map's kitchens. Plain page elements above the scene; Town.tsx moves each one over its house every frame. */
export function TownPins() {
  const pinsRef = useRef<HTMLDivElement>(null);
  useFrameClamp(pinsRef);
  const last = useGame((s) => s.results.at(-1));
  const running = useGame((s) => s.ringStart > 0);
  const visit = useGame((s) => s.visit);
  const finale = useGame((s) => s.screen === "finale" || s.screen === "end");
  return (
    <div className="town-pins" ref={pinsRef}>
      {KITCHENS.map((k, i) => {
        const score = last?.trays[k.id]?.mean;
        return (
          <div key={k.id} className="town-pin-anchor" data-pin={k.id}>
            <button className="town-pin" onClick={() => visit(k.id)} aria-label={`Visit ${k.name}`}>
              <span className="pin-index">{i + 1}</span>
              <strong>{k.name}</strong>
              <span>{running ? "Baking…" : score !== undefined ? `Tray: ${Math.round(score)}` : "Visit"} ↗</span>
            </button>
          </div>
        );
      })}
      {finale && (
        <div className="town-pin-anchor" data-pin="surprise">
          <div className="town-pin surprise">
            <strong>Harbour Bakehouse</strong>
            <span>The surprise kitchen</span>
          </div>
        </div>
      )}
    </div>
  );
}
