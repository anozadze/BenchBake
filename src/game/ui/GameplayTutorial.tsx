import { useEffect, useRef, useState } from "react";
import { useGame } from "../store";
import { runBake } from "../sim/bake";
import { ArrowRight, Award, BookOpen, ChefHat, ChevronLeft, Droplets, Flame, Map, NotebookPen, RotateCcw, Timer, Volume2 } from "lucide-react";
import { OVEN_COST, minutes } from "../sim/campaign";
import { IngredientIcon } from "./IngredientIcon";

// Original GitHub tour used short steps for mix, spread, ovens and tasting.
// These explanations reflect this game's controls and rules, not the old clock.
const STEPS = [
  { icon: ChefHat, title: "Welcome to your bakery", body: "Three rounds to learn a reliable recipe, then four kitchens to see whether it travels. A lucky tray is only the beginning.", tip: "Your baker is ready. This quick tour explains one function at a time." },
  { icon: NotebookPen, title: "Make and refine your mix", body: "Tap + or − beside chocolate, flour, eggs and butter to change the scoops. You can also tap the jars in the kitchen. The percentages show the balance of your mix.", tip: "Change one ingredient at a time so you can tell what helped." },
  { icon: Timer, title: "Watch your oven time", body: "Rounds give you 100, 200 and 300 minutes. Each finished bake spends oven time; browsing and adjusting your recipe do not. Green, yellow and red show how much remains.", tip: "All three ovens are available from Round 1. You choose the order." },
  { icon: Flame, title: "Choose an oven", body: "Test makes a small piece with helpful tasting notes. Service makes a nine-piece tray. Competition makes a large tray without tasting notes, and is the most expensive.", tip: "Tap an oven tab to choose it. The minutes on each tab are the cost of one bake." },
  { icon: RotateCcw, title: "Spread an even layer", body: "For Service and Competition, choose Pour into the tray. The view moves close to the batter. Press and swipe back and forth over the whole tray to flatten it.", tip: "Watch Evenness, retry the spreading if needed, then choose Set the oven." },
  { icon: Droplets, title: "Set the oven and bake", body: "The view moves to the oven. Heat moves the whole tray; fan brings the centre closer to the edges. Competition also has steam to soften the crust. Even small differences now cost points.", tip: "Move the sliders, then choose Slide the tray in. A Test bake starts straight from the mix." },
  { icon: BookOpen, title: "Read the result and notebook", body: "Test and Service show a tasting map: tap a piece to read why it scored that way. Greener pieces scored better. Every bake and its settings are saved in your notebook.", tip: "Open the book button at the top. Use these numbers restores an earlier recipe and its dials." },
  { icon: RotateCcw, title: "Refine before finishing", body: "After a bake, Refine this bake keeps the round open and returns you to the mix. You can keep experimenting even after reaching the goal, while oven time remains.", tip: "Finish round is a separate choice underneath. In Round 3, file your recipe for the jury when you are ready." },
  { icon: Award, title: "Earn the jury’s approval", body: "The jury re-bakes your written recipe three times in the Competition oven. An average of 70 earns approval. A miss gives you advice and another chance.", tip: "A good repeatable recipe unlocks Phase 2 and the franchise map." },
  { icon: Map, title: "Visit, investigate and compare", body: "Tap any of the four kitchens on the map to visit. Use probes to discover their habits. Write the protocol with your limited ink, then send it to all four kitchens.", tip: "Compare their trays: both reproducibility and fidelity need 70. Refine, earn best practices, and face the surprise kitchen to certify." },
  { icon: Volume2, title: "Make the kitchen yours", body: "The Why? button connects the game to the GDE lecture throughout your game. The hat button changes your baker and name. Music and sound effects have separate on/off buttons. The BenchBake logo takes you to the landing page; Continue resumes your game.", tip: "You are ready. Experiment → observe → refine. There is no rush between bakes." },
] as const;

