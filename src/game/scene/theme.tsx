/**
 * Three switchable looks behind one interface. Scene code asks for a material by slot name
 * and builds shapes with <Box>, <Cyl> and <Ball>, which each look draws its own way.
 */
import { RoundedBox } from "@react-three/drei";
import type { ThreeElements } from "@react-three/fiber";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import * as THREE from "three";
import woodColor from "@/assets/materials/wood-color.asset.json";
import woodNormal from "@/assets/materials/wood-normal.asset.json";
import woodRough from "@/assets/materials/wood-rough.asset.json";

export type ThemeId = "voxel" | "clay" | "real";
export type Slot =
  | "wall" | "floor" | "counter" | "top" | "steel" | "ovenBody" | "ovenDark" | "glass" | "tray" | "bowl"
  | "chocolate" | "flour" | "eggs" | "butter" | "skin" | "apron" | "hat" | "hair" | "pants" | "wood" | "accent"
  | "marble" | "shirt" | "grass" | "road" | "roof" | "house" | "white" | "black" | "leaf" | "trunk" | "water" | "sign";
type Tex = "marble" | "flute" | "pixel" | "wood" | "tile" | "brushed" | "speckle" | "plaster";
interface MatDef {
  color: string;
  rough?: number;
  metal?: number;
  tex?: Tex;
  repeat?: number;
}

export interface ThemeDef {
  id: ThemeId;
  name: string;
  tagline: string;
  note: string;
  bg: string;
  sky: string;
  round: number; // corner radius as a share of the smallest side
  seg: number; // cylinder segments
  flat: boolean;
  dpr: number;
  pixelated: boolean;
  key: { color: string; intensity: number };
  env: { top: string; side: string; intensity: number };
  post: { bloom: number; vignette: number };
  mats: Record<Slot, MatDef>;
}

const shared = { white: { color: "#f6f1e7" }, black: { color: "#1d1714" } };

