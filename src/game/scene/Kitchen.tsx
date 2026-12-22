import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Text, Float } from "@react-three/drei";
import * as THREE from "three";
import { useGame, BAKE_MS, RING_MS } from "../store";
import { kitchenById } from "../sim/franchise";
import { INGREDIENTS } from "../sim/bake";
import { Baker } from "./Baker";
import { Oven, OVEN_X, OVEN_Z } from "./Oven";
import { Box, Cyl, Ball, useTheme } from "./theme";
import { batterColor, TrayStation, useSpread } from "./TrayStation";

function Bowl() {
  const mix = useGame(s=>s.mix);
  const theme = useTheme();
  const bowlMat = useMemo(()=>new THREE.MeshStandardMaterial({color:theme.mats.bowl.color,roughness:.35,metalness:theme.id==='real'?1:0,side:THREE.DoubleSide}),[theme]);
  const batterMat = useMemo(()=>new THREE.MeshStandardMaterial({roughness:.4}),[]);
  batterMat.color.copy(batterColor(mix));
  const spoon = useRef<THREE.Group>(null);
  useFrame((s)=> {if(spoon.current){ const t=s.clock.elapsedTime; spoon.current.rotation.y=t*.5; spoon.current.rotation.z=Math.sin(t)*.07; }});
  return <group position={[-1.25,.98,.55]}>
    {theme.id==='voxel'?<Box size={[.72,.28,.72]} slot="bowl" position={[0,.14,0]}/>:<mesh material={bowlMat} castShadow rotation-x={Math.PI}><sphereGeometry args={[.42,32,20,0,Math.PI*2,0,Math.PI/2]}/></mesh>}
    <Cyl r={.36} h={.025} material={batterMat} position={[0,.065,0]} noShadow/>
    <group ref={spoon}><Cyl r={.025} h={.7} slot="wood" position={[.1,.28,0]} rotation-z={-.4}/><Ball r={.07} slot="wood" position={[-.035,-.035,0]}/></group>
  </group>;
}

function Jar({x,ing}:{x:number;ing:typeof INGREDIENTS[number]}) {
  const scoop=useGame(s=>s.scoop);
  return <group position={[x,.98,-.12]} onClick={e=>{e.stopPropagation();if(useGame.getState().station==='mix')scoop(ing,1)}}>
    <Cyl r={.16} h={.27} slot={ing} position={[0,.135,0]} noShadow/>
    <Cyl r={.18} h={.05} slot="wood" position={[0,.295,0]} noShadow/>
    <Box size={[.24,.13,.025]} slot="white" position={[0,.14,.155]} noShadow/>
  </group>;
}

