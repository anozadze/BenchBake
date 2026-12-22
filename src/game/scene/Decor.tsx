import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { KitchenId } from "../sim/franchise";
import { Ball, Box, Cyl } from "./theme";

/** Each franchise kitchen has its own colours and a few props, on the map and inside. */
export interface KitchenLook {
  wall: string;
  floor: string;
  house: string;
  roof: string;
  trim: string;
}
export const KITCHEN_LOOK: Partial<Record<KitchenId, KitchenLook>> = {
  corner: { wall: "#c98570", floor: "#8f6a55", house: "#c9806a", roof: "#5b3a33", trim: "#b3392c" },
  butter: { wall: "#f4e2a6", floor: "#d9b98a", house: "#f6e3a1", roof: "#8aa6c9", trim: "#b79ad6" },
  mill: { wall: "#bdb5a6", floor: "#8c7a66", house: "#c8c0b0", roof: "#6f5a45", trim: "#d9b65a" },
  sunny: { wall: "#f9c79b", floor: "#e8cf9e", house: "#fff0d2", roof: "#f2795f", trim: "#39b8ab" },
};

const tints = new Map<string, THREE.MeshStandardMaterial>();
export function tint(color: string): THREE.MeshStandardMaterial {
  let m = tints.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    tints.set(color, m);
  }
  return m;
}

const FRONDS = [0, 1, 2, 3, 4, 5] as const;
export function Palm({ position, h = 1.5, pot = false }: { position: [number, number, number]; h?: number; pot?: boolean }) {
  const base = pot ? 0.2 : 0;
  return (
    <group position={position}>
      {pot && <Cyl r={0.17} r2={0.22} h={0.28} material={tint("#c96f4a")} position={[0, 0.14, 0]} />}
      <Cyl r={0.065} r2={0.045} h={h} slot="trunk" position={[0.05, base + h / 2, 0]} rotation-z={-0.07} />
      {FRONDS.map((i) => (
        <group key={i} position={[0.1, base + h, 0]} rotation-y={(i * Math.PI) / 3 + 0.3}>
          <Box size={[0.8, 0.03, 0.2]} material={tint(i % 2 ? "#4fa05a" : "#3f8d55")} position={[0.37, -0.09, 0]} rotation-z={-0.38} sharp />
        </group>
      ))}
      <Ball r={0.07} material={tint("#7a5230")} position={[0.1, base + h - 0.06, 0.06]} noShadow />
    </group>
  );
}

function Sack({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Cyl r={0.2} r2={0.17} h={0.46} material={tint("#e8dcc0")} position={[0, 0.23, 0]} />
      <Ball r={0.1} material={tint("#e8dcc0")} position={[0, 0.5, 0]} noShadow />
    </group>
  );
}

/** Props inside a visited kitchen. They stand along the walls and in corners, never on the work surface. */
export function KitchenDecor({ id }: { id: KitchenId }) {
  if (id === "sunny")
    return (
      <group>
        <Palm position={[-3.6, 0, 1.75]} pot />
        <Palm position={[-2.9, 0, 2.05]} h={1.05} pot />
        {/* surfboard and a sun on the side wall */}
        <Box size={[0.07, 1.8, 0.42]} material={tint("#ffd166")} position={[-4.1, 0.92, -1.3]} rotation-z={-0.07} />
        <Box size={[0.075, 0.16, 0.43]} material={tint("#39b8ab")} position={[-4.09, 1.2, -1.3]} rotation-z={-0.07} noShadow sharp />
        <Cyl r={0.34} h={0.04} material={tint("#ffc64a")} position={[-4.16, 2.95, -1.3]} rotation-z={Math.PI / 2} noShadow />
        {/* fruit on the back counter */}
        <Cyl r={0.2} r2={0.24} h={0.08} material={tint("#39b8ab")} position={[-1.8, 0.96, -2.3]} noShadow />
        <Ball r={0.08} material={tint("#f29a3b")} position={[-1.86, 1.05, -2.3]} noShadow />
        <Ball r={0.08} material={tint("#f6d04d")} position={[-1.72, 1.05, -2.26]} noShadow />
        <Ball r={0.07} material={tint("#e85d4a")} position={[-1.79, 1.06, -2.38]} noShadow />
      </group>
    );
  if (id === "corner")
    return (
      <group>
        {/* copper pans on the splashback, loaves on the counter, a chalkboard */}
        {[-3.2, -2.85, -2.5].map((x, i) => (
          <Cyl key={x} r={0.11 + i * 0.02} h={0.03} material={tint("#c2703d")} position={[x, 1.5, -2.59]} rotation-x={Math.PI / 2} noShadow />
        ))}
        {[-1.9, -1.5, -1.1].map((x) => (
          <Box key={x} size={[0.3, 0.13, 0.15]} material={tint("#c98b4a")} position={[x, 0.99, -2.3]} noShadow />
        ))}
        <Box size={[0.05, 0.9, 1.2]} slot="black" position={[-4.16, 1.9, -1.4]} noShadow sharp />
        <Box size={[0.06, 0.06, 0.8]} slot="white" position={[-4.14, 2.1, -1.4]} noShadow sharp />
        <Box size={[0.06, 0.06, 0.5]} slot="white" position={[-4.14, 1.85, -1.55]} noShadow sharp />
        <Box size={[1.1, 0.03, 0.6]} material={tint("#b3392c")} position={[-3.3, 0.015, 1.6]} noShadow sharp />
      </group>
    );
  if (id === "butter")
    return (
      <group>
        {/* lavender pots, butter blocks and a framed picture */}
        {[-3.6, -3.2].map((x) => (
          <group key={x} position={[x, 0.92, -2.3]}>
            <Cyl r={0.08} r2={0.1} h={0.16} material={tint("#f6f1e7")} position={[0, 0.08, 0]} noShadow />
            <Ball r={0.11} material={tint("#b79ad6")} position={[0, 0.26, 0]} noShadow />
          </group>
        ))}
        {[0, 1, 2].map((i) => (
          <Box key={i} size={[0.26, 0.09, 0.14]} slot="butter" position={[-1.7 + (i % 2) * 0.04, 0.97 + i * 0.09, -2.3]} noShadow />
        ))}
        <Box size={[0.05, 0.8, 0.9]} slot="white" position={[-4.16, 2, -1.4]} noShadow />
        <Box size={[0.06, 0.6, 0.7]} material={tint("#8aa6c9")} position={[-4.15, 2, -1.4]} noShadow sharp />
        <Cyl r={0.2} r2={0.14} h={0.5} slot="steel" position={[-3.6, 0.25, 1.7]} />
      </group>
    );
  if (id === "mill")
    return (
      <group>
        {/* flour sacks, a wheat sheaf and an old millstone */}
        <Sack position={[-3.7, 0, 1.6]} />
        <Sack position={[-3.25, 0, 1.85]} />
        <Sack position={[-3.75, 0, 1.05]} />
        <Cyl r={0.07} r2={0.2} h={0.8} material={tint("#d9b65a")} position={[3.7, 0.4, 1.5]} />
        <Cyl r={0.5} h={0.14} material={tint("#9a958c")} position={[-4.08, 0.5, -1.3]} rotation-z={Math.PI / 2 - 0.12} />
      </group>
    );
  return null;
}

