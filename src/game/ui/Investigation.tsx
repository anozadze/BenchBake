import { Check, FlaskConical, NotebookPen } from "lucide-react";
import { useGame } from "../store";
import { type Kitchen, STEPS, STEP_INFO } from "../sim/franchise";

export function Investigation({ kitchen: k }: { kitchen: Kitchen }) {
  const s = useGame();
  const found = !!s.findings[k.id]?.length;
  const applied = s.protocol.steps[k.main] === 2;
  const locked = s.ringStart > 0 || s.results.length >= 3;
  return <section className="investigation" aria-label="Kitchen investigation">
    <div className="investigation-heading"><FlaskConical size={24}/><div><span className="eyebrow">FIND THE CAUSE · CHANGE THE INSTRUCTION</span><h3>Investigate this kitchen</h3></div><strong>{s.probesLeft}<small>probes left</small></strong></div>
    <p>Choose a measurement below. A hit reveals what differs here and the exact protocol step to change.</p>
    <div className="probes">{STEPS.map(id => <button key={id} disabled={s.probesLeft <= 0 || s.ringStart > 0} onClick={() => s.useProbe(id)}>{STEP_INFO[id].probe}<small>Check {STEP_INFO[id].title.toLowerCase()}</small></button>)}</div>
    {s.probeNote && <div className="probe-result" role="status"><b>Investigation result</b><p>{s.probeNote}</p>{s.probeNote !== k.finding && <small>Try another measurement; don’t change a setting without evidence.</small>}</div>}
    {found && <div className="investigation-fix"><b><Check size={17}/>Cause found at {k.name}</b><p>{k.finding}</p><b>What to change next</b><p>{k.fix}</p><p className="sub">{k.main === "heat" ? "Do not lower the shared heat number to fix just one hot oven — that could make the other kitchens underbake. Change how this kitchen reaches the target." : "Change the procedure, then compare again. Keep the shared recipe numbers while testing whether this instruction fixes the cause."}</p><button className="btn" disabled={locked} onClick={() => s.setSheet("protocol")}><NotebookPen size={17}/>{applied ? "Review the protocol" : `Edit ${STEP_INFO[k.main].title} → Transferable`}</button>{applied && <small className="fix-applied">✓ This step is already transferable. Test it in your next comparison.</small>}</div>}
  </section>;
}
