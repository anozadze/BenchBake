import { OrbitControls } from "@react-three/drei";
import { KITCHENS, SURPRISE } from "../sim/franchise";
import { useGame, RING_MS } from "../store";
import { Box, Cyl, Ball, themeMat, useTheme } from "./theme";
import { HouseDecor, KITCHEN_LOOK, MiniWindmill, Palm, tint } from "./Decor";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

const PLACES: readonly [number,number,number][]=[[-2.2,0,-1.1],[1.8,0,-2.1],[-2,0,2],[2.4,0,1.25]];
function House({index}:{index:number}) {
  const k=KITCHENS[index]; const pos=PLACES[index];
  if(!k||!pos)return null;
  const t=useTheme(); const visit=useGame(s=>s.visit); const look=KITCHEN_LOOK[k.id];
  return <group position={[...pos]}>
    <group onClick={e=>{e.stopPropagation();visit(k.id)}}>
      <Box size={[1.4,1.2,1.2]} material={look?tint(look.house):themeMat(t,"house")} position={[0,.6,0]}/>
      {k.id==='sunny'?<>
        {/* a sunshade for a roof: canopy, pole tip and a scalloped rim */}
        <Cyl r={.03} h={.3} slot="white" position={[0,1.3,0]} noShadow/>
        <Cyl r={0} r2={1.08} h={.55} material={tint("#fbe9c6")} position={[0,1.6,0]} seg={8}/>
        <Cyl r={0} r2={.5} h={.26} material={tint("#f2795f")} position={[0,1.76,0]} seg={8} noShadow/>
        <Ball r={.06} material={tint("#f2795f")} position={[0,1.92,0]} noShadow/>
        {[0,1,2,3,4,5,6,7].map(i=><Ball key={i} r={.09} material={tint(i%2?"#f2795f":"#39b8ab")} position={[Math.cos(i*Math.PI/4+Math.PI/8)*1.02,1.33,Math.sin(i*Math.PI/4+Math.PI/8)*1.02]} noShadow/>)}
      </>:k.id==='butter'?<>
        {/* a slice of butter for a roof, its paper half peeled back, a curl on top */}
        <Box size={[1.56,.46,1.3]} slot="butter" position={[0,1.43,0]}/>
        <Box size={[.5,.48,1.32]} slot="white" position={[-.54,1.43,0]} noShadow/>
        <Box size={[.34,.1,.5]} material={tint("#fbe27a")} position={[.3,1.7,.1]} rotation-y={.4} noShadow/>
      </>:<Cyl r={.95} r2={0} h={.8} material={look?tint(look.roof):themeMat(t,"roof")} position={[0,1.55,0]} seg={4} rotation-y={Math.PI/4}/>}
      <Box size={[.3,.58,.05]} slot="wood" position={[0,.29,.625]}/>
      {[-.42,.42].map(x=><Box key={x} size={[.27,.3,.05]} slot="water" position={[x,.72,.625]}/>)}
      {k.id!=='sunny'&&k.id!=='butter'&&<Box size={[.15,.6,.18]} slot="trunk" position={[.45,1.6,-.25]}/>}
      <Box size={[1.2,.15,.5]} material={look?tint(look.trim):themeMat(t,"accent")} position={[0,.92,.65]}/>
    </group>
    <HouseDecor id={k.id}/>
  </group>;
}
const PIN_AT:Record<string,readonly [number,number,number]>={surprise:[0,2.7,3]};
/** Tag offsets from each house: the two rear houses carry theirs above the roof, the two front ones on the ground at the map's front edge, so no tag covers a house. */
const PIN_OFFSET:readonly [number,number,number][]=[[0,2.7,0],[0,2.6,0],[1,.1,1.9],[.2,.1,2.5]];
KITCHENS.forEach((k,i)=>{const p=PLACES[i],o=PIN_OFFSET[i];if(p&&o)PIN_AT[k.id]=[p[0]+o[0],o[1],p[2]+o[2]]});
const pinPoint=new THREE.Vector3();
/** Keeps each name tag (ui/TownPins) over its house while the map pans and zooms. */
function PinTracker() {
  const gl=useThree(s=>s.gl);
  useFrame(({camera,size})=>{
    const root=gl.domElement.closest('.world'); if(!root)return;
    root.querySelectorAll<HTMLElement>('[data-pin]').forEach(el=>{
      const at=PIN_AT[el.dataset['pin']??'']; if(!at)return;
      pinPoint.set(at[0],at[1],at[2]).project(camera);
      el.style.transform=`translate3d(${((pinPoint.x+1)/2*size.width).toFixed(1)}px,${((1-pinPoint.y)/2*size.height).toFixed(1)}px,0)`;
    });
  });
  return null;
}
/** The season's ending: a balloon carries the brownies over the four kitchens, and each one lights up as it passes. */
const RISE_S = 2.5;
const LAP_S = 16;
const FLY_Y = 2.3;
const INSIDE = 0.62; // the route runs inside the ring of houses, so the balloon never crosses a roof or a lamp
const LIGHT_UP_WITHIN = 1.5;
const LAUNCH = new THREE.Vector3(0, 0.75, 0.6); // from the fountain square
const at = new THREE.Vector3();
function BalloonFlight() {
  const balloon = useRef<THREE.Group>(null);
  const lamps = useRef<(THREE.Group | null)[]>([]);
  const lit = useRef<number[]>(PLACES.map(() => 0));
  const start = useRef(-1);
  // a round trip over the houses, in the order they sit around the square
  const route = useMemo(() => new THREE.CatmullRomCurve3([0, 1, 3, 2].map((i) => new THREE.Vector3((PLACES[i]?.[0] ?? 0) * INSIDE, FLY_Y, (PLACES[i]?.[2] ?? 0) * INSIDE)), true), []);
  const first = useMemo(() => route.getPoint(0), [route]);
  useFrame(({ clock }, delta) => {
    const g = balloon.current; if (!g) return;
    if (start.current < 0) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    if (t < RISE_S) { const k = t / RISE_S; at.lerpVectors(LAUNCH, first, k * k * (3 - 2 * k)); }
    else route.getPoint(((t - RISE_S) / LAP_S) % 1, at);
    g.position.set(at.x, at.y + Math.sin(t * 1.3) * 0.08, at.z);
    g.rotation.z = Math.sin(t * 0.9) * 0.05;
    const dt = Math.min(delta, 0.05);
    PLACES.forEach((pl, i) => {
      if (Math.hypot(pl[0] - at.x, pl[2] - at.z) < LIGHT_UP_WITHIN) lit.current[i] = Math.max(lit.current[i] ?? 0, 0.01);
      const v = lit.current[i] ?? 0;
      if (v > 0 && v < 1) lit.current[i] = Math.min(1, v + dt * 2);
      const k = lit.current[i] ?? 0;
      lamps.current[i]?.scale.setScalar(k * (1 + (1 - k) * 0.6) * (1 + Math.sin(t * 4 + i) * 0.06));
    });
  });
  return <>
    <group ref={balloon} position={[LAUNCH.x, LAUNCH.y, LAUNCH.z]}>
      <Ball r={0.6} slot="roof" position={[0, 1.15, 0]} />
      <Cyl r={0.605} h={0.2} slot="white" position={[0, 1.15, 0]} noShadow />
      <Cyl r={0.36} r2={0.2} h={0.34} slot="roof" position={[0, 0.56, 0]} noShadow />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => <Cyl key={`${a}${b}`} r={0.012} h={0.34} slot="wood" position={[(a ?? 0) * 0.13, 0.26, (b ?? 0) * 0.13]} noShadow />)}
      <Box size={[0.34, 0.2, 0.34]} slot="wood" position={[0, 0.02, 0]} />
      <Box size={[0.22, 0.08, 0.22]} slot="chocolate" position={[0, 0.15, 0]} noShadow />
    </group>
    {PLACES.map((pl, i) => <group key={i} ref={(el) => { lamps.current[i] = el; }} position={[pl[0], 2.25, pl[2]]} scale={0}>
      <mesh><sphereGeometry args={[0.16, 14, 10]} /><meshBasicMaterial color="#ffd873" toneMapped={false} fog={false} /></mesh>
      <mesh rotation-x={Math.PI / 2}><torusGeometry args={[0.3, 0.025, 6, 24]} /><meshBasicMaterial color="#fff1b8" toneMapped={false} fog={false} /></mesh>
    </group>)}
  </>;
}
export function Town({celebrate=false}:{celebrate?:boolean}) {
  // zoom limits are absolute camera zoom values, so they scale with the fitted zoom of this screen size
  const base=useThree(s=>Math.min(s.size.width/11,s.size.height/9));
  return <>
    <OrbitControls makeDefault enableRotate={false} enablePan enableZoom zoomToCursor minZoom={base*.75} maxZoom={base*1.8} zoomSpeed={.35} panSpeed={.5}/>
    <Box size={[8,.3,7]} slot="grass" position={[0,-.15,0]}/>
    <Box size={[1,.025,6.5]} slot="road" position={[0,.025,0]} noShadow sharp/>
    <Box size={[7,.025,.8]} slot="road" position={[0,.045,0]} noShadow sharp/>
    <Box size={[1.25,.025,7]} slot="water" position={[3.6,.02,0]} noShadow sharp/>
    <Box size={[1.6,.09,.85]} slot="wood" position={[3.6,.1,0]} noShadow/>
    {KITCHENS.map((k,i)=><House key={k.id} index={i}/>)}
    {/* Sunny Side's two neighbouring trees are palms, standing where the leaf trees stood */}
    <Palm position={[.6,0,2.9]} h={1.1}/><Palm position={[2.2,0,3]} h={1.2}/>
    {/* a mini windmill stands beside the Old Mill instead of a tree, clear of the big sails (which end at x = -2.93) */}
    <MiniWindmill position={[-3.45,0,3]}/>
    {[[-3.4,-2.5],[-.8,-2.8],[3,-3]].map(([x,z],i)=><group key={i} position={[x??0,0,z??0]}><Cyl r={.09} h={.5} slot="trunk" position={[0,.25,0]}/><Ball r={.37} slot="leaf" position={[0,.85,0]}/></group>)}
    <group position={[0,0,.6]}><Cyl r={.48} h={.2} slot="steel" position={[0,.1,0]}/><Cyl r={.32} h={.15} slot="water" position={[0,.2,0]}/><Cyl r={.07} h={.65} slot="steel" position={[0,.45,0]}/></group>
    {celebrate&&<BalloonFlight/>}
    <PinTracker/>
  </>;
}