const TOUR_TARGETS = [
  '[data-tour="ingredients"]','[data-tour="ingredients"]','[data-tour="time"]','[data-tour="ovens"]',
  '.spread-meter','.dials','.score-title','[data-tour="refine"]','.jury-btn','.investigation-heading','.game-header nav',
] as const;

export function GameplayTutorial({ onFinish, guided = false, onStep }: { onFinish: () => void; guided?: boolean; onStep?: (step: number) => void }) {
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const initial = useRef(useGame.getState());
  const [rect, setRect] = useState<{left:number;top:number;width:number;height:number}|null>(null);
  useEffect(() => {
    if (!guided) return;
    return () => {
      const s = initial.current;
      useGame.setState({oven:s.oven, station:s.station, lastTray:s.lastTray, rs:s.rs});
    };
  }, [guided]);
  useEffect(() => {
    if (!guided) return;
    onStep?.(index);
    const s = initial.current;
    useGame.setState({
      oven:index < 4 ? "test" : index === 5 ? "competition" : "service",
      station:index === 4 ? "spread" : index === 5 ? "oven" : index === 6 || index === 7 ? "result" : "mix",
      lastTray:index === 6 || index === 7 ? runBake({oven:"service",mix:s.mix,evenness:90,dials:{heat:60,fan:70,steam:60},seed:1}) : null,
      rs:index === 8 ? {...s.rs,round:2} : s.rs,
    });
    setRect(null);
    let observer: ResizeObserver | undefined;
    const frame = requestAnimationFrame(() => {
      const target = document.querySelector<HTMLElement>(TOUR_TARGETS[index] ?? "");
      if (!target) return;
      target.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
      const measure = () => {
        const b=target.getBoundingClientRect();
        setRect({left:b.left-5,top:b.top-5,width:b.width+10,height:b.height+10});
      };
      measure();
      observer=new ResizeObserver(measure);observer.observe(target);
    });
    return () => {cancelAnimationFrame(frame);observer?.disconnect();};
  }, [guided,index,onStep]);
  const step = STEPS[index]!;
  const Icon = step.icon;
  const last = index === STEPS.length - 1;
  useEffect(() => { heading.current?.focus(); }, [index]);
  return <>{guided && <div className="tour-spotlight" aria-hidden="true" style={rect ? {...rect} : {inset:0}}/>}<section className={`story-card gameplay-tutorial ${guided ? "guided-tour" : ""}`} aria-label="Gameplay tutorial" onKeyDown={e => {
    if (e.key === "Escape") { e.preventDefault(); onFinish(); }
  }}>
    <div className="tutorial-top"><span className="eyebrow">HOW TO PLAY · {index + 1}/{STEPS.length}</span><button className="text-btn" onClick={onFinish}>Skip tutorial</button></div>
    <div className="tutorial-progress" aria-hidden="true"><i style={{ width: `${(index + 1) / STEPS.length * 100}%` }}/></div>
    {!guided && <div className="tutorial-icon" aria-hidden="true"><Icon size={30}/></div>}
    <h2 ref={heading} tabIndex={-1}>{step.title}</h2>
    <p>{step.body}</p>
    {!guided && index === 1 && <div className="tutorial-ingredients" aria-hidden="true">{(["chocolate", "flour", "eggs", "butter"] as const).map(kind => <span key={kind}><IngredientIcon kind={kind}/>{kind}</span>)}</div>}
    {!guided && (index === 2 || index === 3) && <div className="tutorial-costs">{(["test", "service", "competition"] as const).map(oven => <div key={oven}><span>{oven}</span><b>{minutes(OVEN_COST[oven])}<small> min / bake</small></b></div>)}</div>}
    {!guided && <div className="goal-box">{step.tip}</div>}{guided && <small className="tour-preview-label">Interface preview · no oven time is spent. Use Next to move through the controls.</small>}
    <div className="tutorial-nav"><button className="btn secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft size={16}/>Back</button><button className="btn" onClick={() => last ? onFinish() : setIndex(index + 1)}>{last ? "Let’s bake" : "Next"}<ArrowRight size={16}/></button></div>
  </section></>;
}