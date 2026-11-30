import { useEffect, useState } from 'react';
import { ChunkyButton } from './ChunkyButton';
import './pixelstory.css';

/*
 * PixelStory — the Minecraft-style kickoff animation (owner request
 * 2026-11-29, "be ambitious"): three hand-built pixel-art scenes in the
 * BenchBake-warm palette (owner pick), drawn as SVG rects on an 25×14 cell
 * grid (P = 8px) with shape-rendering: crispEdges. Scene a) the cook mixes
 * the batter and slides the tray into the Service Oven, b) the three-person
 * jury tastes and scores, c) a cheering crowd in front of the new franchise
 * bakery. Auto-advances ~4s per scene, skippable; on done it "recedes" (the
 * overlay scales away) and the caller opens the fresh kitchen.
 */

const P = 8; // one pixel cell in SVG units
const COLS = 25;
const ROWS = 14;
const W = COLS * P;
const H = ROWS * P;

/** How long each scene stays up (ms). */
const SCENE_MS = 4200;

/** Leaving animation duration — must match .px-story--leaving in CSS. */
const LEAVE_MS = 500;

/* Pixel colors — token mirrors only (STYLE.md; same approach as mapColors). */
const C = {
  bg: 'var(--bg)',
  panel: 'var(--panel)',
  panelSoft: 'var(--panel-soft)',
  choc: 'var(--choc)',
  cocoa: 'var(--cocoa)',
  tan: 'var(--tan)',
  accent: 'var(--accent)',
  accentDark: 'var(--accent-dark)',
  good: 'var(--good)',
  ovenDark: 'var(--oven-dark)',
  ovenWarm: 'var(--oven-warm)',
  ovenText: 'var(--oven-text)',
};

/** One pixel cell (or block) of the grid. */
function Px({
  x,
  y,
  w = 1,
  h = 1,
  c,
  cls,
  delay,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  c: string;
  cls?: string;
  /** Animation delay in seconds. */
  delay?: number;
}) {
  return (
    <rect
      x={x * P}
      y={y * P}
      width={w * P}
      height={h * P}
      fill={c}
      className={cls}
      style={delay !== undefined ? { animationDelay: `${delay}s` } : undefined}
    />
  );
}

interface PersonSpec {
  x: number;
  /** Grid row the feet stand on. */
  feet: number;
  skin: string;
  shirt: string;
  hair: string;
  /** Animation class for the whole body (bounce/still). */
  cls?: string;
  delay?: number;
  /** Arms raised cheering instead of resting. */
  armsUp?: boolean;
  /** Kids are one head shorter. */
  kid?: boolean;
}

/** A Minecraft-proportioned blocky character (head 3×3, body 3×3/3×2, legs 1). */
function Person({ x, feet, skin, shirt, hair, cls, delay, armsUp, kid }: PersonSpec) {
  const bodyTop = feet - 1 - (kid ? 2 : 3);
  const headTop = bodyTop - 3;
  return (
    <g className={cls} style={delay !== undefined ? { animationDelay: `${delay}s` } : undefined}>
      {/* legs */}
      <Px x={x} y={feet - 1} c={C.ovenWarm} />
      <Px x={x + 2} y={feet - 1} c={C.ovenWarm} />
      {/* body */}
      <Px x={x} y={bodyTop} w={3} h={kid ? 2 : 3} c={shirt} />
      {/* arms */}
      {armsUp ? (
        <>
          <Px x={x - 1} y={bodyTop - 1} c={shirt} />
          <Px x={x + 3} y={bodyTop - 1} c={shirt} />
        </>
      ) : (
        <>
          <Px x={x - 1} y={bodyTop} h={2} c={shirt} />
          <Px x={x + 3} y={bodyTop} h={2} c={shirt} />
        </>
      )}
      {/* head + face */}
      <Px x={x} y={headTop} w={3} h={3} c={skin} />
      <Px x={x} y={headTop} w={3} c={hair} />
      <Px x={x + 0.5} y={headTop + 1} w={0.7} h={0.7} c={C.choc} />
      <Px x={x + 1.8} y={headTop + 1} w={0.7} h={0.7} c={C.choc} />
    </g>
  );
}

