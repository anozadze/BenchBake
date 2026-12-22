import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";
import { Ball, Box, Cyl, type Slot, useTheme } from "./theme";

interface Props {
  position?: [number, number, number];
  rotationY?: number;
  apron?: Slot;
  hair?: Slot;
  /** x the baker walks to; read every frame. */
  targetX?: () => number;
  busy?: () => boolean;
}

/** One baker, drawn three ways: block figure, clay toy, plain mannequin. */
export function Baker({ position = [0, 0, 0], rotationY = 0, apron = "apron", hair = "hair", targetX, busy }: Props) {
  const theme = useTheme();
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const phase = useRef(Math.abs(position[0] * 3.1 + position[2]));
  useFrame((state, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime + phase.current;
    let walking = 0;
    if (targetX) {
      const dx = targetX() - g.position.x;
      if (Math.abs(dx) > 0.02) {
        g.position.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 2.2);
        walking = 1;
      }
    }
    const work = busy?.() ? 1 : 0;
    g.position.y = position[1] + Math.abs(Math.sin(t * (walking ? 9 : 1.6))) * (walking ? 0.05 : 0.015);
    const swing = walking ? Math.sin(t * 9) * 0.7 : work ? -0.9 + Math.sin(t * 7) * 0.25 : Math.sin(t * 1.6) * 0.08;
    if (armL.current) armL.current.rotation.x = swing;
    if (armR.current) armR.current.rotation.x = walking ? -swing : work ? -0.9 - Math.sin(t * 7) * 0.25 : -swing;
  });

  if (theme.id === "voxel")
    return (
      <group ref={root} position={position} rotation-y={rotationY}>
        <Box size={[0.2, 0.62, 0.22]} slot="pants" position={[-0.11, 0.31, 0]} />
        <Box size={[0.2, 0.62, 0.22]} slot="pants" position={[0.11, 0.31, 0]} />
        <Box size={[0.44, 0.62, 0.24]} slot="accent" position={[0, 0.93, 0]} />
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
        <Box size={[0.46, 0.1, 0.46]} slot="hat" position={[0, 1.74, 0]} />
        <Box size={[0.36, 0.22, 0.36]} slot="hat" position={[0, 1.9, 0]} />
      </group>
    );

  const real = theme.id === "real";
  const s = real ? 0.8 : 1;
  return (
    <group ref={root} position={position} rotation-y={rotationY}>
      <Cyl r={0.09 * s} h={real ? 0.8 : 0.5} slot="pants" position={[-0.12 * s, real ? 0.4 : 0.25, 0]} />
      <Cyl r={0.09 * s} h={real ? 0.8 : 0.5} slot="pants" position={[0.12 * s, real ? 0.4 : 0.25, 0]} />
      <Cyl r={0.3 * s} r2={0.22 * s} h={0.72} slot={real ? "skin" : "accent"} position={[0, real ? 1.12 : 0.82, 0]} />
      <Box size={[0.4 * s, 0.56, 0.06]} slot={apron} position={[0, real ? 1.02 : 0.76, 0.24 * s]} noShadow />
      <group ref={armL} position={[-0.32 * s, real ? 1.4 : 1.08, 0]}>
        <Cyl r={0.065} h={0.5} slot={real ? "skin" : "accent"} position={[0, -0.24, 0]} />
        <Ball r={0.085} slot="skin" position={[0, -0.52, 0]} />
      </group>
      <group ref={armR} position={[0.32 * s, real ? 1.4 : 1.08, 0]}>
        <Cyl r={0.065} h={0.5} slot={real ? "skin" : "accent"} position={[0, -0.24, 0]} />
        <Ball r={0.085} slot="skin" position={[0, -0.52, 0]} />
      </group>
      <Ball r={real ? 0.16 : 0.3} slot="skin" position={[0, real ? 1.68 : 1.44, 0]} />
      {!real && (
        <>
          <Ball r={0.035} slot="black" position={[-0.1, 1.48, 0.275]} noShadow />
          <Ball r={0.035} slot="black" position={[0.1, 1.48, 0.275]} noShadow />
          <Ball r={0.31} slot={hair} position={[0, 1.5, -0.06]} noShadow />
        </>
      )}
      <Cyl r={real ? 0.14 : 0.24} h={real ? 0.16 : 0.16} slot="hat" position={[0, real ? 1.86 : 1.74, 0]} />
      <Ball r={real ? 0.17 : 0.29} slot="hat" position={[0, real ? 1.98 : 1.92, 0]} />
    </group>
  );
}
