import { OrbitControls } from "@react-three/drei";
import { KITCHENS, SURPRISE } from "../sim/franchise";
import { useGame, RING_MS } from "../store";
import { Box, Cyl, Ball, themeMat, useTheme } from "./theme";
import { HouseDecor, KITCHEN_LOOK, MiniWindmill, Palm, tint } from "./Decor";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";

const PLACES: readonly [number,number,number][]=[[-2.2,0,-1.1],[1.8,0,-2.1],[-2,0,2],[2.4,0,1.25]];
function House({index}:{index:number}) {
  const k=KITCHENS[index]; const pos=PLACES[index];
  if(!k||!pos)return null;
  const t=useTheme(); const visit=useGame(s=>s.visit); const look=KITCHEN_LOOK[k.id];
  return <group position={[...pos]}>
    <group onClick={e=>{e.stopPropagation();visit(k.id)}}>
      <Box size={[1.4,1.2,1.2]} material={look?tint(look.house):themeMat(t,"house")} position={[0,.6,0]}/>
      <Cyl r={.95} r2={0} h={.8} material={look?tint(look.roof):themeMat(t,"roof")} position={[0,1.55,0]} seg={4} rotation-y={Math.PI/4}/>
      <Box size={[.3,.58,.05]} slot="wood" position={[0,.29,.625]}/>
      {[-.42,.42].map(x=><Box key={x} size={[.27,.3,.05]} slot="water" position={[x,.72,.625]}/>)}
      <Box size={[.15,.6,.18]} slot="trunk" position={[.45,1.6,-.25]}/>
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
export function Town() {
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
    <PinTracker/>
  </>;
}