/**
 * The kitchen scene: cook stirring the bowl, tray sliding into the Service
 * Oven, oven glow coming on. `mode="idle"` renders the calm looping version
 * used as the landing page's ambient banner (no tray slide).
 */
function KitchenScene({ mode }: { mode: 'story' | 'idle' }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="px-scene"
      role="img"
      aria-label={
        mode === 'story'
          ? 'A blocky baker mixes brownie batter and slides the tray into the Service Oven'
          : 'A blocky baker stirs brownie batter in a warm pixel bakery'
      }
    >
      {/* wall + checker floor */}
      <Px x={0} y={0} w={COLS} h={12} c={C.bg} />
      {Array.from({ length: COLS }, (_, i) => (
        <Px key={i} x={i} y={12} w={1} h={2} c={i % 2 === 0 ? C.panelSoft : C.tan} />
      ))}

      {/* counter */}
      <Px x={0} y={8} w={11} h={1} c={C.panel} />
      <Px x={0} y={9} w={11} h={3} c={C.tan} />

      {/* bowl with batter + stirring spoon */}
      <Px x={4} y={6} w={4} c={C.cocoa} />
      <Px x={4} y={7} w={4} h={1} c={C.cocoa} />
      <Px x={4.5} y={6} w={3} h={0.6} c={C.choc} />
      <g className="px-stir" style={{ transformOrigin: '52px 44px' }}>
        <Px x={6.4} y={3} w={0.6} h={3} c={C.panel} />
      </g>
      {/* steam */}
      <Px x={5} y={2} w={0.7} h={1.4} c={C.panel} cls="px-steam" />
      <Px x={6.5} y={1} w={0.7} h={1.4} c={C.panel} cls="px-steam" delay={0.8} />

      {/* the cook, facing the bowl */}
      <Person x={14} feet={12} skin={C.tan} shirt={C.accent} hair={C.choc} cls="px-bob" />

      {/* the Service Oven */}
      <Px x={19} y={3} w={6} h={9} c={C.ovenWarm} />
      <Px x={19} y={3} w={6} c={C.choc} />
      <Px x={20} y={5} w={4} h={5} c={C.ovenDark} />
      {/* door window: glows once the tray is in */}
      <g className={mode === 'story' ? 'px-glow' : undefined}>
        <Px x={20} y={5} w={4} h={5} c={C.accent} cls={mode === 'story' ? undefined : 'px-glow-loop'} />
      </g>
      {/* knobs */}
      <Px x={20} y={11} c={C.panelSoft} />
      <Px x={21.5} y={11} c={C.panelSoft} />
      <Px x={23} y={11} c={C.panelSoft} />
      {/* oven steam when baking */}
      {mode === 'story' && (
        <>
          <Px x={21} y={1} w={0.7} h={1.4} c={C.panel} cls="px-steam" delay={3.4} />
          <Px x={22.5} y={0.5} w={0.7} h={1.4} c={C.panel} cls="px-steam" delay={4} />
        </>
      )}

      {/* the tray of brownies, sliding from the counter into the oven */}
      {mode === 'story' && (
        <g className="px-tray-in">
          <Px x={15} y={7.6} w={3} h={0.5} c={C.cocoa} />
          <Px x={15.4} y={7.1} w={0.8} h={0.5} c={C.choc} />
          <Px x={16.5} y={7.1} w={0.8} h={0.5} c={C.choc} />
        </g>
      )}
    </svg>
  );
}

