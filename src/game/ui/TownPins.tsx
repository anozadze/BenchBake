import { KITCHENS } from "../sim/franchise";
import { useGame } from "../store";

/** Name tags of the map's kitchens. Plain page elements above the scene; Town.tsx moves each one over its house every frame. */
export function TownPins() {
  const last = useGame((s) => s.results.at(-1));
  const running = useGame((s) => s.ringStart > 0);
  const visit = useGame((s) => s.visit);
  const finale = useGame((s) => s.screen === "finale" || s.screen === "end");
  return (
    <div className="town-pins">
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