export function Kitchen({visit=false}:{visit?:boolean}) {
  const theme=useTheme();
  const oven=useGame(s=>s.oven), station=useGame(s=>s.station), mix=useGame(s=>s.mix), dials=useGame(s=>s.dials);
  const tray=useGame(s=>s.lastTray), evenness=useGame(s=>s.evenness), visiting=useGame(s=>s.visiting), selected=useGame(s=>s.selectedPiece);
  const k=visiting?kitchenById(visiting):null;
  const results=useGame(s=>s.results); const last=results[results.length-1];
  const kind=visit?'competition':oven;
  const visitTray=k?last?.trays[k.id]??null:null;
  const shownTray=visit?visitTray:tray;
  const mode=visit?(visitTray?'result':'empty'):station==='result'?'result':station==='spread'?'spread':station==='baking'?'hidden':station==='oven'?'batter':'empty';
  const p=()=>{ const s=useGame.getState(); if(visit)return s.ringStart?Math.min(1,(Date.now()-s.ringStart)/RING_MS):-1;return s.station==='baking'?Math.min(1,(Date.now()-s.bakeStart)/BAKE_MS):-1;};
  const walk=()=> {const s=useGame.getState();return visit?1.7:s.station==='oven'||s.station==='baking'?2.6:s.station==='spread'||s.station==='result'?.6:-1.2;};
  const busy=()=> !visit&&useGame.getState().station==='mix';
  return <group>
    <Box size={[8.5,.25,5.1]} slot="floor" position={[0,-.125,-.2]}/>
    <Box size={[8.5,3.5,.13]} slot="wall" position={[0,1.65,-2.72]} noShadow/>
    <Box size={[.13,3.5,5.1]} slot="wall" position={[-4.25,1.65,-.2]} noShadow/>
    <Box size={[8.5,.12,.25]} slot="wood" position={[0,3.35,-2.57]} noShadow/>
    {/* windows, shelf and hooks */}
    <Box size={[1.5,1.4,.08]} slot="wood" position={[-2.8,2.1,-2.6]} noShadow/>
    <Box size={[1.3,1.2,.09]} slot="water" position={[-2.8,2.1,-2.55]} noShadow/>
    <Box size={[.06,1.2,.1]} slot="white" position={[-2.8,2.1,-2.48]} noShadow/>
    <Box size={[1.3,.06,.1]} slot="white" position={[-2.8,2.1,-2.48]} noShadow/>
    <Box size={[2.1,.08,.42]} slot="wood" position={[-.5,2.48,-2.45]}/>
    {[-1.2,-.8,-.35,.1].map((x,i)=><Cyl key={x} r={.11} h={.23+i*.045} slot={i%2?'bowl':'white'} position={[x,2.64,-2.45]} noShadow/>)}
    <Box size={[1.85,.05,.8]} slot="top" position={[-2.6,.98,-1.8]}/>
    <Box size={[1.8,.88,.75]} slot="counter" position={[-2.6,.47,-1.8]}/>
    <Cyl r={.25} h={.03} slot="tray" position={[-2.9,1.02,-1.8]} noShadow/>
    <Box size={[.05,.38,.05]} slot="steel" position={[-2.7,1.2,-2]} noShadow/>
    {/* workbench */}
    <Box size={[4.5,.16,1.4]} slot="top" position={[-.7,.88,.45]}/>
    {[-2.6,1.2].map(x=><Box key={x} size={[.12,.8,.12]} slot="counter" position={[x,.4,.03]}/>)}
    {[-2.6,1.2].map(x=><Box key={x} size={[.12,.8,.12]} slot="counter" position={[x,.4,.97]}/>)}
    <Box size={[4.2,.08,1.1]} slot="counter" position={[-.7,.22,.45]}/>
    <Box size={[1,.35,.65]} slot="flour" position={[-1.3,.43,.45]}/>
    {!visit&&<><Bowl/>{INGREDIENTS.map((ing,i)=><Jar key={ing} ing={ing} x={-2.5+i*.43}/>)}</>}
    <TrayStation mode={mode} small={kind==='test'} mix={mix} tray={shownTray} selected={selected} onSelect={i=>useGame.getState().selectPiece(i)} onSpreadDone={v=>useGame.getState().setEvenness(v)}/>
    <Oven kind={kind} dials={visit?useGame.getState().protocol.dials:dials} progress={p} {...(!visit?{onDial:(d:keyof typeof dials,v:number)=>useGame.getState().setDial(d,v)}:{})} glowBoost={visit&&k?.id==='corner'?.35:0}/>
    <Baker position={[1.6,0,-.45]} targetX={walk} busy={busy} apron={visit&&k?.id==='butter'?'accent':'apron'}/>
    <group position={[-.25,2.8,-2.58]}>
      <Box size={[1.8,.65,.035]} slot="wood"/>
      <Text fontSize={.19} color={theme.mats.white.color} position={[0,.02,.025]} maxWidth={1.7} textAlign="center">{visit?k?.name:'BENCHBAKE'}</Text>
    </group>
    {visit&&k?.id==='mill'&&<Text fontSize={.14} color={theme.mats.ovenDark.color} position={[-1.2,1.75,-2.62]} maxWidth={1.5} textAlign="center">Give it a bit longer. Always.</Text>}
    {visit&&k?.id==='sunny'&&<group position={[.6,1.1,.5]} rotation-z={.08}><Box size={[.5,.025,.6]} slot="chocolate"/></group>}
    {visit&&k?.id==='butter'&&<Box size={[.025,.65,.05]} slot="accent" position={[OVEN_X,1.8,OVEN_Z+.8]}/>}
    {/* hanging pendant */}
    <Cyl r={.012} h={.6} slot="black" position={[-.5,3.9,.4]} noShadow/>
    <Cyl r={.34} r2={.1} h={.25} slot="accent" position={[-.5,3.5,.4]} noShadow/>
    <Ball r={.07} slot="white" position={[-.5,3.35,.4]} noShadow/>
  </group>;
}
