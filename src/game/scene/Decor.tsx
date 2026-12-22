import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { KitchenId } from "../sim/franchise";
import type { BakerLook } from "./Baker";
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
  // owner's house colours: Corner Crumb green, Butter Lane yellow, Old Mill blue, Sunny Side red
  corner: { wall: "#b9ceb0", floor: "#8f7a62", house: "#86b07f", roof: "#8b5a34", trim: "#c8402f" },
  butter: { wall: "#f4e2a6", floor: "#d9b98a", house: "#f2cf5b", roof: "#c08a4c", trim: "#b79ad6" },
  mill: { wall: "#b7c8d8", floor: "#8c7a66", house: "#86abcf", roof: "#48607c", trim: "#d9b65a" },
  sunny: { wall: "#f6c2ae", floor: "#e8cf9e", house: "#dc5f4b", roof: "#fbe9c6", trim: "#39b8ab" },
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
/** Sweets on the gingerbread roof: [offset along the eave, height up the slope 0..1, colour]. */
const SWEETS: readonly [number, number, string][] = [[-0.3, 0.22, "#e85d75"], [0.3, 0.22, "#f6d04d"], [0, 0.42, "#6fc3a0"], [-0.12, 0.66, "#f6d04d"], [0.14, 0.62, "#e85d75"]];
const GUMDROPS: readonly [number, number, string][] = [[-0.62, 0.85, "#e85d75"], [-0.45, 0.98, "#f6d04d"], [0.62, 0.85, "#6fc3a0"], [0.47, 0.98, "#b79ad6"]];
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

/** A small garden windmill for the map. Its sails (reach 0.3) turn in the plane z = 0.09 in front of the post. */
export function MiniWindmill({ position }: { position: [number, number, number] }) {
  const sails = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (sails.current) sails.current.rotation.z -= Math.min(delta, 0.05) * 1.6;
  });
  return (
    <group position={position}>
      <Cyl r={0.09} r2={0.05} h={0.72} material={tint("#86abcf")} position={[0, 0.36, 0]} />
      <Cyl r={0.08} r2={0} h={0.12} material={tint("#48607c")} position={[0, 0.78, 0]} noShadow />
      <group ref={sails} position={[0, 0.62, 0.09]}>
        {[0, 1, 2, 3].map((i) => (
          <group key={i} rotation-z={(i * Math.PI) / 2}>
            <Box size={[0.07, 0.28, 0.02]} material={tint("#efe6d2")} position={[0, 0.16, 0]} noShadow sharp />
          </group>
        ))}
        <Cyl r={0.03} h={0.05} slot="wood" rotation-x={Math.PI / 2} noShadow />
      </group>
    </group>
  );
}

