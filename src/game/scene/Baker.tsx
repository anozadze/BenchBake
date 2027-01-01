import { useFrame } from "@react-three/fiber";
import { type ReactNode, useRef } from "react";
import * as THREE from "three";
import { Ball, Box, Cyl, type Slot, useTheme } from "./theme";
import { tint } from "./Decor";

/** The player's own choices for their baker, as colours. */
export interface BakerLook {
  skin: string;
  hair: string;
  apron: string;
  shirt: string;
  hat: "toque" | "cap" | "beret" | "bandana" | "none";
  hairLength: 0 | 1 | 2;
  build: 0 | 1 | 2;
}
/** Torso width factor from thin to thick. */
const BUILD = [0.82, 1, 1.2] as const;
const paint = (color: string | undefined) => (color ? { material: tint(color) } : {});

export type Pose = "idle" | "taste" | "cheer" | "point";
/** Where the baker should be and what the hands do; read every frame. */
export interface BakerGoal {
  x: number;
  z: number;
  /** Heading once arrived (0 faces the room, Math.PI faces the back wall). */
  face: number;
  /** Holding something in front with both hands. */
  carry: boolean;
  /** Reaching forward, e.g. into the oven. */
  reach: boolean;
  speed: number;
  /** Fold legs and lower the body only once the classroom seat has been reached. */
  sit?: boolean;
  /** A choreographed route follows bake progress, even on a slow device. */
  scripted?: boolean;
  /** Once arrived: a point in the room the right hand holds, e.g. the oven door's handle. */
  grab?: THREE.Vector3 | null;
}
interface Props {
  /** Seated background characters are drawn once, then batched by the classroom. */
  staticPose?: boolean;
  /** A real seated pose for static classmates, not a standing figure sunk into the floor. */
  seated?: boolean;
  name?: string;
  position?: [number, number, number];
  rotationY?: number;
  apron?: Slot;
  hair?: Slot;
  shirt?: Slot;
  hat?: boolean;
  /** Given where the baker is now, where to head next. */
  goal?: (at: THREE.Vector3) => BakerGoal;
  /** A point in the room the left hand follows, or null. */
  leftHand?: () => THREE.Vector3 | null;
  /** Extra parts worn on the figure, in its own measures. */
  extras?: ReactNode;
  /** What the baker holds while goal().carry is true. Its origin is the edge nearest the body. */
  carried?: ReactNode;
  /** True while stirring the bowl in front of them. */
  busy?: () => boolean;
  /** While busy: the world point the right hand holds (the spoon's handle). */
  hand?: () => THREE.Vector3;
  /** Clay figure height factor; 1 is about 1.9 tall with the hat off. */
  size?: number;
  /** Chair seat top height; a seated figure rests its hips just above it. */
  seatHeight?: number;
  pose?: () => Pose;
  look?: BakerLook;
}

export const WALK_SPEED = 2.2;
/** Where the hands hold a carried thing, relative to the baker's feet. */
export const CARRY_Y = 1.08;
export const CARRY_Z = 0.58;
const ARM_EASE = 10;
const TURN_EASE = 8;
export const STIR_RATE = 4;
const DOWN = new THREE.Vector3(0, -1, 0);
const aim = new THREE.Vector3();
const aimQ = new THREE.Quaternion();

