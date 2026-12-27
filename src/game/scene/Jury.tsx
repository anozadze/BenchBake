import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useRef } from "react";
import type * as THREE from "three";
import { useGame } from "../store";
import { play } from "../audio";
import { WIN_BAR, type JuryCharacter } from "../sim/campaign";
import { Baker, type Pose } from "./Baker";
import { Box, Cyl, useTheme } from "./theme";

/** Seconds: each judge tastes in turn, then lifts a score paddle. */
const FIRST_AT = 0.5;
const GAP = 1.1;
const TASTE = 0.9;
const POP = 0.25;
/** Seat x positions; the judges themselves are drawn from jury.characters, fresh every jury call. */
const SEATS: readonly number[] = [-2.5, -1.4, -0.3];
const JURY_Z = -0.62; // clear of the island's back edge (z = -0.25)
const TABLE_Y = 0.96;
/** Judges are as tall as the cook. */
const JUDGE_SIZE = 1.3;

function Judge({ i, x, character, score, start }: { i: number; x: number; character: JuryCharacter; score: number; start: React.RefObject<number> }) {
  const theme = useTheme();
  const paddle = useRef<THREE.Group>(null);
  const shown = useRef(false);
  const from = FIRST_AT + i * GAP;
  const pose = (): Pose => {
    const t = performance.now() / 1000 - start.current;
    return t < from ? "idle" : t < from + TASTE ? "taste" : "cheer";
  };
  useFrame(() => {
    const t = performance.now() / 1000 - start.current;
    const k = Math.min(1, Math.max(0, (t - from - TASTE) / POP));
    if (k > 0 && !shown.current) {
      shown.current = true;
      play("jury-reveal");
    }
    paddle.current?.scale.setScalar(k * (1 + (1 - k) * 0.4));
  });
  const pass = score >= WIN_BAR;
  return (
    <group>
      <Baker position={[x, 0, JURY_Z]} look={character} size={JUDGE_SIZE} pose={pose} />
      {/* plate with a piece to taste */}
      <Cyl r={0.15} h={0.02} slot="white" position={[x, TABLE_Y + 0.01, JURY_Z + 0.54]} noShadow />
      <Box size={[0.11, 0.06, 0.11]} slot="chocolate" position={[x, TABLE_Y + 0.05, JURY_Z + 0.54]} noShadow />
      <group ref={paddle} position={[x + 0.36 * JUDGE_SIZE, 2.04 * JUDGE_SIZE, JURY_Z + 0.15]} scale={0}>
        <Cyl r={0.2} h={0.03} slot={pass ? "leaf" : "roof"} rotation-x={Math.PI / 2} seg={theme.seg === 4 ? 4 : 28} noShadow />
        <Cyl r={0.018} h={0.3} slot="wood" position={[0, -0.33, 0]} noShadow />
        <Text fontSize={0.2} color={theme.mats.white.color} position={[0, 0, 0.025]} anchorX="center" anchorY="middle">
          {Math.round(score)}
        </Text>
      </group>
    </group>
  );
}

/** Only used if a jury saved before this change carries no characters. */
const FALLBACK_LOOK: JuryCharacter = { skin: "#f1b98d", hair: "#5a3524", apron: "#8fae98", shirt: "#2f9c8a", hat: "toque", hairLength: 0, build: 1 };

/** The three judges behind the island: three different random looks, each paddle showing their own score. */
export function Jury() {
  const jury = useGame((s) => s.jury);
  const start = useRef(performance.now() / 1000);
  if (!jury) return null;
  return (
    <group>
      {SEATS.map((x, i) => (
        <Judge key={x} i={i} x={x} character={jury.characters[i] ?? FALLBACK_LOOK} score={jury.displayMeans[i] ?? 0} start={start} />
      ))}
    </group>
  );
}