export const THEMES: Record<ThemeId, ThemeDef> = {
  voxel: {
    id: "voxel",
    name: "Block Bakery",
    tagline: "Chunky blocks and pixels",
    note: "Lightest on phones",
    bg: "#8fc4e8",
    sky: "#8fc4e8",
    round: 0,
    seg: 4,
    flat: true,
    dpr: 0.55,
    pixelated: true,
    key: { color: "#fff6d8", intensity: 2.6 },
    env: { top: "#ffffff", side: "#9fd0ff", intensity: 0.55 },
    post: { bloom: 0, vignette: 0.25 },
    mats: {
      ...shared,
      wall: { color: "#c9a26b", tex: "pixel", repeat: 6 },
      floor: { color: "#8d6a45", tex: "pixel", repeat: 8 },
      counter: { color: "#7a5230", tex: "pixel", repeat: 2 },
      top: { color: "#b9b9b9", tex: "pixel", repeat: 2 },
      steel: { color: "#9aa3ab", tex: "pixel" },
      ovenBody: { color: "#6f757b", tex: "pixel", repeat: 2 },
      ovenDark: { color: "#2b2b30", tex: "pixel" },
      glass: { color: "#3b4a57" },
      tray: { color: "#565c63", tex: "pixel" },
      bowl: { color: "#d9d2c3", tex: "pixel" },
      chocolate: { color: "#5a3420", tex: "pixel" },
      flour: { color: "#efe6d2", tex: "pixel" },
      eggs: { color: "#f2c94c", tex: "pixel" },
      butter: { color: "#f5e08a", tex: "pixel" },
      skin: { color: "#d9a577" },
      apron: { color: "#e8e2d4", tex: "pixel" },
      hat: { color: "#ffffff" },
      hair: { color: "#4a2f1d" },
      pants: { color: "#3c4a8a", tex: "pixel" },
      wood: { color: "#9c6b3c", tex: "pixel" },
      marble: { color: "#e6e2d8", tex: "pixel", repeat: 3 },
      shirt: { color: "#d9542b", tex: "pixel" },
      accent: { color: "#d9542b", tex: "pixel" },
      grass: { color: "#6aa84f", tex: "pixel", repeat: 10 },
      road: { color: "#9b9488", tex: "pixel", repeat: 2 },
      roof: { color: "#b5432e", tex: "pixel" },
      house: { color: "#e6d5b0", tex: "pixel", repeat: 2 },
      leaf: { color: "#3f8f3a", tex: "pixel" },
      trunk: { color: "#6b4a2b", tex: "pixel" },
      water: { color: "#3f7fd6", tex: "pixel", repeat: 4 },
      sign: { color: "#f3c14a" },
    },
  },
  clay: {
    id: "clay",
    name: "Clay Kitchen",
    tagline: "Soft, rounded toy shapes",
    note: "Middle ground",
    bg: "#f3e2c8",
    sky: "#f6dcc0",
    round: 0.22,
    seg: 28,
    flat: false,
    dpr: 1.5,
    pixelated: false,
    key: { color: "#ffe9c9", intensity: 2.4 },
    env: { top: "#fff3e0", side: "#f7c9a0", intensity: 0.7 },
    post: { bloom: 0, vignette: 0.35 },
    mats: {
      ...shared,
      wall: { color: "#ecdcc6", rough: 0.95, tex: "speckle", repeat: 3 },
      floor: { color: "#b9805c", rough: 0.9, tex: "speckle", repeat: 4 },
      counter: { color: "#9a6a4c", rough: 0.8, tex: "flute", repeat: 3 },
      top: { color: "#fff4e2", rough: 0.6, tex: "speckle" },
      steel: { color: "#c9d3d6", rough: 0.5 },
      ovenBody: { color: "#e2674a", rough: 0.6, tex: "speckle" },
      ovenDark: { color: "#3b2a26", rough: 0.7 },
      glass: { color: "#5b4038", rough: 0.2 },
      tray: { color: "#8f9aa0", rough: 0.5 },
      bowl: { color: "#a9d6c9", rough: 0.35 },
      chocolate: { color: "#5b2f1e", rough: 0.7 },
      flour: { color: "#fbf3e2", rough: 0.9 },
      eggs: { color: "#ffc64a", rough: 0.7 },
      butter: { color: "#ffe58a", rough: 0.6 },
      skin: { color: "#f1b98d", rough: 0.8 },
      apron: { color: "#8fae98", rough: 0.9, tex: "speckle" },
      hat: { color: "#ffffff", rough: 0.9 },
      hair: { color: "#5a3524", rough: 0.9 },
      pants: { color: "#4f6a8f", rough: 0.9 },
      wood: { color: "#a87552", rough: 0.85, tex: "speckle" },
      marble: { color: "#fbf6ec", rough: 0.32, tex: "marble" },
      shirt: { color: "#b59f8b", rough: 0.9 },
      accent: { color: "#2f9c8a", rough: 0.7 },
      grass: { color: "#a9cf7a", rough: 1, tex: "speckle", repeat: 5 },
      road: { color: "#e9d2ac", rough: 1, tex: "speckle", repeat: 2 },
      roof: { color: "#e2674a", rough: 0.8, tex: "speckle" },
      house: { color: "#fff1dc", rough: 0.9, tex: "speckle" },
      leaf: { color: "#6fb36a", rough: 0.95, tex: "speckle" },
      trunk: { color: "#8a5a3b", rough: 0.9 },
      water: { color: "#7cc6e0", rough: 0.3 },
      sign: { color: "#ffcf5c", rough: 0.6 },
    },
  },
  real: {
    id: "real",
    name: "Real Bakehouse",
    tagline: "Steel, wood and studio light",
    note: "Heaviest on phones",
    bg: "#1f1a17",
    sky: "#c9d6e2",
    round: 0.04,
    seg: 48,
    flat: false,
    dpr: 1.5,
    pixelated: false,
    key: { color: "#fff1dd", intensity: 3 },
    env: { top: "#ffffff", side: "#ffd9b0", intensity: 0.9 },
    post: { bloom: 0.35, vignette: 0.5 },
    mats: {
      ...shared,
      wall: { color: "#e9e4da", rough: 0.35, tex: "tile", repeat: 5 },
      floor: { color: "#6b6660", rough: 0.6, tex: "tile", repeat: 5 },
      counter: { color: "#8b9197", rough: 0.35, metal: 0.9, tex: "brushed" },
      top: { color: "#a5693c", rough: 0.55, tex: "wood", repeat: 1 },
      steel: { color: "#c3c7cb", rough: 0.28, metal: 1, tex: "brushed" },
      ovenBody: { color: "#b4b9be", rough: 0.32, metal: 1, tex: "brushed" },
      ovenDark: { color: "#16171a", rough: 0.45, metal: 0.6 },
      glass: { color: "#0e1114", rough: 0.05, metal: 0.4 },
      tray: { color: "#7d8287", rough: 0.4, metal: 1, tex: "brushed" },
      bowl: { color: "#d6d9dc", rough: 0.2, metal: 1 },
      chocolate: { color: "#3b1f13", rough: 0.45 },
      flour: { color: "#f3ecdd", rough: 1 },
      eggs: { color: "#e9a93a", rough: 0.4 },
      butter: { color: "#f1d77a", rough: 0.5 },
      skin: { color: "#c9b7a6", rough: 0.7 },
      apron: { color: "#f2efe8", rough: 0.95, tex: "plaster" },
      hat: { color: "#fafafa", rough: 0.95 },
      hair: { color: "#b9a999", rough: 0.8 },
      pants: { color: "#2e3238", rough: 0.9 },
      wood: { color: "#8a5a34", rough: 0.6, tex: "wood" },
      marble: { color: "#f1ede5", rough: 0.18, tex: "marble" },
      shirt: { color: "#c9b7a6", rough: 0.7 },
      accent: { color: "#b3261e", rough: 0.4 },
      grass: { color: "#5f7f45", rough: 1, tex: "plaster", repeat: 8 },
      road: { color: "#4b4d50", rough: 0.9, tex: "plaster", repeat: 3 },
      roof: { color: "#6d3b2c", rough: 0.8, tex: "tile", repeat: 3 },
      house: { color: "#d9cfc0", rough: 0.9, tex: "plaster", repeat: 2 },
      leaf: { color: "#3f6a38", rough: 0.9, tex: "plaster" },
      trunk: { color: "#5a4030", rough: 0.9, tex: "wood" },
      water: { color: "#2f5f7a", rough: 0.08, metal: 0.3 },
      sign: { color: "#d9a441", rough: 0.4, metal: 0.6 },
    },
  },
};