/** One person, drawn two ways: a block figure, or the round clay toy figure. */
export function Baker({ seated = false, staticPose = false, name = "baker", position = [0, 0, 0], rotationY = 0, apron = "apron", hair = "hair", shirt, hat: hatProp = true, goal, carried, busy, hand, size = 1.3, seatHeight = 0.51, pose, look, leftHand, extras }: Props) {
  const hat = look ? look.hat === "toque" : hatProp;
  const wide = BUILD[look?.build ?? 1];
  const theme = useTheme();
  const block = theme.id === "voxel";
  const hipHeight = block ? 0.62 : 0.5 * size;
  const seatedY = seatHeight + 0.1 * (block ? 1 : size) - hipHeight;
  const initialPosition: [number, number, number] = [position[0], seated ? seatedY : position[1], position[2]];
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const hold = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const phase = useRef(Math.abs(position[0] * 3.1 + position[2]));
  useFrame((state, delta) => {
    if (staticPose) return;
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime + phase.current;
    let walking = false;
    let heading = rotationY;
    const to = goal?.(g.position);
    if (to) {
      const dx = to.x - g.position.x;
      const dz = to.z - g.position.z;
      const dist = Math.hypot(dx, dz);
      if (to.scripted) {
        // a choreographed walk: stand exactly where the script says and look where it says, so the figure never spins
        walking = dist > 0.002;
        g.position.x = to.x;
        g.position.z = to.z;
        heading = to.face;
      } else if (dist > 0.02) {
        const step = Math.min(dist, dt * to.speed);
        g.position.x += (dx / dist) * step;
        g.position.z += (dz / dist) * step;
        walking = true;
        heading = Math.atan2(dx, dz);
      } else heading = to.face;
    }
    const turn = heading - g.rotation.y;
    g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * TURN_EASE);
    const carry = !!to?.carry;
    const reach = !walking && !!to?.reach;
    const work = !walking && !carry && !reach && !!busy?.();
    const p = pose?.() ?? "idle";
    const sitting = seated || (!walking && !!to?.sit);
    const st = state.clock.elapsedTime * STIR_RATE;
    let lx = Math.sin(t * 1.6) * 0.06;
    let rx = -lx;
    let lz = 0;
    let rz = 0;
    let hop = 0;
    if (legs.current) legs.current.rotation.x += ((sitting ? -Math.PI / 2 : 0) - legs.current.rotation.x) * Math.min(1, dt * ARM_EASE);
    if (kneeL.current) { kneeL.current.rotation.x += ((sitting ? Math.PI / 2 : 0) - kneeL.current.rotation.x) * Math.min(1, dt * ARM_EASE); kneeL.current.scale.y += ((sitting && !block ? 2 : 1) - kneeL.current.scale.y) * Math.min(1, dt * ARM_EASE); }
    if (kneeR.current) { kneeR.current.rotation.x += ((sitting ? Math.PI / 2 : 0) - kneeR.current.rotation.x) * Math.min(1, dt * ARM_EASE); kneeR.current.scale.y += ((sitting && !block ? 2 : 1) - kneeR.current.scale.y) * Math.min(1, dt * ARM_EASE); }
    if (walking) hop = Math.abs(Math.sin(t * 9)) * 0.04;
    if (carry) {
      lx = rx = -1.15;
    } else if (reach) {
      lx = rx = -1.45;
    } else if (walking) {
      lx = Math.sin(t * 9) * 0.6;
      rx = -lx;
    } else if (p === "taste") {
      rx = -2.2 + Math.sin(t * 8) * 0.08;
      rz = -0.3;
    } else if (p === "cheer") {
      rx = -2.85;
      hop = Math.abs(Math.sin(t * 5)) * 0.04;
    } else if (p === "point") {
      // one arm held out to the side, e.g. towards a projection screen; the body stays upright
      rz = 2;
    } else if (work) {
      // left hand hovers beside the bowl, above the worktop
      lx = -1.3;
      rx = -1.35 + Math.sin(st) * 0.1;
      rz = -0.35 + Math.cos(st) * 0.12;
    }
    const k = Math.min(1, dt * ARM_EASE);
    const l = armL.current;
    const r = armR.current;
    const b = body.current;
    const grab = (!walking || to?.scripted) && !carry ? to?.grab : null;
    if (b) b.rotation.x += ((grab ? 0.3 : work ? 0.12 : reach ? 0.22 : 0) - b.rotation.x) * k;
    b?.updateWorldMatrix(true, false);
    // an arm either points at a spot in the room and reaches exactly that far, or swings freely
    const move = (arm: THREE.Group | null, at: THREE.Vector3 | null | undefined, x: number, z: number) => {
      if (!arm || !b) return;
      if (at) {
        b.worldToLocal(aim.copy(at)).sub(arm.position);
        const len = aim.length();
        arm.quaternion.slerp(aimQ.setFromUnitVectors(DOWN, aim.divideScalar(len)), k);
        arm.scale.y += (Math.min(1.45, len / (theme.id === "voxel" ? 0.58 : 0.52)) - arm.scale.y) * k;
      } else {
        arm.rotation.x += (x - arm.rotation.x) * k;
        arm.rotation.y -= arm.rotation.y * k;
        arm.rotation.z += (z - arm.rotation.z) * k;
        arm.scale.y += (1 - arm.scale.y) * k;
      }
    };
    move(l, work ? leftHand?.() : null, lx, lz);
    move(r, grab ?? (work ? hand?.() : null), rx, rz);
    // Standing hip is at .5; the seated hip rests just above the chair top.
    g.position.y += ((sitting ? seatedY : position[1]) + hop - g.position.y) * k;
    if (hold.current) hold.current.visible = carry;
  });
  const held = carried ? (
    <group ref={hold} position={[0, CARRY_Y, CARRY_Z]} visible={false}>
      {carried}
    </group>
  ) : null;

  if (theme.id === "voxel")
    return (
      <group name={name} ref={root} position={initialPosition} rotation-y={rotationY}>
        {held}
        <group ref={body}>
        <group ref={legs} position={[0, 0.62, 0]} rotation-x={seated ? -Math.PI / 2 : 0}>
          {[-0.11, 0.11].map(x => <group key={x} position={[x, 0, 0]}>
            <Box size={[0.2, 0.31, 0.22]} slot="pants" position={[0, -0.155, 0]} />
            <group ref={x < 0 ? kneeL : kneeR} position={[0, -0.31, 0]} rotation-x={seated ? Math.PI / 2 : 0}>
              <Box size={[0.2, 0.31, 0.22]} slot="pants" position={[0, -0.155, 0]} />
            </group>
          </group>)}
        </group>
        <Box size={[0.44, 0.62, 0.24]} slot={shirt ?? "shirt"} position={[0, 0.93, 0]} />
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
      </group>
    );

  const top = shirt ?? "accent";
  return (
    <group name={name} ref={root} position={initialPosition} rotation-y={rotationY}>
      {held}
      <group ref={body} scale={size}>
        <group ref={legs} position={[0, .5, 0]} rotation-x={seated ? -Math.PI / 2 : 0}>
          {[-.12, .12].map(x => <group key={x} position={[x, 0, 0]}>
            <Cyl r={.09} h={.25} slot="pants" position={[0, -.125, 0]}/>
            <group ref={x < 0 ? kneeL : kneeR} position={[0, -.25, 0]} scale-y={seated ? 2 : 1} rotation-x={seated ? Math.PI / 2 : 0}>
              <Cyl r={.085} h={.25} slot="pants" position={[0, -.125, 0]}/>
              <Box size={[.18, .09, .26]} slot="black" position={[0, -.25, .045]} sharp noShadow/>
            </group>
          </group>)}
        </group>
        <group scale={[wide, 1, wide]}><Cyl r={0.3} r2={0.22} h={0.72} slot={top} {...paint(look?.shirt)} position={[0, 0.82, 0]} /></group>
        <Box size={[0.4 * wide, 0.56, 0.06]} slot={apron} {...paint(look?.apron)} position={[0, 0.76, 0.24 * wide]} noShadow />
        <group ref={armL} position={[-0.32 * wide, 1.08, 0]}>
          <Cyl r={0.065} h={0.5} slot={top} {...paint(look?.shirt)} position={[0, -0.24, 0]} noShadow />
          <Ball r={0.085} slot="skin" {...paint(look?.skin)} position={[0, -0.52, 0]} noShadow />
        </group>
        <group ref={armR} position={[0.32 * wide, 1.08, 0]}>
          <Cyl r={0.065} h={0.5} slot={top} {...paint(look?.shirt)} position={[0, -0.24, 0]} noShadow />
          <Ball r={0.085} slot="skin" {...paint(look?.skin)} position={[0, -0.52, 0]} noShadow />
        </group>
        <Ball r={0.3} slot="skin" {...paint(look?.skin)} position={[0, 1.44, 0]} />
        <Ball r={0.035} slot="black" position={[-0.1, 1.48, 0.275]} noShadow />
        <Ball r={0.035} slot="black" position={[0.1, 1.48, 0.275]} noShadow />
        <Ball r={0.31} slot={hair} {...paint(look?.hair)} position={[0, 1.5, -0.06]} noShadow />
        {/* longer hair falls behind the head, onto the neck and then the back */}
        {look && look.hairLength >= 1 && <Ball r={0.27} slot={hair} {...paint(look.hair)} position={[0, 1.33, -0.13]} noShadow />}
        {look && look.hairLength === 2 && <Cyl r={0.21} r2={0.17} h={0.5} slot={hair} {...paint(look.hair)} position={[0, 1.08, -0.2 * wide - 0.03]} scale={[1, 1, 0.55]} noShadow />}
        {look?.hat === "cap" && <Ball r={0.315} {...paint(look.apron)} position={[0, 1.56, -0.02]} scale={[1, 0.72, 1]} noShadow />}
        {look?.hat === "cap" && <Box size={[0.34, 0.035, 0.2]} {...paint(look.apron)} position={[0, 1.61, 0.36]} noShadow />}
        {look?.hat === "beret" && <Ball r={0.33} {...paint(look.shirt)} position={[0.04, 1.72, -0.03]} scale={[1, 0.42, 1]} noShadow />}
        {look?.hat === "beret" && <Ball r={0.035} {...paint(look.shirt)} position={[0.04, 1.87, -0.03]} noShadow />}
        {look?.hat === "bandana" && <Cyl r={0.318} h={0.09} {...paint(look.apron)} position={[0, 1.6, -0.03]} noShadow />}
        {hat && <Cyl r={0.24} h={0.16} slot="hat" position={[0, 1.74, 0]} noShadow />}
        {hat && <Ball r={0.29} slot="hat" position={[0, 1.92, 0]} />}
        {extras}
      </group>
    </group>
  );
}
