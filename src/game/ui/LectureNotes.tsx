import { useGame } from "../store";

/** Teaching analogy, not a quantitative model of electrochemistry. */
export function LectureNotes() {
  const phase = useGame(s => s.phase);
  return <div className="lecture-notes">
    <span className="eyebrow">FROM THE BAKERY TO THE LAB</span>
    <h2>Why am I playing this?</h2>
    <p className="lecture-lead">From a good bake to a reproducible GDE experiment.</p>
    <p>A gas diffusion electrode (GDE) brings a gas reactant, an electrode and an electrolyte together. Its performance depends on the material <em>and</em> how the experiment is run. This game is a way to practise that reasoning, not a chemistry simulator.</p>
    <div className="goal-box"><b>{phase === 1 ? "Your task now: learn what makes a result reliable." : "Your task now: learn what makes a result transferable."}</b><p>{phase === 1 ? "Change one thing, observe the whole tray, write it down, and repeat. A lucky high score is not yet evidence of robustness." : "Different equipment can turn identical dial numbers into different conditions. Investigate the cause and specify a measurable procedure."}</p></div>
    <article><h3>1 · Ingredients → material and preparation</h3><p>The mix stands for the electrode material and its preparation. Small changes can affect performance and sensitivity to operating conditions. A robust recipe tolerates small differences; it does not mean every setting is equally good.</p></article>
    <article><h3>2 · Ovens → scale and equipment</h3><p>The three ovens are three entirely different setups, analogous to real lab cells: the Test oven is a Rotating Disk Electrode (RDE), the Service oven a Gas Diffusion Electrode (GDE), and the Competition oven a Membrane Electrode Assembly (MEA).</p><p>Conditions that look uniform in a small RDE test may become uneven at the larger GDE or MEA scale. Heat, fan and steam are game controls illustrating coupled operating conditions — not direct equivalents of temperature, gas flow or humidity.</p></article>
    <article><h3>3 · Tray map → spatial variation</h3><p>A tray average can hide a bad centre or edge. In the lecture, ask how local differences and transport limitations might affect a larger electrode. Inspect the map as well as the average.</p></article>
    <article><h3>4 · Notebook and jury → repeatability</h3><p>Repeating a documented experiment in the same lab tests repeatability. The jury re-bakes your recipe: one successful run is weaker evidence than several consistent runs.</p></article>
    <article><h3>5 · Four kitchens → inter-lab reproducibility</h3><p>Matching a dial number is not the same as matching the actual conditions. Calibration, setup details, preparation and timing belong in a baking recipe.</p><p>Just like in an electrochemical protocol: standardized cell assembly and catalyst loading, inert-gas cleaning and CV conditioning of the electrode, and a harmonized measurement protocol (polarization curves and EIS under defined conditions).</p><p>A probe reveals the cause; a precise instruction tells the next lab what to do.</p></article>
    <article><h3>6 · Certification → quality and transfer</h3><p>Reproducibility asks whether the kitchens’ tray averages agree with each other. Fidelity asks whether their combined average agrees with your reference. Both need 70; the reference must be robust and every kitchen must produce a tray averaging at least 70.</p><p>A fragile recipe cannot certify, even if bad results happen to agree. In the lab the same holds for electrochemical measurements: a result only counts as reliable when it survives an inter-lab comparison under a harmonized protocol — the way benchmarking studies such as Ehelebe et al. (2022) establish best practices for GDE measurements.</p></article>
    <div className="goal-box"><b>Take this question to the lecture</b><p>“What must another lab measure and document to reproduce my result — and what would an average hide?”</p></div>
    <p className="sub">Game scores and thresholds are teaching choices, not experimental data or laboratory acceptance criteria.</p>
    <p className="sub">Reference: Ehelebe, K., Schmitt, N., Sievers, G., et al. (2022). Benchmarking Fuel Cell Electrocatalysts Using Gas Diffusion Electrodes: Inter-lab Comparison and Best Practices. ACS Energy Letters, 7(2), 816–826. https://doi.org/10.1021/acsenergylett.1c02659</p>
  </div>;
}
