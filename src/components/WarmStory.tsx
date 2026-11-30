import { useEffect, useState } from 'react';
import { ChunkyButton } from './ChunkyButton';
import { BakerFigure } from './characters';
import { PRESETS, resolveAvatar } from '../game/avatar';
import './warmstory.css';

/*
 * WarmStory — the start-screen kickoff story, folded in from
 * vibe/landing-pixel-intro (0b6f357) and RESTYLED from pixel-art to the
 * Warm Bakery flat-2D language (wiring session): the same three story beats
 * and flow as interview-confirmed, now drawn with the new character
 * construction (src/components/characters.tsx), the --wb-* palette and
 * Lexend. Scene a) the baker mixes the batter and the tray slides into the
 * Service Oven, b) the three-person jury tastes and scores, c) a cheering
 * crowd in front of the franchise bakery. Auto-advances ~4.2s per scene,
 * skippable; on done it "recedes" and the caller opens the fresh kitchen (or
 * returns to the start screen, when replayed from there).
 */

const W = 440;
const H = 200;
const FLOOR = 170;

/** How long each scene stays up (ms) — same pacing as the confirmed branch. */
const SCENE_MS = 4200;
/** Leaving animation duration — must match .ws-story--leaving in CSS. */
const LEAVE_MS = 500;

const INK = 'var(--wb-ink)';

const cook = resolveAvatar(PRESETS[0].choice); // Sunny
const jurors = [PRESETS[2], PRESETS[1], PRESETS[3]].map((p) => resolveAvatar(p.choice)); // Meadow, Brook, Ember
const crowdVariants = [PRESETS[4], PRESETS[5], PRESETS[0], PRESETS[1], PRESETS[3], PRESETS[2]].map((p) =>
  resolveAvatar(p.choice),
);

