import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { type Dials, type OvenKind, OVEN_DIALS } from "../sim/bake";
import { play } from "../audio";
import { CARRY_Y, CARRY_Z } from "./Baker";
import { Box, Cyl, useTheme } from "./theme";

export const OVEN_X = 3.15; // leaves a walkway between the island's end and the open oven door
export const OVEN_Z = -1.55;
const FLAP_OPEN = 1.45;
export const OVEN_SHAPE: Record<OvenKind, { w: number; h: number; d: number; base: number }> = {
  test: { w: 0.95, h: 0.62, d: 0.7, base: 0.95 },
  service: { w: 1.35, h: 1.45, d: 0.9, base: 0.3 },
  competition: { w: 1.9, h: 2.45, d: 1.0, base: 0.08 },
};
/** Every oven has a drop-down door, hinged at its bottom edge: bottom height, door height, width. */
const DOOR: Record<OvenKind, { y: number; h: number; w: number }> = {
  test: { y: 1.0, h: 0.36, w: 0.8 },
  service: { y: 0.74, h: 0.44, w: 1.05 },
  competition: { y: 0.76, h: 0.46, w: 1.05 },
};

/**
 * A bake, in seconds: the baker walks to the oven and pulls the door down, fetches the tray, slides it in,
 * shuts the door, waits, opens it again, pulls the tray out, carries it back, then returns to shut the door.
 */
const AT = { toOven: 0.5, opened: 1.0, pickup: 1.7, arrive: 2.4, inside: 2.9, shut: 3.4, reopen: 4.8, pull: 5.3, out: 5.8, down: 6.5, back: 7.1 } as const;
export const BAKE_SECONDS = 7.6;
export const STEP = Object.fromEntries(Object.entries(AT).map(([k, v]) => [k, v / BAKE_SECONDS])) as Record<keyof typeof AT, number>;
const ramp = (p: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** How far the door is open (0..1) at bake progress p. */
export function doorOpenAt(p: number): number {
  if (p < 0 || p >= 1) return 0;
  if (p < STEP.inside) return ramp(p, STEP.toOven, STEP.opened);
  if (p < STEP.reopen) return 1 - ramp(p, STEP.inside, STEP.shut);
  if (p < STEP.back) return ramp(p, STEP.reopen, STEP.pull);
  return 1 - ramp(p, STEP.back, 1);
}
export const ovenFront = (kind: OvenKind) => OVEN_Z + OVEN_SHAPE[kind].d / 2;
/** Where the baker stands with the door shut, and a step further back with it down. */
export const ovenNearZ = (kind: OvenKind) => ovenFront(kind) + 0.55;
export const ovenStandZ = (kind: OvenKind) => ovenFront(kind) + DOOR[kind].h + 0.5;
/** The door handle in the room, written every frame, for the baker's hand. */
export const doorHandle = new THREE.Vector3();
const trayDepth = (kind: OvenKind) => (kind === "test" ? 0.34 : 0.5);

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

/** One oven, three sizes. The drop-down door, the glow and the tray follow the bake's progress. */
export function Oven({ kind, batter, dials, progress, onDial, glowBoost = 0 }: Props) {
  const { w, h, d, base } = OVEN_SHAPE[kind];
  const theme = useTheme();
  const flap = useRef<THREE.Group>(null);
  const tray = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const wasOpen = useRef(0);
  const glow = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1a0f0a", emissive: "#ff7a1a", emissiveIntensity: 0, roughness: 0.4 }),
    [],
  );
  const front = ovenFront(kind);
  const door = DOOR[kind];
  const names = OVEN_DIALS[kind];
  const window_ = kind !== "competition";
  const shelfY = door.y + door.h * 0.45;

  useFrame((state) => {
    const p = progress();
    const baking = p >= 0 && p < 1;
    const open = doorOpenAt(p);
    if ((open > 0 && wasOpen.current === 0) || (open < 1 && wasOpen.current === 1)) play("oven-door");
    wasOpen.current = open;
    const a = open * FLAP_OPEN;
    if (flap.current) flap.current.rotation.x = a;
    const reach = door.h - 0.07;
    doorHandle.set(OVEN_X - 0.15, door.y + reach * Math.cos(a) - 0.08 * Math.sin(a), front + 0.04 + reach * Math.sin(a) + 0.08 * Math.cos(a));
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
      const handZ = ovenStandZ(kind) - CARRY_Z;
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
      <mesh position={[OVEN_X, door.y + door.h / 2, front + 0.005]} material={glow}>
        <planeGeometry args={[door.w * 0.9, door.h * 0.88]} />
      </mesh>
      <pointLight ref={light} position={[OVEN_X, door.y + door.h / 2, front + 0.4]} color="#ff8a3a" intensity={0} distance={4} decay={2} />
      <group ref={flap} position={[OVEN_X, door.y, front + 0.04]}>
        <Box size={[door.w, door.h, 0.07]} slot={window_ ? "ovenDark" : "steel"} position={[0, door.h / 2, 0]} />
        {window_ && (
          <mesh position={[0, door.h / 2 - 0.03, 0.04]}>
            <planeGeometry args={[door.w * 0.7, door.h * 0.5]} />
            <meshStandardMaterial color={theme.mats.glass.color} roughness={0.1} metalness={0.3} transparent opacity={0.55} />
          </mesh>
        )}
        <Box size={[door.w * 0.6, 0.05, 0.08]} slot={window_ ? "steel" : "ovenDark"} position={[0, door.h - 0.07, 0.08]} />
      </group>
      {/* the big oven's upper deck stays shut */}
      {kind === "competition" && <Box size={[door.w, 0.42, 0.07]} slot="steel" position={[OVEN_X, 1.56, front + 0.04]} />}
      {kind === "competition" && <Box size={[door.w * 0.6, 0.05, 0.08]} slot="ovenDark" position={[OVEN_X, 1.7, front + 0.12]} />}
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
      {/* tray on its way in and out; rotated so its near edge points at the baker, as in the baker's hands */}
      <group ref={tray} position={[OVEN_X, shelfY, front]} rotation-y={Math.PI} visible={false}>
        <CarriedTray kind={kind} batter={batter} />
      </group>
    </group>
  );
}
