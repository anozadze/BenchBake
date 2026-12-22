import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { Ball, Box, Cyl, type Slot, useTheme } from "./theme";

export type Pose = "idle" | "taste" | "cheer";
interface Props {
  position?: [number, number, number];
  rotationY?: number;
  apron?: Slot;
  hair?: Slot;
  shirt?: Slot;
  hat?: boolean;
  /** x the baker walks to; read every frame. */
  targetX?: () => number;
  /** True while stirring the bowl in front of them. */
  busy?: () => boolean;
  pose?: () => Pose;
}

const WALK_SPEED = 2.2;
const ARM_EASE = 10;
const STIR_RATE = 4;

/** One person, drawn two ways: a block figure, or a clay figure with human proportions (about 1.75 tall). */
export function Baker({ position = [0, 0, 0], rotationY = 0, apron = "apron", hair = "hair", shirt = "shirt", hat = true, targetX, busy, pose }: Props) {
  const theme = useTheme();
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const spoon = useRef<THREE.Group>(null);
  const phase = useRef(Math.abs(position[0] * 3.1 + position[2]));
  useFrame((state, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime + phase.current;
    let walking = false;
    if (targetX) {
      const dx = targetX() - g.position.x;
      if (Math.abs(dx) > 0.02) {
        g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * WALK_SPEED);
        walking = true;
      }
    }
    const work = !walking && !!busy?.();
    const p = pose?.() ?? "idle";
    const st = state.clock.elapsedTime * STIR_RATE;
    let lx = Math.sin(t * 1.6) * 0.06;
    let rx = -lx;
    let lz = 0;
    let rz = 0;
    let hop = 0;
    if (walking) {
      lx = Math.sin(t * 9) * 0.6;
      rx = -lx;
      hop = Math.abs(Math.sin(t * 9)) * 0.04;
    } else if (p === "taste") {
      rx = -2.2 + Math.sin(t * 8) * 0.08;
      rz = -0.3;
    } else if (p === "cheer") {
      rx = -2.85;
      hop = Math.abs(Math.sin(t * 5)) * 0.04;
    } else if (work) {
      lx = -1.15;
      lz = 0.15;
      rx = -1.35 + Math.sin(st) * 0.1;
      rz = -0.35 + Math.cos(st) * 0.12;
    }
    const k = Math.min(1, dt * ARM_EASE);
    const l = armL.current;
    const r = armR.current;
    if (l) {
      l.rotation.x += (lx - l.rotation.x) * k;
      l.rotation.z += (lz - l.rotation.z) * k;
    }
    if (r) {
      r.rotation.x += (rx - r.rotation.x) * k;
      r.rotation.z += (rz - r.rotation.z) * k;
    }
    g.rotation.x += ((work ? 0.1 : 0) - g.rotation.x) * k;
    g.position.y = position[1] + hop;
    if (spoon.current) spoon.current.visible = work;
  });

  if (theme.id === "voxel")
    return (
      <group ref={root} position={position} rotation-y={rotationY}>
        <Box size={[0.2, 0.62, 0.22]} slot="pants" position={[-0.11, 0.31, 0]} />
        <Box size={[0.2, 0.62, 0.22]} slot="pants" position={[0.11, 0.31, 0]} />
        <Box size={[0.44, 0.62, 0.24]} slot={shirt} position={[0, 0.93, 0]} />
        <Box size={[0.46, 0.56, 0.03]} slot={apron} position={[0, 0.88, 0.13]} noShadow />
        <group ref={armL} position={[-0.32, 1.2, 0]}>
          <Box size={[0.18, 0.6, 0.2]} slot="skin" position={[0, -0.28, 0]} />
        </group>
        <group ref={armR} position={[0.32, 1.2, 0]}>
          <Box size={[0.18, 0.6, 0.2]} slot="skin" position={[0, -0.28, 0]} />
        </group>
        <Box size={[0.42, 0.42, 0.42]} slot="skin" position={[0, 1.46, 0]} />
        <Box size={[0.44, 0.12, 0.44]} slot={hair} position={[0, 1.63, -0.01]} noShadow />
        <Box size={[0.07, 0.07, 0.02]} slot="black" position={[-0.1, 1.48, 0.215]} noShadow />
        <Box size={[0.07, 0.07, 0.02]} slot="black" position={[0.1, 1.48, 0.215]} noShadow />
        <Box size={[0.14, 0.04, 0.02]} slot="black" position={[0, 1.36, 0.215]} noShadow />
        {hat && <Box size={[0.46, 0.1, 0.46]} slot="hat" position={[0, 1.74, 0]} />}
        {hat && <Box size={[0.36, 0.22, 0.36]} slot="hat" position={[0, 1.9, 0]} />}
      </group>
    );

  return (
    <group ref={root} position={position} rotation-y={rotationY}>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.1, 0, 0]}>
          <Box size={[0.13, 0.07, 0.25]} slot="black" position={[0, 0.035, 0.03]} sharp noShadow />
          <Cyl r={0.075} r2={0.09} h={0.8} slot="pants" position={[0, 0.46, 0]} />
        </group>
      ))}
      <Cyl r={0.19} r2={0.215} h={0.56} slot={shirt} position={[0, 1.12, 0]} scale={[1, 1, 0.72]} />
      <Ball r={0.095} slot={shirt} position={[-0.24, 1.36, 0]} noShadow />
      <Ball r={0.095} slot={shirt} position={[0.24, 1.36, 0]} noShadow />
      {/* apron: bib and skirt */}
      <Box size={[0.26, 0.3, 0.03]} slot={apron} position={[0, 1.2, 0.155]} noShadow />
      <Box size={[0.42, 0.52, 0.03]} slot={apron} position={[0, 0.8, 0.14]} noShadow />
      <group ref={armL} position={[-0.27, 1.36, 0]}>
        <Cyl r={0.055} h={0.28} slot={shirt} position={[0, -0.14, 0]} />
        <Cyl r={0.045} h={0.27} slot="skin" position={[0, -0.4, 0]} noShadow />
        <Ball r={0.058} slot="skin" position={[0, -0.56, 0]} noShadow />
      </group>
      <group ref={armR} position={[0.27, 1.36, 0]}>
        <Cyl r={0.055} h={0.28} slot={shirt} position={[0, -0.14, 0]} />
        <Cyl r={0.045} h={0.27} slot="skin" position={[0, -0.4, 0]} noShadow />
        <Ball r={0.058} slot="skin" position={[0, -0.56, 0]} noShadow />
        {busy && (
          <group ref={spoon} position={[0, -0.56, 0]} rotation-x={1.35} visible={false}>
            <Cyl r={0.014} h={0.36} slot="wood" position={[0, -0.12, 0]} noShadow />
            <Ball r={0.04} slot="wood" position={[0, -0.31, 0]} noShadow />
          </group>
        )}
      </group>
      <Cyl r={0.055} h={0.1} slot="skin" position={[0, 1.44, 0]} noShadow />
      <Ball r={0.15} slot="skin" position={[0, 1.6, 0]} scale={[0.93, 1.05, 0.96]} />
      <Ball r={0.026} slot="skin" position={[0, 1.585, 0.145]} noShadow />
      <Ball r={0.017} slot="black" position={[-0.055, 1.625, 0.132]} noShadow />
      <Ball r={0.017} slot="black" position={[0.055, 1.625, 0.132]} noShadow />
      <Ball r={0.155} slot={hair} position={[0, 1.635, -0.045]} noShadow />
      {hat && <Cyl r={0.14} h={0.13} slot="hat" position={[0, 1.79, -0.01]} noShadow />}
      {hat && <Ball r={0.175} slot="hat" position={[0, 1.91, -0.01]} scale={[1, 0.68, 1]} />}
    </group>
  );
}