/* ---------- generated textures ---------- */
const texCache = new Map<string, { map: THREE.Texture; normal?: THREE.Texture; rough?: THREE.Texture }>();

function canvas(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  const c = el.getContext("2d");
  if (c) draw(c, size);
  return el;
}
function rnd(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
function toTexture(el: HTMLCanvasElement, srgb: boolean, nearest: boolean, repeat: number) {
  const t = new THREE.CanvasTexture(el);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (nearest) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  } else t.anisotropy = 4;
  return t;
}
/** Height field to tangent-space normal map. */
function normalFrom(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const s = height.width;
  const src = height.getContext("2d")?.getImageData(0, 0, s, s).data;
  return canvas(s, (c) => {
    if (!src) return;
    const img = c.createImageData(s, s);
    const h = (x: number, y: number) => (src[(((y + s) % s) * s + ((x + s) % s)) * 4] ?? 0) / 255;
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const dx = (h(x - 1, y) - h(x + 1, y)) * strength;
        const dy = (h(x, y - 1) - h(x, y + 1)) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * s + x) * 4;
        img.data[i] = (dx / len) * 127 + 128;
        img.data[i + 1] = (dy / len) * 127 + 128;
        img.data[i + 2] = (1 / len) * 127 + 128;
        img.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
  });
}

