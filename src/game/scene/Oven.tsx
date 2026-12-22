import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { type Dials, type OvenKind, OVEN_DIALS } from "../sim/bake";
import { CARRY_Y, CARRY_Z } from "./Baker";
import { Box, Cyl, useTheme } from "./theme";

export const OVEN_X = 2.9;
export const OVEN_Z = -1.55;
const DOOR_SWING = 1.65;
export const OVEN_SHAPE: Record<OvenKind, { w: number; h: number; d: number; base: number }> = {
  test: { w: 0.95, h: 0.62, d: 0.7, base: 0.95 },
  service: { w: 1.35, h: 1.45, d: 0.9, base: 0.3 },
  competition: { w: 1.9, h: 2.45, d: 1.0, base: 0.08 },
};

/** A bake as fractions of its duration: the baker fetches the tray, carries it over, slides it in, waits, pulls it out and carries it back. */
export const STEP = { pickup: 0.1, open: 0.24, arrive: 0.3, inside: 0.4, shut: 0.47, reopen: 0.72, pull: 0.78, out: 0.85, leave: 0.9 } as const;
/** How far in front of the oven the baker stands to load it. */
const STAND_OFF = 0.85;
export const ovenFront = (kind: OvenKind) => OVEN_Z + OVEN_SHAPE[kind].d / 2;
export const ovenStandZ = (kind: OvenKind) => ovenFront(kind) + STAND_OFF;
const trayDepth = (kind: OvenKind) => (kind === "test" ? 0.34 : Math.min(OVEN_SHAPE[kind].d * 0.7, 0.7));

/** The tray (or the test ramekin) on its way between counter and oven. Its origin is the edge nearest the baker. */
export function CarriedTray({ kind, batter }: { kind: OvenKind; batter: THREE.Material }) {
  const { w } = OVEN_SHAPE[kind];
  const depth = trayDepth(kind);
  if (kind === "test")
    return (
      <group position={[0, 0, depth / 2]}>
        <Cyl r={0.17} r2={0.2} h={0.16} slot="white" position={[0, 0.08, 0]} />
        <Cyl r={0.165} h={0.03} material={batter} position={[0, 0.16, 0]} noShadow />
      </group>
    );
  const width = Math.min(w * 0.62, 0.95);
  return (
    <group position={[0, 0, depth / 2]}>
      <Box size={[width, 0.05, depth]} slot="tray" position={[0, 0.025, 0]} sharp />
      <Box size={[width - 0.06, 0.03, depth - 0.06]} material={batter} position={[0, 0.06, 0]} noShadow />
    </group>
  );
}

interface Props {
  kind: OvenKind;
  batter: THREE.Material;
  dials: Dials;
  /** 0..1 while a bake runs, otherwise -1. Read every frame. */
  progress: () => number;
  onDial?: (dial: keyof Dials, value: number) => void;
  glowBoost?: number;
}

function Dial({ x, y, z, value, name, onDial }: { x: number; y: number; z: number; value: number; name: keyof Dials; onDial?: Props["onDial"] }) {
  const drag = useRef<{ x: number; y: number; v: number } | null>(null);
  const latest = useRef(value);
  latest.current = value;
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || !onDial) return;
      onDial(name, d.v + (e.clientX - d.x) * 0.45 - (e.clientY - d.y) * 0.45);
    };
    const up = () => (drag.current = null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [name, onDial]);
  const down = (e: ThreeEvent<PointerEvent>) => {
    if (!onDial) return;
    e.stopPropagation();
    drag.current = { x: e.clientX, y: e.clientY, v: latest.current };
  };
  const angle = -((value / 100) * 270 - 135) * (Math.PI / 180);
  return (
    <group position={[x, y, z]}>
      <mesh onPointerDown={down} visible={false}>
        <boxGeometry args={[0.34, 0.34, 0.2]} />
      </mesh>
      <group rotation-z={angle}>
        <Cyl r={0.1} h={0.07} slot="steel" rotation-x={Math.PI / 2} seg={useTheme().seg === 4 ? 8 : 28} />
        <Box size={[0.035, 0.1, 0.03]} slot="accent" position={[0, 0.06, 0.04]} noShadow sharp />
      </group>
    </group>
  );
}

