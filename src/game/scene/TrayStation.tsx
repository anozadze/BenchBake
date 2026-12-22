import type { ThreeEvent } from "@react-three/fiber";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { create } from "zustand";
import { type Mix, type Piece, type Tray, shares } from "../sim/bake";
import { Box, Cyl, useMat, useTheme } from "./theme";

export const TRAY_POS: [number, number, number] = [0.6, 0.98, 0.5];
const SIZE = 1.0;
const GRID = 8;
const CELL = SIZE / GRID;
const BRUSH = 0.32;
/** How much of the way to level one pass of the scraper takes the batter under it. */
const LEVELLING = 0.85;
/** How far the scraper can travel before the batter sets, in tray widths. */
export const SPREAD_PATH = 7;

/** Live spreading state, shown by the HUD. Not saved. */
export const useSpread = create<{ evenness: number; left: number; version: number; reset: () => void }>((set, get) => ({
  evenness: 35,
  left: 1,
  version: 0,
  reset: () => set({ version: get().version + 1, evenness: 35, left: 1 }),
}));

export function batterColor(mix: Mix): THREE.Color {
  const s = shares(mix);
  const dark = new THREE.Color("#3d2014");
  const pale = new THREE.Color("#e9d9b8");
  const yolk = new THREE.Color("#e3b04b");
  return pale.lerp(dark, Math.min(1, s.chocolate / 55)).lerp(yolk, Math.min(0.3, (s.eggs + s.butter) / 200));
}

const FAULT_COLOR: Record<Piece["fault"], string> = {
  none: "#5a2f1a",
  raw: "#c79a68",
  burnt: "#17100c",
  crust: "#2b1a11",
  dry: "#8c6a48",
  soggy: "#6e4a38",
  patchy: "#9a6c42",
};
export function pieceColor(p: Piece): THREE.Color {
  const c = new THREE.Color(FAULT_COLOR[p.fault]);
  if (p.fault === "none") c.lerp(new THREE.Color("#8a6a4a"), Math.max(0, (85 - p.score) / 60));
  return c;
}

function initialHeights(seed: number): Float32Array {
  const h = new Float32Array(GRID * GRID);
  let a = seed * 9301 + 7;
  const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cx = 0.35 + r() * 0.3;
  const cz = 0.35 + r() * 0.3;
  for (let i = 0; i < GRID; i++)
    for (let j = 0; j < GRID; j++) {
      const x = (i + 0.5) / GRID - cx;
      const z = (j + 0.5) / GRID - cz;
      h[i * GRID + j] = 0.15 + 1.5 * Math.exp(-(x * x + z * z) / 0.06) + r() * 0.2;
    }
  return h;
}
function stats(h: Float32Array) {
  let m = 0;
  for (const v of h) m += v;
  m /= h.length;
  let s = 0;
  for (const v of h) s += (v - m) ** 2;
  return { mean: m, std: Math.sqrt(s / h.length) };
}

function Spreader({ color, active, onDone }: { color: THREE.Color; active: boolean; onDone: (evenness: number) => void }) {
  const theme = useTheme();
  const version = useSpread((s) => s.version);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const scraper = useRef<THREE.Group>(null);
  const st = useRef({ h: initialHeights(1), std0: 1, mean: 1, used: 0, last: null as THREE.Vector3 | null, down: false, dirty: true, done: false, sent: 0 });
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.35, flatShading: theme.flat }), [theme.flat]);
  mat.color.copy(color);
  const wood = useMat("wood");

  useEffect(() => {
    const h = initialHeights(version + 1);
    const s = stats(h);
    st.current = { h, std0: s.std, mean: s.mean, used: 0, last: null, down: false, dirty: true, done: false, sent: 0 };
  }, [version]);

  const evenness = () => {
    const s = st.current;
    return Math.max(0, Math.min(100, 100 - 65 * (stats(s.h).std / s.std0)));
  };
  const finish = () => {
    const s = st.current;
    if (s.done) return;
    s.done = true;
    onDone(evenness());
  };
  const stroke = (e: ThreeEvent<PointerEvent>) => {
    const s = st.current;
    // any press that moves over the tray spreads, wherever the finger first touched down
    s.down = e.buttons > 0;
    if (!s.down) s.last = null;
    if (!active || s.done || !s.down) return;
    e.stopPropagation();
    const p = e.point.clone();
    if (s.last) s.used += p.distanceTo(s.last) / SIZE;
    s.last = p;
    const lx = p.x - TRAY_POS[0];
    const lz = p.z - TRAY_POS[2];
    for (let i = 0; i < GRID; i++)
      for (let j = 0; j < GRID; j++) {
        const dx = (i + 0.5) * CELL - SIZE / 2 - lx;
        const dz = (j + 0.5) * CELL - SIZE / 2 - lz;
        const dist = Math.hypot(dx, dz);
        if (dist < BRUSH) {
          const k = i * GRID + j;
          s.h[k] = (s.h[k] ?? 0) + (s.mean - (s.h[k] ?? 0)) * LEVELLING * (1 - dist / BRUSH / 2);
        }
      }
    s.dirty = true;
    if (scraper.current) scraper.current.position.set(lx, 0.16, lz);
    if (s.used >= SPREAD_PATH) finish();
  };

  useFrame((state) => {
    const s = st.current;
    const m = mesh.current;
    if (!m) return;
    if (s.dirty) {
      const o = new THREE.Object3D();
      for (let i = 0; i < GRID; i++)
        for (let j = 0; j < GRID; j++) {
          const v = 0.02 + (s.h[i * GRID + j] ?? 0) * 0.07;
          o.position.set((i + 0.5) * CELL - SIZE / 2, v / 2, (j + 0.5) * CELL - SIZE / 2);
          o.scale.set(1, v, 1);
          o.updateMatrix();
          m.setMatrixAt(i * GRID + j, o.matrix);
        }
      m.instanceMatrix.needsUpdate = true;
      s.dirty = false;
    }
    if (active && state.clock.elapsedTime - s.sent > 0.08) {
      s.sent = state.clock.elapsedTime;
      const live = useSpread.getState();
      const ev = Math.round(evenness());
      const left = Math.max(0, 1 - s.used / SPREAD_PATH);
      if (live.evenness !== ev || Math.abs(live.left - left) > 0.01) useSpread.setState({ evenness: ev, left });
    }
    if (scraper.current) scraper.current.visible = active && s.down;
  });

  return (
    <group>
      <instancedMesh ref={mesh} args={[undefined, undefined, GRID * GRID]} material={mat} castShadow receiveShadow frustumCulled={false}>
        <boxGeometry args={[CELL * 1.02, 1, CELL * 1.02]} />
      </instancedMesh>
      <group ref={scraper} visible={false}>
        <mesh material={wood} castShadow>
          <boxGeometry args={[0.5, 0.2, 0.04]} />
        </mesh>
      </group>
      <mesh
        position={[0, 0.1, 0]}
        rotation-x={-Math.PI / 2}
        visible={false}
        onPointerDown={(e) => {
          if (!active) return;
          e.stopPropagation();
          (e.target as Element).setPointerCapture?.(e.pointerId);
          st.current.down = true;
          st.current.last = null;
          stroke(e);
        }}
        onPointerMove={stroke}
        onPointerUp={() => {
          st.current.down = false;
          st.current.last = null;
        }}
      >
        <planeGeometry args={[SIZE * 1.7, SIZE * 1.7]} />
      </mesh>
    </group>
  );
}