/** What stands around a kitchen's house on the town map. */
export function HouseDecor({ id }: { id: KitchenId }) {
  const sails = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (sails.current) sails.current.rotation.z += Math.min(delta, 0.05) * 0.7;
  });
  if (id === "sunny")
    return (
      <group>
        <Box size={[1.5, 0.03, 1.4]} material={tint("#f0dca0")} position={[-0.25, 0.08, 0.2]} noShadow sharp />
        <Cyl r={0.02} h={0.8} slot="white" position={[-0.75, 0.4, 1.0]} noShadow />
        <Cyl r={0.42} r2={0.02} h={0.2} material={tint("#f2795f")} position={[-0.75, 0.85, 1.0]} />
      </group>
    );
  if (id === "mill")
    return (
      <group>
        {/* sails turn in front of the awning and roof, on an axle from the wall */}
        <Cyl r={0.04} h={0.5} slot="wood" position={[0, 1.55, 0.8]} rotation-x={Math.PI / 2} noShadow />
        <group ref={sails} position={[0, 1.55, 1.02]}>
          {[0, 1, 2, 3].map((i) => (
            <group key={i} rotation-z={(i * Math.PI) / 2}>
              <Box size={[0.14, 0.85, 0.03]} material={tint("#efe6d2")} position={[0, 0.5, 0]} sharp />
            </group>
          ))}
          <Cyl r={0.07} h={0.1} slot="wood" rotation-x={Math.PI / 2} noShadow />
        </group>
        <Box size={[0.9, 0.14, 0.7]} material={tint("#d9b65a")} position={[-1.15, 0.07, 0.3]} noShadow />
      </group>
    );
  if (id === "butter")
    return (
      <group>
        {[-0.42, 0.42].map((x) => (
          <group key={x} position={[x, 0.52, 0.68]}>
            <Box size={[0.3, 0.07, 0.1]} slot="wood" noShadow />
            <Ball r={0.06} material={tint("#b79ad6")} position={[-0.07, 0.07, 0]} noShadow />
            <Ball r={0.06} material={tint("#f29ab8")} position={[0.07, 0.07, 0]} noShadow />
          </group>
        ))}
        <Cyl r={0.13} r2={0.09} h={0.34} slot="steel" position={[0.95, 0.17, 0.5]} />
      </group>
    );
  if (id === "corner")
    return (
      <group>
        {[-0.4, 0, 0.4].map((x) => (
          <Box key={x} size={[0.2, 0.16, 0.51]} slot="white" position={[x, 0.92, 0.65]} noShadow sharp />
        ))}
        <Cyl r={0.025} h={1.1} slot="black" position={[-0.95, 0.55, 0.7]} noShadow />
        <Ball r={0.09} material={tint("#ffe58a")} position={[-0.95, 1.15, 0.7]} noShadow />
      </group>
    );
  return null;
}