function buildTex(kind: Tex, repeat: number) {
  const key = `${kind}:${repeat}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const r = rnd(kind.length * 977 + repeat);
  let out: { map: THREE.Texture; normal?: THREE.Texture; rough?: THREE.Texture };
  if (kind === "pixel") {
    const el = canvas(16, (c, s) => {
      for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
          const v = 205 + Math.floor(r() * 5) * 12;
          c.fillStyle = `rgb(${v},${v},${v})`;
          c.fillRect(x, y, 1, 1);
        }
    });
    out = { map: toTexture(el, true, true, repeat) };
  } else if (kind === "speckle") {
    const el = canvas(128, (c, s) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++) {
        const v = 215 + r() * 40;
        c.fillStyle = `rgba(${v},${v - 6},${v - 14},0.5)`;
        c.beginPath();
        c.arc(r() * s, r() * s, 0.6 + r() * 2.2, 0, 7);
        c.fill();
      }
    });
    out = { map: toTexture(el, true, false, repeat) };
  } else if (kind === "marble") {
    const el = canvas(512, (c, s) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 36; i++) {
        const x = r() * s, y = r() * s, rad = 40 + r() * 110;
        const g = c.createRadialGradient(x, y, 0, x, y, rad);
        g.addColorStop(0, "rgba(150,140,125,0.10)");
        g.addColorStop(1, "rgba(150,140,125,0)");
        c.fillStyle = g;
        c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      const vein = (x: number, y: number, a: number, w: number, steps: number, alpha: number) => {
        c.strokeStyle = `rgba(176,132,62,${alpha})`;
        c.lineWidth = w;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x, y);
        for (let k = 0; k < steps; k++) {
          a += (r() - 0.5) * 0.9;
          x += Math.cos(a) * 34;
          y += Math.sin(a) * 34;
          c.lineTo(x, y);
          if (w > 1.4 && r() < 0.22) {
            c.stroke();
            vein(x, y, a + (r() < 0.5 ? 0.8 : -0.8), w * 0.5, 6, alpha * 0.8);
            c.strokeStyle = `rgba(176,132,62,${alpha})`;
            c.lineWidth = w;
            c.beginPath();
            c.moveTo(x, y);
          }
        }
        c.stroke();
      };
      for (let i = 0; i < 7; i++) vein(r() * s, r() * s, r() * 6.28, 1.5 + r() * 3, 16, 0.35 + r() * 0.35);
    });
    out = { map: toTexture(el, true, false, repeat) };
  } else if (kind === "flute") {
    const h = canvas(128, (c, s) => {
      for (let x = 0; x < s; x++) {
        const v = Math.round(60 + 190 * Math.abs(Math.sin((x / s) * Math.PI * 6)));
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x, 0, 1, s);
      }
    });
    const col = canvas(128, (c, s) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, s, s);
      c.fillStyle = "rgba(90,60,40,0.4)";
      for (let k = 0; k < 6; k++) c.fillRect((k * s) / 6 - 1, 0, 3, s);
    });
    out = { map: toTexture(col, true, false, repeat), normal: toTexture(normalFrom(h, 2.2), false, false, repeat) };
  } else if (kind === "wood") {
    const h = canvas(256, (c, s) => {
      c.fillStyle = "#8a8a8a";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 140; i++) {
        const y = r() * s;
        const v = 90 + r() * 120;
        c.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.4})`;
        c.lineWidth = 0.5 + r() * 2.5;
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(s * 0.3, y + r() * 10 - 5, s * 0.6, y + r() * 10 - 5, s, y);
        c.stroke();
      }
      for (let x = 0; x < s; x += 64) {
        c.fillStyle = "rgba(40,40,40,0.9)";
        c.fillRect(x, 0, 2, s);
      }
    });
    const col = canvas(256, (c, s) => {
      c.drawImage(h, 0, 0);
      c.globalCompositeOperation = "screen";
      c.fillStyle = "#777";
      c.fillRect(0, 0, s, s);
    });
    out = { map: toTexture(col, true, false, repeat), normal: toTexture(normalFrom(h, 2.5), false, false, repeat) };
  } else if (kind === "tile") {
    const h = canvas(256, (c, s) => {
      c.fillStyle = "#d8d8d8";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 400; i++) {
        const v = 200 + r() * 40;
        c.fillStyle = `rgba(${v},${v},${v},0.5)`;
        c.fillRect(r() * s, r() * s, 6 + r() * 20, 2 + r() * 6);
      }
      c.fillStyle = "#3c3c3c";
      for (let i = 0; i <= 4; i++) {
        c.fillRect(i * 64 - 2, 0, 4, s);
        c.fillRect(0, i * 64 - 2, s, 4);
      }
    });
    out = { map: toTexture(h, true, false, repeat), normal: toTexture(normalFrom(h, 3), false, false, repeat) };
  } else if (kind === "brushed") {
    const h = canvas(256, (c, s) => {
      c.fillStyle = "#808080";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const v = 70 + r() * 130;
        c.fillStyle = `rgba(${v},${v},${v},0.35)`;
        c.fillRect(r() * s, r() * s, 30 + r() * 120, 1);
      }
    });
    const col = canvas(64, (c, s) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, s, s);
    });
    out = { map: toTexture(col, true, false, 1), normal: toTexture(normalFrom(h, 0.8), false, false, repeat), rough: toTexture(h, false, false, repeat) };
  } else {
    const h = canvas(256, (c, s) => {
      c.fillStyle = "#b0b0b0";
      c.fillRect(0, 0, s, s);
      for (let i = 0; i < 5000; i++) {
        const v = 120 + r() * 110;
        c.fillStyle = `rgba(${v},${v},${v},0.5)`;
        c.beginPath();
        c.arc(r() * s, r() * s, 0.5 + r() * 2, 0, 7);
        c.fill();
      }
    });
    const col = canvas(256, (c, s) => {
      c.drawImage(h, 0, 0);
      c.globalCompositeOperation = "screen";
      c.fillStyle = "#9a9a9a";
      c.fillRect(0, 0, s, s);
    });
    out = { map: toTexture(col, true, false, repeat), normal: toTexture(normalFrom(h, 1.6), false, false, repeat) };
  }
  texCache.set(key, out);
  return out;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function themeMat(theme: ThemeDef, slot: Slot): THREE.MeshStandardMaterial {
  const key = `${theme.id}:${slot}`;
  const hit = matCache.get(key);
  if (hit) return hit;
  const def = theme.mats[slot];
  const m = new THREE.MeshStandardMaterial({
    color: def.color,
    roughness: def.rough ?? (theme.id === "voxel" ? 1 : 0.8),
    metalness: def.metal ?? 0,
    flatShading: theme.flat,
  });
  if (def.tex) {
    const t = buildTex(def.tex, def.repeat ?? 1);
    m.map = t.map;
    if (t.normal) {
      m.normalMap = t.normal;
      m.normalScale = new THREE.Vector2(0.6, 0.6);
    }
    if (t.rough) m.roughnessMap = t.rough;
  }
  if(theme.id === "real" && (slot === "top" || slot === "wood")) {
    const loader = new THREE.TextureLoader();
    const load=(url:string,color:boolean)=>{const t=loader.load(url);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(slot==="top"?2:1,1);if(color)t.colorSpace=THREE.SRGBColorSpace;return t;};
    m.color.set("#ffffff");
    m.map=load(woodColor.url,true); m.normalMap=load(woodNormal.url,false); m.roughnessMap=load(woodRough.url,false);
    m.normalScale=new THREE.Vector2(.4,.4);
  }
  matCache.set(key, m);
  return m;
}