/** Wall + floor backdrop shared by all three scenes. */
function Backdrop({ id }: { id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--wb-hint)" />
          <stop offset="1" stopColor="var(--wb-tile-a)" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}-wall)`} />
      <rect y={FLOOR} width={W} height={H - FLOOR} fill="var(--wb-amber)" />
      <rect y={FLOOR} width={W} height="5" fill="var(--wb-shade)" opacity="0.55" />
      <rect y={FLOOR + 5} width={W} height={H - FLOOR - 5} fill="var(--wb-shade)" opacity="0.28" />
    </>
  );
}

/** The white wood-fired Service range (oven-demo target), story version. */
function ServiceRange({ glowIn }: { glowIn?: boolean }) {
  return (
    <g>
      <rect x={296} y={44} width={128} height={FLOOR - 44} rx={10} fill="#fffaf0" stroke={INK} strokeWidth={2.5} />
      <rect x={290} y={36} width={140} height={10} rx={5} fill="var(--wb-cream)" stroke={INK} strokeWidth={2} />
      <rect x={300} y={26} width={120} height={8} rx={4} fill="var(--wb-cream)" stroke={INK} strokeWidth={2} />
      {/* firebox (left) with flames */}
      <rect x={308} y={62} width={48} height={56} rx="6" fill="var(--oven-dark)" stroke="#a9825f" strokeWidth={3} />
      <rect x={313} y={67} width={38} height={46} rx="4" fill="var(--wb-orange)" className={glowIn ? 'ws-glow-in' : 'ws-glow-loop'} opacity="0.9" />
      <path d="M 322 108 c -4 -7 3 -9 2 -16 c 5 4 7 8 6 14 c 3 -2 3 -6 3 -9 c 5 5 5 11 0 16 c -4 4 -9 3 -11 -5 z" fill="#fbe8c8" />
      {/* bake compartment (right): stone ledge ABOVE the fire, tray slides in here */}
      <rect x={362} y={62} width={54} height={56} rx="6" fill="var(--oven-dark)" stroke="#a9825f" strokeWidth={3} />
      <rect x={366} y={96} width={46} height="5" rx="2" fill="var(--wb-border)" stroke={INK} strokeWidth={1.2} />
      <rect x={364} y={58} width={50} height={64} rx="8" fill="rgba(32,24,16,0.28)" stroke={INK} strokeWidth={2} />
      <rect x={368} y={118} width={42} height="7" rx="3.5" fill="var(--wb-cream)" stroke={INK} strokeWidth={1.6} />
    </g>
  );
}

/**
 * Scene 1 — the kitchen: the baker stirs at the work table, the tray slides
 * into the Service Oven. `mode="idle"` is the calm banner loop (no tray).
 */
function KitchenScene({ mode }: { mode: 'story' | 'idle' }) {
  const tableTop = 124;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="ws-scene"
      role="img"
      aria-label={
        mode === 'story'
          ? 'The baker mixes brownie batter at the work table while the tray slides into the Service Oven'
          : 'The baker stirs brownie batter in a warm bakery'
      }
    >
      <Backdrop id="ws1" />
      {/* shelf with jars */}
      <rect x="24" y="46" width="110" height="8" rx="4" fill="#c98a4b" stroke={INK} strokeWidth={1.6} />
      <rect x="32" y="22" width="18" height="24" rx="5" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />
      <rect x="36" y="28" width="10" height="12" rx="3" fill="var(--wb-cream)" />
      <rect x="56" y="26" width="16" height="20" rx="5" fill="var(--wb-amber)" stroke={INK} strokeWidth={1.8} />
      <rect x="80" y="20" width="20" height="26" rx="6" fill="#fffaf0" stroke={INK} strokeWidth={1.8} />
      <circle cx="90" cy="32" r="6" fill="var(--wb-orange)" opacity="0.85" />
      <ServiceRange glowIn={mode === 'story'} />
      {/* work table */}
      <rect x={196} y={tableTop} width="96" height="8" rx="4" fill="#c98a4b" stroke={INK} strokeWidth={1.8} />
      <rect x={202} y={tableTop + 8} width="7" height={FLOOR - tableTop - 8} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      <rect x={278} y={tableTop + 8} width="7" height={FLOOR - tableTop - 8} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      {/* batter bowl on the table — the stir pose's spoon lands inside it */}
      <path d={`M ${240} ${tableTop - 8} Q ${240} ${tableTop + 6} ${254} ${tableTop + 6} Q ${268} ${tableTop + 6} ${268} ${tableTop - 8} Z`} fill="#fffaf0" stroke={INK} strokeWidth={2.2} />
      <ellipse cx={254} cy={tableTop - 8} rx={14} ry={4.4} fill="#8a5a2b" stroke={INK} strokeWidth={1.8} />
      <g fill="none" stroke="#fffaf0" strokeWidth={3} strokeLinecap="round" opacity="0.8">
        <path className="bb-steam" d={`M ${249} ${tableTop - 16} c 3 -4 -3 -7 0 -11`} />
        <path className="bb-steam bb-steam-2" d={`M ${261} ${tableTop - 17} c 3 -4 -3 -7 0 -11`} />
      </g>
      {/* the tray sliding into the bake compartment (story mode only) */}
      {mode === 'story' && (
        <g className="ws-tray-in">
          <rect x={272} y={106} width={52} height={9} rx="3" fill="var(--oven-warm)" stroke={INK} strokeWidth={1.6} />
          <rect x={277} y={99} width={12} height={8} rx={2.5} fill="var(--cocoa)" stroke={INK} strokeWidth={1.2} />
          <rect x={293} y={99} width={12} height={8} rx={2.5} fill="var(--cocoa)" stroke={INK} strokeWidth={1.2} />
          <rect x={309} y={99} width={12} height={8} rx={2.5} fill="var(--cocoa)" stroke={INK} strokeWidth={1.2} />
        </g>
      )}
      {/* the baker, mixing (feet on the floor line) */}
      <g transform={`translate(238, ${FLOOR - 148})`}>
        <BakerFigure variant={cook} pose="mix" />
      </g>
    </svg>
  );
}

/** Scene 2 — the jury: three bakers taste at the long table, scores popping. */
function JuryScene() {
  const scores = ['72', '85', '91'];
  const xs = [86, 214, 342];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="ws-scene"
      role="img"
      aria-label="Three jury members taste the brownies and raise their scores"
    >
      <Backdrop id="ws2" />
      {xs.map((x, i) => (
        // outer g carries the placement; the animated class goes on an inner g
        // (a CSS animation transform would override the translate attribute)
        <g key={x} transform={`translate(${x}, ${FLOOR - 148})`}>
          <g className="ws-bob" style={{ animationDelay: `${i * 0.25}s` }}>
            <BakerFigure variant={jurors[i]} pose="judge" />
          </g>
        </g>
      ))}
      {/* the long tasting table in front of the jurors */}
      <rect x={36} y={128} width={368} height="9" rx="4.5" fill="#c98a4b" stroke={INK} strokeWidth={2} />
      <rect x={48} y={137} width="8" height={FLOOR - 137} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      <rect x={384} y={137} width="8" height={FLOOR - 137} fill="#a06a35" stroke={INK} strokeWidth={1.6} />
      {/* plates with brownies */}
      {xs.map((x) => (
        <g key={`p${x}`}>
          <rect x={x + 52} y={121} width={30} height={7} rx={3.5} fill="#fffaf0" stroke={INK} strokeWidth={1.6} />
          <rect x={x + 58} y={114} width={16} height={8} rx={3} fill="var(--cocoa)" stroke={INK} strokeWidth={1.4} />
        </g>
      ))}
      {/* score bubbles popping in */}
      {xs.map((x, i) => (
        <g key={`s${x}`} className="ws-pop" style={{ animationDelay: `${1.2 + i * 0.8}s` }}>
          <rect x={x + 8} y={8} width={52} height={30} rx={10} fill="var(--panel)" stroke="var(--cocoa)" strokeWidth={2} />
          <text x={x + 34} y={30} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={800} fontSize={17} fill="var(--choc)">
            {scores[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Scene 3 — the franchise bakery with a cheering crowd and confetti. */
function FranchiseScene() {
  const confetti = [
    { x: 24, c: 'var(--wb-orange)', d: 0 },
    { x: 70, c: 'var(--good)', d: 0.4 },
    { x: 120, c: 'var(--tan)', d: 0.9 },
    { x: 180, c: 'var(--wb-orange)', d: 0.2 },
    { x: 250, c: 'var(--good)', d: 0.7 },
    { x: 310, c: 'var(--tan)', d: 0.1 },
    { x: 370, c: 'var(--wb-orange)', d: 0.5 },
    { x: 415, c: 'var(--good)', d: 1 },
  ];
  const crowdXs = [30, 78, 128, 300, 352, 404];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="ws-scene"
      role="img"
      aria-label="A cheering crowd in front of the new BenchBake franchise bakery"
    >
      <Backdrop id="ws3" />
      {/* the franchise bakery */}
      <rect x={88} y={26} width={264} height={FLOOR - 26} rx={10} fill="var(--panel)" stroke={INK} strokeWidth={2.5} />
      <rect x={88} y={26} width={264} height="10" rx={5} fill="var(--choc)" />
      {/* awning stripes */}
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={96 + i * 31} y={44} width={27} height={18} rx={4} fill={i % 2 === 0 ? 'var(--wb-orange)' : 'var(--panel-soft)'} stroke={INK} strokeWidth={1.4} />
      ))}
      {/* sign */}
      <rect x={158} y={30} width={124} height={22} rx={6} fill="var(--panel-soft)" stroke="var(--cocoa)" strokeWidth={1.5} />
      <text x={220} y={46} textAnchor="middle" fontFamily="var(--font-display)" fontWeight={800} fontSize={13} fill="var(--choc)" letterSpacing={2}>
        BENCHBAKE
      </text>
      {/* glowing windows + door */}
      <rect x={104} y={76} width={52} height={44} rx={8} fill="var(--wb-orange)" className="ws-glow-loop" stroke={INK} strokeWidth={2} />
      <rect x={284} y={76} width={52} height={44} rx={8} fill="var(--wb-orange)" className="ws-glow-loop" stroke={INK} strokeWidth={2} />
      <rect x={192} y={86} width={56} height={84} rx={6} fill="var(--oven-warm)" stroke={INK} strokeWidth={2.2} />
      <rect x={200} y={94} width={40} height={30} rx={4} fill="var(--oven-dark)" stroke={INK} strokeWidth={1.6} />
      {/* the cheering crowd (arms-up explain poses, staggered hops) */}
      {crowdXs.map((x, i) => (
        <g
          key={x}
          transform={`translate(${x}, ${FLOOR - 148 + (i % 2 === 0 ? 0 : -6)}) scale(${i % 2 === 0 ? 1 : 0.82})`}
        >
          <g className="ws-cheer" style={{ animationDelay: `${i * 0.18}s` }}>
            <BakerFigure variant={crowdVariants[i]} pose="explain" />
          </g>
        </g>
      ))}
      {/* confetti */}
      {confetti.map((f, i) => (
        <rect key={i} x={f.x} y={0} width={7} height={7} rx={1.5} fill={f.c} className="ws-confetti" style={{ animationDelay: `${f.d}s` }} />
      ))}
    </svg>
  );
}

const CAPTIONS = [
  'Mix the batter — into the oven it goes!',
  'The jury tastes: three spoons, three verdicts.',
  'The franchise is open — the crowd goes wild!',
];

/**
 * Full-screen kickoff story (Warm Bakery flat-2D restyle). Calls `onDone`
 * after scene 3, when the player presses Skip, or when the leaving animation
 * finishes — whichever is last.
 */
export function WarmStory({ onDone }: { onDone: () => void }) {
  const [scene, setScene] = useState(0);
  const [leaving, setLeaving] = useState(false);

  function finish() {
    if (leaving) return;
    setLeaving(true);
    setTimeout(onDone, LEAVE_MS);
  }

  useEffect(() => {
    if (leaving) return;
    if (scene >= 2) {
      const t = setTimeout(finish, SCENE_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setScene((s) => s + 1), SCENE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, leaving]);

  return (
    <div className={`ws-story ${leaving ? 'ws-story--leaving' : ''}`} role="dialog" aria-label="The BenchBake story">
      <div style={{ position: 'absolute', top: 12, right: 12 }}>
        <ChunkyButton ghost testId="story-skip" onClick={finish}>
          Skip →
        </ChunkyButton>
      </div>
      <div className="ws-story__stage">
        {scene === 0 && <KitchenScene mode="story" />}
        {scene === 1 && <JuryScene />}
        {scene === 2 && <FranchiseScene />}
      </div>
      <p className="ws-story__caption" key={scene}>
        {CAPTIONS[scene]}
      </p>
      <div className="ws-story__dots" aria-hidden>
        {CAPTIONS.map((_, i) => (
          <span key={i} className={i === scene ? 'ws-dot ws-dot--on' : 'ws-dot'} />
        ))}
      </div>
    </div>
  );
}

/** The start screen's ambient loop: the calm kitchen scene, softly looping. */
export function WarmBakeryBanner() {
  return (
    <div className="ws-banner" aria-hidden>
      <KitchenScene mode="idle" />
    </div>
  );
}