/** The jury scene: three blocky jurors tasting, score bubbles popping in. */
function JuryScene() {
  const jurors: Array<{ x: number; skin: string; shirt: string; hair: string; score: string; delay: number }> = [
    { x: 4, skin: C.tan, shirt: C.good, hair: C.choc, score: '72', delay: 0 },
    { x: 11, skin: C.cocoa, shirt: C.accent, hair: C.accentDark, score: '85', delay: 0.25 },
    { x: 18, skin: C.tan, shirt: C.tan, hair: C.cocoa, score: '91', delay: 0.5 },
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="px-scene" role="img"
      aria-label="Three blocky jury members taste brownies and raise their scores">
      <Px x={0} y={0} w={COLS} h={12} c={C.bg} />
      {Array.from({ length: COLS }, (_, i) => (
        <Px key={i} x={i} y={12} w={1} h={2} c={i % 2 === 0 ? C.panelSoft : C.tan} />
      ))}

      {/* the long tasting table */}
      <Px x={1} y={9} w={23} h={1} c={C.tan} />
      <Px x={1.5} y={10} w={1} h={2} c={C.cocoa} />
      <Px x={22.5} y={10} w={1} h={2} c={C.cocoa} />

      {jurors.map((j, i) => (
        <g key={i}>
          <Person x={j.x} feet={9} skin={j.skin} shirt={j.shirt} hair={j.hair} cls="px-bob" delay={j.delay} />
          {/* tasting arm reaching to the plate */}
          <Px x={j.x + 3} y={8.6} w={2} h={0.7} c={j.shirt} cls="px-bob" delay={j.delay} />
          {/* plate + brownie */}
          <Px x={j.x + 4} y={8.4} w={2} h={0.5} c={C.panel} />
          <Px x={j.x + 4.6} y={7.9} w={0.9} h={0.5} c={C.choc} />
          {/* score bubble popping in */}
          <g className="px-pop" style={{ animationDelay: `${1.2 + i * 0.8}s` }}>
            <rect
              x={(j.x + 2.2) * P}
              y={0.2 * P}
              width={3.6 * P}
              height={2.2 * P}
              rx={4}
              fill={C.panel}
              stroke={C.cocoa}
              strokeWidth={2}
            />
            <text
              x={(j.x + 4) * P}
              y={1.85 * P}
              textAnchor="middle"
              fontFamily="var(--font-display)"
              fontWeight={800}
              fontSize={12}
              fill={C.choc}
            >
              {j.score}
            </text>
          </g>
        </g>
      ))}
    </svg>
  );
}