const Ctx = createContext<ThemeDef>(THEMES.clay);
export const useTheme = () => useContext(Ctx);
export function ThemeProvider({ id, children }: { id: ThemeId; children: ReactNode }) {
  return <Ctx.Provider value={THEMES[id]}>{children}</Ctx.Provider>;
}
export function useMat(slot: Slot) {
  const theme = useTheme();
  return useMemo(() => themeMat(theme, slot), [theme, slot]);
}

/* ---------- shapes ---------- */
type MeshProps = Omit<ThreeElements["mesh"], "args" | "ref">;
interface ShapeProps extends MeshProps {
  slot?: Slot;
  material?: THREE.Material;
  noShadow?: boolean;
}

export function Box({ size, slot = "white", material, noShadow, sharp, ...props }: ShapeProps & { size: [number, number, number]; sharp?: boolean }) {
  const theme = useTheme();
  const mat = material ?? themeMat(theme, slot);
  const radius = Math.min(Math.min(...size) * theme.round, 0.12);
  if (theme.round > 0 && !sharp && radius > 0.004)
    return (
      <RoundedBox args={size} radius={radius} smoothness={theme.id === "real" ? 2 : 3} material={mat} castShadow={!noShadow} receiveShadow {...props} />
    );
  return (
    <mesh material={mat} castShadow={!noShadow} receiveShadow {...props}>
      <boxGeometry args={size} />
    </mesh>
  );
}

export function Cyl({ r, r2, h, slot = "white", material, noShadow, seg, ...props }: ShapeProps & { r: number; r2?: number; h: number; seg?: number }) {
  const theme = useTheme();
  const mat = material ?? themeMat(theme, slot);
  const n = seg ?? theme.seg;
  return (
    <mesh material={mat} castShadow={!noShadow} receiveShadow {...props}>
      <cylinderGeometry args={[r2 ?? r, r, h, n, 1, false, n === 4 ? Math.PI / 4 : 0]} />
    </mesh>
  );
}

export function Ball({ r, slot = "white", material, noShadow, ...props }: ShapeProps & { r: number }) {
  const theme = useTheme();
  const mat = material ?? themeMat(theme, slot);
  return (
    <mesh material={mat} castShadow={!noShadow} receiveShadow {...props}>
      {theme.seg === 4 ? <boxGeometry args={[r * 1.7, r * 1.7, r * 1.7]} /> : <sphereGeometry args={[r, 24, 18]} />}
    </mesh>
  );
}