/** One oven, three sizes. The side-hinged door, the glow and the tray follow the bake's progress. */
export function Oven({ kind, batter, dials, progress, onDial, glowBoost = 0 }: Props) {
  const { w, h, d, base } = OVEN_SHAPE[kind];
  const theme = useTheme();
  const door = useRef<THREE.Group>(null);
  const tray = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const glow = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1a0f0a", emissive: "#ff7a1a", emissiveIntensity: 0, roughness: 0.4 }),
    [],
  );
  const front = OVEN_Z + d / 2;
  const doorH = h * 0.58;
  const doorY = base + h * 0.08;
  const names = OVEN_DIALS[kind];
  const window_ = kind !== "competition";
  const shelfY = doorY + doorH * 0.45;
  // the small test oven has a drop-down flap; the big ovens have a door hinged on the left, behind the baker as seen from the camera
  const flap = kind === "test";
  const hingeX = flap ? 0 : w * 0.42;

  useFrame((state) => {
    const p = progress();
    const baking = p >= 0 && p < 1;
    // the door opens once the baker stands in front of it and is shut again before the baker walks off
    const open = !baking
      ? 0
      : p < STEP.open
        ? 0
        : p < STEP.arrive
          ? (p - STEP.open) / (STEP.arrive - STEP.open)
          : p < STEP.inside
            ? 1
            : p < STEP.shut
              ? 1 - (p - STEP.inside) / (STEP.shut - STEP.inside)
              : p < STEP.reopen
                ? 0
                : p < STEP.pull
                  ? (p - STEP.reopen) / (STEP.pull - STEP.reopen)
                  : p < STEP.out
                    ? 1
                    : Math.max(0, 1 - (p - STEP.out) / (STEP.leave - STEP.out));
    if (door.current) {
      if (flap) door.current.rotation.x = open * 1.45;
      else door.current.rotation.y = -open * DOOR_SWING;
    }
    const heat = baking && p > STEP.shut && p < STEP.reopen ? 1 : 0;
    const flicker = 0.85 + Math.sin(state.clock.elapsedTime * 9) * 0.15;
    glow.emissiveIntensity = (heat * 2.2 + glowBoost) * flicker;
    if (light.current) light.current.intensity = (heat * 3 + glowBoost * 1.5) * flicker;
    if (tray.current) {
      // between the baker's hands (out = 1) and the shelf (out = 0)
      tray.current.visible = baking && p >= STEP.arrive && p < STEP.out;
      const out = p < STEP.inside ? 1 - (p - STEP.arrive) / (STEP.inside - STEP.arrive) : p > STEP.pull ? (p - STEP.pull) / (STEP.out - STEP.pull) : 0;
      const depth = trayDepth(kind);
      const shelfZ = front - d * 0.45 + depth / 2;
      const handZ = front + STAND_OFF - CARRY_Z;
      tray.current.position.z = shelfZ + out * (handZ - shelfZ);
      tray.current.position.y = shelfY + out * (CARRY_Y - shelfY);
    }
  });

  return (
    <group>
      {kind === "test" && <Box size={[1.25, base, 0.85]} slot="counter" position={[OVEN_X, base / 2, OVEN_Z]} />}
      {kind === "service" &&
        [-1, 1].map((sx) => <Box key={sx} size={[0.1, base, d * 0.9]} slot="ovenDark" position={[OVEN_X + sx * (w / 2 - 0.1), base / 2, OVEN_Z]} />)}
      <Box size={[w, h, d]} slot="ovenBody" position={[OVEN_X, base + h / 2, OVEN_Z]} />
      {/* cavity seen through the door */}
      <mesh position={[OVEN_X, doorY + doorH / 2, front + 0.005]} material={glow}>
        <planeGeometry args={[w * 0.74, doorH * 0.86]} />
      </mesh>
      <pointLight ref={light} position={[OVEN_X, doorY + doorH / 2, front + 0.4]} color="#ff8a3a" intensity={0} distance={4} decay={2} />
      <group ref={door} position={[OVEN_X - hingeX, doorY, front + 0.04]}>
        <Box size={[w * 0.84, doorH, 0.07]} slot={window_ ? "ovenDark" : "steel"} position={[hingeX, doorH / 2, 0]} />
        {window_ && (
          <mesh position={[hingeX, doorH / 2, 0.04]}>
            <planeGeometry args={[w * 0.6, doorH * 0.62]} />
            <meshStandardMaterial color={theme.mats.glass.color} roughness={0.1} metalness={0.3} transparent opacity={0.55} />
          </mesh>
        )}
        {flap ? <Box size={[w * 0.6, 0.05, 0.08]} slot="steel" position={[0, doorH - 0.08, 0.08]} /> : <Box size={[0.05, doorH * 0.5, 0.08]} slot="steel" position={[hingeX * 2 - 0.1, doorH / 2, 0.08]} />}
      </group>
      {/* control panel */}
      <Box size={[w * 0.92, h * 0.2, 0.06]} slot="ovenDark" position={[OVEN_X, base + h * 0.86, front + 0.03]} />
      {names.map((name, i) => (
        <Dial
          key={name}
          name={name}
          value={dials[name]}
          onDial={onDial}
          x={OVEN_X + (i - (names.length - 1) / 2) * Math.min(0.5, (w * 0.8) / names.length)}
          y={base + h * 0.86}
          z={front + 0.09}
        />
      ))}
      {kind === "competition" && <Cyl r={0.14} h={0.9} slot="steel" position={[OVEN_X + 0.5, base + h + 0.45, OVEN_Z - 0.1]} />}
      {/* tray on its way in and out */}
      {/* rotated so the tray's near edge points at the baker, as in the baker's hands */}
      <group ref={tray} position={[OVEN_X, shelfY, front]} rotation-y={Math.PI} visible={false}>
        <CarriedTray kind={kind} batter={batter} />
      </group>
    </group>
  );
}
