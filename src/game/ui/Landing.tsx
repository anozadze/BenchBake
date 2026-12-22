import { useState } from "react";
import { THEMES } from "../scene/theme";
import { useGame } from "../store";

/** The landing page: a banner of the bakery, a welcome, and the start cards. */
export function Landing({ onStart }: { onStart: () => void }) {
  const saved = useGame((s) => s.resumeTo !== null);
  const theme = useGame((s) => s.theme);
  const resume = useGame((s) => s.resume);
  const setSheet = useGame((s) => s.setSheet);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="landing">
      <div className="landing-head">
        <h1>{saved ? "Welcome back to the bakery" : "Welcome to the bakery"}</h1>
        <span className="plaque">EST. 1923</span>
      </div>
      <p className="landing-flavour">Family-run since 1923 — the rolling pin predates the recipes.</p>
      <div className="landing-cards">
        {saved && (
          <section className="start-card tone-accent">
            <h2>Your kitchen is waiting</h2>
            <p>Pick up exactly where you left off — same mix, same ovens.</p>
            <button className="chunky" onClick={resume}>
              Continue where you left off →
            </button>
          </section>
        )}
        <section className="start-card tone-good">
          <h2>{saved ? "Or start over" : "Start baking"}</h2>
          <p>A fresh kitchen: three rounds, three ovens, one jury.</p>
          <button
            className="chunky good"
            onClick={() => {
              if (!saved || confirming) {
                setConfirming(false);
                onStart();
              } else setConfirming(true);
            }}
          >
            {confirming ? "Really start over? The old kitchen is lost" : "Start a new campaign"}
          </button>
        </section>
        <section className="start-card tone-cocoa">
          <h2>Pick your kitchen look</h2>
          <p>Three looks, one game. Now showing: {THEMES[theme].name}.</p>
          <button className="chunky ghost" onClick={() => setSheet("looks")}>
            Change the look
          </button>
        </section>
      </div>
      <p className="landing-foot">Lucky ≠ reproducible. A good bake is no accident.</p>
    </div>
  );
}
