import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { type Dials, type OvenKind, OVEN_DIALS } from "../sim/bake";
import { Box, Cyl, useMat, useTheme } from "./theme";

export const OVEN_X = 2.9;
export const OVEN_Z = -1.55;
export const OVEN_SHAPE: Record<OvenKind, { w: number; h: number; d: number; base: number }> = {
  test: { w: 0.95, h: 0.62, d: 0.7, base: 0.95 },
  service: { w: 1.35, h: 1.45, d: 0.9, base: 0.3 },
  competition: { w: 1.9, h: 2.45, d: 1.0, base: 0.08 },
};

interface Props {
  kind: OvenKind;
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
        <Cyl r={0.1} h={0.07} slot="steel" rotation-x={Math.PI / 2} seg={useTheme().seg === 4 ? 8 : undefined} />
        <Box size={[0.035, 0.1, 0.03]} slot="accent" position={[0, 0.06, 0.04]} noShadow sharp />
      </group>
    </group>
  );
}

/** One oven, three sizes. The door, the glow and the travelling tray follow the bake's progress. */
export function Oven({ kind, dials, progress, onDial, glowBoost = 0 }: Props) {
  const { w, h, d, base } = OVEN_SHAPE[kind];
  const theme = useTheme();
  const door = useRef<THREE.Group>(null);
  const tray = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const trayMat = useMat("tray");
  const glow = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1a0f0a", emissive: "#ff7a1a", emissiveIntensity: 0, roughness: 0.4 }),
    [],
  );
  const front = OVEN_Z + d / 2;
  const doorH = h * 0.58;
  const doorY = base + h * 0.08;
  const names = OVEN_DIALS[kind];
  const window_ = kind !== "competition";

  useFrame((state) => {
    const p = progress();
    const baking = p >= 0 && p < 1;
    const open = !baking ? 0 : p < 0.2 ? 1 : p < 0.3 ? 1 - (p - 0.2) / 0.1 : p < 0.78 ? 0 : p < 0.86 ? (p - 0.78) / 0.08 : 1;
    if (door.current) door.current.rotation.x = open * 1.35;
    const heat = baking && p > 0.28 && p < 0.8 ? 1 : 0;
    const flicker = 0.85 + Math.sin(state.clock.elapsedTime * 9) * 0.15;
    glow.emissiveIntensity = (heat * 2.2 + glowBoost) * flicker;
    if (light.current) light.current.intensity = (heat * 3 + glowBoost * 1.5) * flicker;
    if (tray.current) {
      tray.current.visible = baking;
      const out = p < 0.2 ? 1 - p / 0.2 : p > 0.86 ? (p - 0.86) / 0.14 : 0;
      tray.current.position.z = front - d * 0.45 + out * (d * 0.45 + 0.75);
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
      {/* door, hinged at the bottom */}
      <group ref={door} position={[OVEN_X, doorY, front + 0.04]}>
        <Box size={[w * 0.84, doorH, 0.07]} slot={window_ ? "ovenDark" : "steel"} position={[0, doorH / 2, 0]} />
        {window_ && (
          <mesh position={[0, doorH / 2, 0.04]}>
            <planeGeometry args={[w * 0.6, doorH * 0.62]} />
            <meshStandardMaterial color={theme.mats.glass.color} roughness={0.1} metalness={0.3} transparent opacity={0.55} />
          </mesh>
        )}
        <Box size={[w * 0.6, 0.05, 0.08]} slot="steel" position={[0, doorH - 0.08, 0.08]} />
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
      <group ref={tray} position={[OVEN_X, doorY + doorH * 0.45, front]} visible={false}>
        <mesh material={trayMat} castShadow>
          <boxGeometry args={[Math.min(w * 0.62, 0.95), 0.05, Math.min(d * 0.7, 0.7)]} />
        </mesh>
      </group>
    </group>
  );
}
