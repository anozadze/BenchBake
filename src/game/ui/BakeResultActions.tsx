import { ArrowRight, RotateCcw } from "lucide-react";
import { canBake, goalMet, roundLost, useGame } from "../store";

/** Reaching the goal offers a choice; it never takes away further experiments. */
export function BakeResultActions() {
  const s = useGame();
  const canRefine = s.bench || (["test", "service", "competition"] as const).some(o => canBake(s.rs, o));
  return <div className="bake-result-actions">
    <button className="btn" data-tour="refine" disabled={!canRefine} onClick={() => s.setStation("mix")}>
      <RotateCcw size={16}/>Refine this bake
    </button>
    <p className="sub">{canRefine ? "Keep your recipe, change one thing and bake again. Your round stays open." : "No oven time remains for another bake."}</p>
    {goalMet(s.rs) && !s.bench ? <button className="btn secondary" onClick={s.nextRound}>
      Finish round<ArrowRight size={17}/>
    </button> : roundLost(s.rs) && !s.bench ? <button className="btn secondary" onClick={s.outOfTime}>
      Out of oven time — what now?<ArrowRight size={17}/>
    </button> : null}
  </div>;
}