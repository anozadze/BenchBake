import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useRef } from "react";
import type * as THREE from "three";
import { useGame } from "../store";
import { play } from "../audio";
import { WIN_BAR } from "../sim/campaign";
import { Baker, type Pose } from "./Baker";
import { Box, Cyl, type Slot, useTheme } from "./theme";

/** Seconds: each judge tastes in turn, then lifts a score paddle. */
const FIRST_AT = 0.5;
const GAP = 1.1;
const TASTE = 0.9;
const POP = 0.25;
const SEATS: readonly { x: number; shirt: Slot; hair: Slot }[] = [
  { x: -2.5, shirt: "roof", hair: "black" },
  { x: -1.4, shirt: "pants", hair: "trunk" },
  { x: -0.3, shirt: "accent", hair: "hair" },
];
const JURY_Z = -0.62; // clear of the island's back edge (z = -0.25)
const TABLE_Y = 0.96;
/** Judges are as tall as the cook. */
const JUDGE_SIZE = 1.3;

function Judge({ i, x, shirt, hair, score, start }: { i: number; x: number; shirt: Slot; hair: Slot; score: number; start: React.RefObject<number> }) {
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
      <Baker position={[x, 0, JURY_Z]} shirt={shirt} hair={hair} apron={shirt} hat={false} size={JUDGE_SIZE} pose={pose} />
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

/** The three judges behind the island: they taste one re-bake each and show its score. */
export function Jury() {
  const means = useGame((s) => s.jury?.means);
  const start = useRef(performance.now() / 1000);
  if (!means) return null;
  return (
    <group>
      {SEATS.map((seat, i) => (
        <Judge key={seat.x} i={i} {...seat} score={means[i] ?? 0} start={start} />
      ))}
    </group>
  );
}