/** What stands around a kitchen's house on the town map. */
export function HouseDecor({ id }: { id: KitchenId }) {
  const sails = useRef<THREE.Group>(null);
  const drops = useRef<THREE.Group>(null);
  const splash = useRef<THREE.Mesh>(null);
  useFrame((state, delta) => {
    if (sails.current) sails.current.rotation.z += Math.min(delta, 0.05) * 0.7;
    const t = state.clock.elapsedTime;
    drops.current?.children.forEach((d, i) => (d.position.y = 0.52 - ((t * 0.7 + i / 3) % 1) * 0.44));
    splash.current?.scale.setScalar(1 + Math.sin(t * 4) * 0.18);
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
        {/* butter waterfall: a butter block beside the house, a stream over its edge into the river */}
        <Box size={[0.45, 0.55, 0.4]} slot="butter" position={[0.96, 0.275, -0.1]} />
        <Box size={[0.52, 0.04, 0.24]} material={tint("#f5cf3f")} position={[0.99, 0.57, -0.1]} noShadow />
        <Box size={[0.05, 0.55, 0.24]} material={tint("#f5cf3f")} position={[1.26, 0.305, -0.1]} noShadow />
        <group ref={drops} position={[1.3, 0, -0.1]}>
          {[-0.07, 0.02, 0.08].map((z) => (
            <Ball key={z} r={0.035} material={tint("#fbe27a")} position={[0, 0.3, z]} noShadow />
          ))}
        </group>
        <Cyl r={0.3} h={0.02} material={tint("#f1dc86")} position={[1.42, 0.045, -0.1]} noShadow />
        <mesh ref={splash} material={tint("#fbe9a8")} position={[1.3, 0.07, -0.1]}>
          <cylinderGeometry args={[0.12, 0.12, 0.03, 20]} />
        </mesh>
      </group>
    );
  if (id === "corner")
    return (
      <group>
        {/* gingerbread house: icing along the eaves, sweets on the roof, candy canes at the door, gumdrops in front */}
        <Box size={[1.42, 0.07, 0.08]} slot="white" position={[0, 1.15, 0.68]} noShadow />
        <Box size={[0.08, 0.07, 1.42]} slot="white" position={[0.68, 1.15, 0]} noShadow />
        {[-0.56, -0.28, 0, 0.28, 0.56].map((a) => (
          <group key={a}>
            <Ball r={0.065} slot="white" position={[a, 1.1, 0.69]} noShadow />
            <Ball r={0.065} slot="white" position={[0.69, 1.1, a]} noShadow />
          </group>
        ))}
        {SWEETS.map(([a, t, c]) => (
          <group key={`${a}${t}`}>
            <Ball r={0.06} material={tint(c)} position={[a, 1.17 + 0.8 * t, 0.67 * (1 - t) + 0.01]} noShadow />
            <Ball r={0.06} material={tint(c)} position={[0.67 * (1 - t) + 0.01, 1.17 + 0.8 * t, -a]} noShadow />
          </group>
        ))}
        {[-0.27, 0.27].map((x) => (
          <group key={x} position={[x, 0, 0.7]}>
            <Cyl r={0.03} h={0.5} slot="white" position={[0, 0.25, 0]} noShadow />
            {[0.1, 0.25, 0.4].map((y) => (
              <Cyl key={y} r={0.033} h={0.06} material={tint("#c8402f")} position={[0, y, 0]} noShadow />
            ))}
            <Ball r={0.05} material={tint("#c8402f")} position={[0, 0.53, 0]} noShadow />
          </group>
        ))}
        {GUMDROPS.map(([x, z, c]) => (
          <Ball key={`${x}${z}`} r={0.08} material={tint(c)} position={[x, 0.03, z]} scale={[1, 0.9, 1]} noShadow />
        ))}
        {[-0.4, 0, 0.4].map((x) => (
          <Box key={x} size={[0.2, 0.16, 0.51]} slot="white" position={[x, 0.92, 0.65]} noShadow sharp />
        ))}
        <Cyl r={0.025} h={1.1} slot="black" position={[-0.95, 0.55, 0.7]} noShadow />
        <Ball r={0.09} material={tint("#ffe58a")} position={[-0.95, 1.15, 0.7]} noShadow />
      </group>
    );
  return null;
}

/** Each franchise kitchen has its own baker, dressed for the house. */
export const KITCHEN_BAKER: Record<KitchenId, BakerLook> = {
  // a gingerbread granny in a red headscarf
  corner: { skin: "#f0c9a8", hair: "#cfcac2", apron: "#c8402f", shirt: "#4f8a55", hat: "bandana", hairLength: 1, build: 1 },
  // a round, rosy pâtissier in butter yellow and lavender
  butter: { skin: "#f6d3bd", hair: "#8a5a34", apron: "#b79ad6", shirt: "#f2cf5b", hat: "beret", hairLength: 0, build: 2 },
  // a lean old miller, dusted with flour
  mill: { skin: "#e6b996", hair: "#f1ede4", apron: "#d9b65a", shirt: "#5f86ad", hat: "cap", hairLength: 0, build: 0 },
  // a beach baker with a straw hat and sunglasses
  sunny: { skin: "#c98a5e", hair: "#e9c46a", apron: "#f2795f", shirt: "#39b8ab", hat: "none", hairLength: 2, build: 1 },
  // a sailor from the harbour
  harbour: { skin: "#e3b48e", hair: "#3b2f2a", apron: "#f4f1e8", shirt: "#2f4a6b", hat: "cap", hairLength: 0, build: 1 },
};

/** The details that make each kitchen's baker their own; in the figure's measures (head centre at y 1.44, face at z 0.3). */
export function KitchenBakerExtras({ id }: { id: KitchenId }) {
  if (id === "sunny")
    return (
      <group>
        <Cyl r={0.5} h={0.03} material={tint("#e3c57a")} position={[0, 1.7, 0]} noShadow />
        <Cyl r={0.25} r2={0.27} h={0.2} material={tint("#e3c57a")} position={[0, 1.8, 0]} noShadow />
        <Cyl r={0.275} h={0.05} material={tint("#f2795f")} position={[0, 1.74, 0]} noShadow />
        {[-0.1, 0.1].map((x) => (
          <Box key={x} size={[0.15, 0.09, 0.03]} slot="black" position={[x, 1.48, 0.3]} noShadow />
        ))}
        {/* flower garland */}
        {[-0.2, -0.1, 0, 0.1, 0.2].map((x, i) => (
          <Ball key={x} r={0.05} material={tint(i % 2 ? "#ffd166" : "#f29ab8")} position={[x, 1.12 - Math.abs(x) * 0.25, 0.22 + (0.2 - Math.abs(x)) * 0.25]} noShadow />
        ))}
      </group>
    );
  if (id === "mill")
    return (
      <group>
        {[-0.08, 0.08].map((x) => (
          <Ball key={x} r={0.07} material={tint("#f1ede4")} position={[x, 1.35, 0.28]} scale={[1.5, 0.7, 0.6]} noShadow />
        ))}
        {/* flour on the apron */}
        <Ball r={0.07} material={tint("#f4f0e6")} position={[0.08, 0.86, 0.22]} scale={[1, 1, 0.2]} noShadow />
        <Ball r={0.05} material={tint("#f4f0e6")} position={[-0.09, 0.7, 0.23]} scale={[1, 1, 0.2]} noShadow />
      </group>
    );
  if (id === "corner")
    return (
      <group>
        <Ball r={0.13} material={tint("#cfcac2")} position={[0, 1.6, -0.3]} noShadow />
        {[-0.1, 0.1].map((x) => (
          <Cyl key={x} r={0.07} h={0.015} slot="white" position={[x, 1.48, 0.3]} rotation-x={Math.PI / 2} noShadow />
        ))}
        {[-0.2, 0.2].map((x) => (
          <Ball key={x} r={0.05} material={tint("#ef9a9a")} position={[x, 1.38, 0.21]} noShadow />
        ))}
        {/* gingerbread buttons */}
        {[0.95, 0.8].map((y) => (
          <Ball key={y} r={0.04} material={tint("#9a5b2c")} position={[0, y, 0.27]} noShadow />
        ))}
      </group>
    );
  if (id === "butter")
    return (
      <group>
        {[-0.2, 0.2].map((x) => (
          <Ball key={x} r={0.055} material={tint("#f29ab8")} position={[x, 1.38, 0.21]} noShadow />
        ))}
        {/* a bow tie and a pat of butter on the apron */}
        {[-0.07, 0.07].map((x) => (
          <Ball key={x} r={0.06} material={tint("#b79ad6")} position={[x, 1.13, 0.24]} scale={[1, 0.8, 0.5]} noShadow />
        ))}
        <Box size={[0.14, 0.09, 0.03]} slot="butter" position={[0, 0.82, 0.3]} noShadow />
      </group>
    );
  if (id === "harbour")
    return (
      <group>
        {[0.95, 0.83, 0.71].map((y) => (
          <Box key={y} size={[0.36, 0.04, 0.02]} material={tint("#2f4a6b")} position={[0, y, 0.275]} noShadow />
        ))}
      </group>
    );
  return null;
}
