import { Html, OrbitControls } from "@react-three/drei";
import { KITCHENS, SURPRISE } from "../sim/franchise";
import { useGame, RING_MS } from "../store";
import { Box, Cyl, Ball, useTheme } from "./theme";
import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import type * as THREE from "three";

const PLACES: readonly [number,number,number][]=[[-2.2,0,-1.1],[1.8,0,-2.1],[-2,0,2],[2.4,0,1.25]];
function House({index}:{index:number}) {
  const k=KITCHENS[index]; const pos=PLACES[index];
  if(!k||!pos)return null;
  const t=useTheme(); const last=useGame(s=>s.results.at(-1)), running=useGame(s=>s.ringStart>0);
  const visit=useGame(s=>s.visit); const score=last?.trays[k.id]?.mean;
  return <group position={[...pos]}>
    <group onClick={e=>{e.stopPropagation();visit(k.id)}}>
      <Box size={[1.4,1.2,1.2]} slot="house" position={[0,.6,0]}/>
      <Cyl r={.95} r2={0} h={.8} slot="roof" position={[0,1.55,0]} seg={4} rotation-y={Math.PI/4}/>
      <Box size={[.3,.58,.05]} slot="wood" position={[0,.29,.625]}/>
      {[-.42,.42].map(x=><Box key={x} size={[.27,.3,.05]} slot="water" position={[x,.72,.625]}/>)}
      <Box size={[.15,.6,.18]} slot="trunk" position={[.45,1.6,-.25]}/>
      <Box size={[1.2,.15,.5]} slot="accent" position={[0,.92,.65]}/>
    </group>
    <Html position={[0,2.2,0]} center zIndexRange={[10,0]}>
      <button className="town-pin" onClick={()=>visit(k.id)} aria-label={`Visit ${k.name}`}><span className="pin-index">{index+1}</span><strong>{k.name}</strong><span>{running?'Baking…':score!==undefined?`${Math.round(score)} · Tray ready`:'Visit kitchen'} ↗</span></button>
    </Html>
  </group>;
}
export function Town() {
  const screen=useGame(s=>s.screen); const finale=screen==='finale'||screen==='end';
  return <>
    <OrbitControls makeDefault enableRotate={false} enablePan enableZoom zoomToCursor minZoom={.75} maxZoom={1.8} zoomSpeed={.35} panSpeed={.5}/>
    <Box size={[8,.3,7]} slot="grass" position={[0,-.15,0]}/>
    <Box size={[1,.025,6.5]} slot="road" position={[0,.025,0]} noShadow sharp/>
    <Box size={[7,.025,.8]} slot="road" position={[0,.045,0]} noShadow sharp/>
    <Box size={[1.25,.025,7]} slot="water" position={[3.6,.02,0]} noShadow sharp/>
    <Box size={[1.6,.09,.85]} slot="wood" position={[3.6,.1,0]} noShadow/>
    {KITCHENS.map((k,i)=><House key={k.id} index={i}/>)}
    {[[-3.4,-2.5],[-.8,-2.8],[3,-3],[-3,3],[.6,2.9],[2.2,3]].map(([x,z],i)=><group key={i} position={[x??0,0,z??0]}><Cyl r={.09} h={.5} slot="trunk" position={[0,.25,0]}/><Ball r={.37} slot="leaf" position={[0,.85,0]}/></group>)}
    <group position={[0,0,.6]}><Cyl r={.48} h={.2} slot="steel" position={[0,.1,0]}/><Cyl r={.32} h={.15} slot="water" position={[0,.2,0]}/><Cyl r={.07} h={.65} slot="steel" position={[0,.45,0]}/></group>
    {finale&&<Html center position={[0,2.7,3]}><div className="town-pin surprise"><strong>Harbour Bakehouse</strong><span>The surprise kitchen</span></div></Html>}
  </>;
}