function Pieces({ tray, selected, onSelect }: { tray: Tray; selected: number | null; onSelect?: (i: number | null) => void }) {
  const theme = useTheme();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = tray.size;
  const cell = SIZE / n;
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.55, flatShading: theme.flat }), [theme.flat]);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const o = new THREE.Object3D();
    tray.pieces.forEach((p, i) => {
      const lift = selected === i ? 0.1 : 0;
      const hgt = p.fault === "raw" ? 0.07 : p.fault === "burnt" ? 0.09 : 0.11;
      o.position.set((p.col + 0.5) * cell - SIZE / 2, hgt / 2 + lift, (p.row + 0.5) * cell - SIZE / 2);
      o.scale.set(1, hgt, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, pieceColor(p));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [tray, selected, cell]);
  return (
    <instancedMesh
      key={`${n}-${theme.id}`}
      ref={mesh}
      args={[undefined, undefined, n * n]}
      material={mat}
      castShadow
      receiveShadow
      frustumCulled={false}
      onClick={(e) => {
        if (!onSelect || e.instanceId === undefined) return;
        e.stopPropagation();
        onSelect(selected === e.instanceId ? null : e.instanceId);
      }}
    >
      <boxGeometry args={[cell * 0.9, 1, cell * 0.9]} />
    </instancedMesh>
  );
}

interface Props {
  mode: "empty" | "spread" | "batter" | "result" | "hidden";
  small: boolean;
  mix: Mix;
  tray: Tray | null;
  selected?: number | null;
  onSelect?: (i: number | null) => void;
  onSpreadDone?: (evenness: number) => void;
  position?: [number, number, number];
}

/** The tray on the counter: empty, being spread, spread, or baked and cut into pieces. */
export function TrayStation({ mode, small, mix, tray, selected = null, onSelect, onSpreadDone, position = TRAY_POS }: Props) {
  const color = useMemo(() => batterColor(mix), [mix]);
  const theme = useTheme();
  const batter = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.35, flatShading: theme.flat }), [theme.flat]);
  if (mode === "hidden") return null;
  const baked = mode === "result" && tray;
  batter.color.copy(baked && small ? pieceColor(tray.pieces[0] as Piece) : color);
  if (small)
    return (
      <group position={position}>
        <Cyl r={0.17} r2={0.2} h={0.16} slot="white" position={[0, 0.08, 0]} />
        {mode !== "empty" && <Cyl r={0.165} h={0.03} material={batter} position={[0, baked ? 0.185 : 0.16, 0]} noShadow />}
        {baked && <Cyl r={0.15} r2={0.11} h={0.05} material={batter} position={[0, 0.2, 0]} />}
      </group>
    );
  return (
    <group position={position}>
      <Box size={[SIZE + 0.1, 0.04, SIZE + 0.1]} slot="tray" position={[0, 0.02, 0]} sharp />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[SIZE + 0.1, 0.09, 0.03]} slot="tray" position={[0, 0.065, s * (SIZE / 2 + 0.035)]} sharp />
          <Box size={[0.03, 0.09, SIZE + 0.1]} slot="tray" position={[s * (SIZE / 2 + 0.035), 0.065, 0]} sharp />
        </group>
      ))}
      <group position={[0, 0.04, 0]}>
        {(mode === "spread" || mode === "batter") && <Spreader color={color} active={mode === "spread"} onDone={(v) => onSpreadDone?.(v)} />}
        {baked && <Pieces tray={tray} selected={selected} {...(onSelect ? { onSelect } : {})} />}
      </group>
    </group>
  );
}