/** The franchise scene: the new bakery, a cheering crowd, falling confetti. */
function FranchiseScene() {
  const CONFETTI = [
    { x: 2, c: C.accent, delay: 0 }, { x: 5, c: C.good, delay: 0.4 },
    { x: 8, c: C.tan, delay: 0.9 }, { x: 11, c: C.accent, delay: 0.2 },
    { x: 14, c: C.good, delay: 0.7 }, { x: 17, c: C.tan, delay: 0.1 },
    { x: 20, c: C.accent, delay: 0.5 }, { x: 23, c: C.good, delay: 1 },
  ];
  const crowd: Array<{ x: number; feet: number; kid?: boolean; shirt: string; skin: string; hair: string }> = [
    { x: 3, feet: 13, shirt: C.good, skin: C.tan, hair: C.choc },
    { x: 7, feet: 13, kid: true, shirt: C.accent, skin: C.cocoa, hair: C.choc },
    { x: 10, feet: 13, shirt: C.tan, skin: C.tan, hair: C.accentDark },
    { x: 14, feet: 13, kid: true, shirt: C.good, skin: C.tan, hair: C.cocoa },
    { x: 17, feet: 13, shirt: C.accent, skin: C.cocoa, hair: C.choc },
    { x: 21, feet: 13, shirt: C.tan, skin: C.tan, hair: C.choc },
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="px-scene" role="img"
      aria-label="A cheering crowd of blocky characters in front of the new BenchBake franchise bakery">
      <Px x={0} y={0} w={COLS} h={12} c={C.bg} />
      {Array.from({ length: COLS }, (_, i) => (
        <Px key={i} x={i} y={12} w={1} h={2} c={i % 2 === 0 ? C.panelSoft : C.tan} />
      ))}

      {/* the franchise bakery */}
      <Px x={1} y={1} w={23} h={10} c={C.panel} />
      <Px x={1} y={1} w={23} h={0.5} c={C.choc} />
      {/* awning stripes */}
      {Array.from({ length: 8 }, (_, i) => (
        <Px key={i} x={1.5 + i * 2.8} y={3} w={2.8} h={1.4} c={i % 2 === 0 ? C.accent : C.panelSoft} />
      ))}
      {/* sign */}
      <rect x={5 * P} y={1.4 * P} width={15 * P} height={1.4 * P} fill={C.panelSoft} stroke={C.cocoa} strokeWidth={1.5} />
      <text x={12.5 * P} y={2.45 * P} textAnchor="middle" fontFamily="var(--font-display)"
        fontWeight={800} fontSize={9} fill={C.choc} letterSpacing={1.5}>
        BENCHBAKE
      </text>
      {/* glowing windows + door */}
      <rect x={4 * P} y={6 * P} width={3 * P} height={2.4 * P} fill={C.accent} className="px-glow-loop" />
      <rect x={4 * P} y={6 * P} width={3 * P} height={2.4 * P} fill="none" stroke={C.cocoa} strokeWidth={1.5} />
      <rect x={18 * P} y={6 * P} width={3 * P} height={2.4 * P} fill={C.accent} className="px-glow-loop" />
      <rect x={18 * P} y={6 * P} width={3 * P} height={2.4 * P} fill="none" stroke={C.cocoa} strokeWidth={1.5} />
      <Px x={11} y={6.5} w={3} h={4.5} c={C.ovenWarm} />
      <Px x={11.4} y={7} w={2.2} h={1.6} c={C.ovenDark} />

      {/* the cheering crowd */}
      {crowd.map((p, i) => (
        <Person key={i} x={p.x} feet={p.feet} kid={p.kid} skin={p.skin} shirt={p.shirt}
          hair={p.hair} armsUp cls="px-cheer" delay={i * 0.18} />
      ))}

      {/* confetti */}
      {CONFETTI.map((f, i) => (
        <Px key={`c${i}`} x={f.x} y={0} w={0.8} h={0.8} c={f.c} cls="px-confetti" delay={f.delay} />
      ))}
    </svg>
  );
}

const CAPTIONS = [
  'Mix the batter — into the Service Oven it goes!',
  'The jury tastes: three spoons, three verdicts.',
  'The franchise is open — the crowd goes wild!',
];

/**
 * Full-screen kickoff story. Calls `onDone` after scene 3, when the player
 * presses Skip, or when the leaving animation finishes — whichever is last.
 */
export function PixelStory({ onDone }: { onDone: () => void }) {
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
    <div className={`px-story ${leaving ? 'px-story--leaving' : ''}`} role="dialog" aria-label="The BenchBake story">
      <div style={{ position: 'absolute', top: 12, right: 12 }}>
        <ChunkyButton ghost testId="story-skip" onClick={finish}>
          Skip →
        </ChunkyButton>
      </div>
      <div className="px-story__stage">
        {scene === 0 && <KitchenScene mode="story" />}
        {scene === 1 && <JuryScene />}
        {scene === 2 && <FranchiseScene />}
      </div>
      <p className="px-story__caption" key={scene}>{CAPTIONS[scene]}</p>
      <div className="px-story__dots" aria-hidden>
        {CAPTIONS.map((_, i) => (
          <span key={i} className={i === scene ? 'px-dot px-dot--on' : 'px-dot'} />
        ))}
      </div>
    </div>
  );
}

/** The landing page's ambient loop: the calm kitchen scene, softly looping. */
export function PixelBakeryBanner() {
  return (
    <div className="px-banner" aria-hidden>
      <KitchenScene mode="idle" />
    </div>
  );
}
