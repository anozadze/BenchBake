import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { useGame, BAKE_MS, RING_MS } from "../store";
import { kitchenById } from "../sim/franchise";
import { INGREDIENTS } from "../sim/bake";
import { Baker, type BakerGoal, STIR_RATE, WALK_SPEED } from "./Baker";
import { Jury } from "./Jury";
import { KITCHEN_LOOK, KitchenDecor, tint } from "./Decor";
import { CarriedTray, Oven, OVEN_X, OVEN_Z, ovenStandZ, STEP } from "./Oven";
import { Box, Cyl, Ball, themeMat, useTheme } from "./theme";
import { batterColor, TRAY_POS, TrayStation } from "./TrayStation";

/** Layout, in metres. The island top is the work surface; the baker stands behind it. */
const TOP_Y = 0.96;
const BAKER_Z = -0.78; // the round body stays clear of the island's back edge (z = -0.25)
const BOWL_Z = 0.05;
const JURY_GUEST_X = 0.95; // where the baker waits beside the judges
/** Where the stirring hand grips the spoon; written by the bowl, read by the baker. */
const stirGrip = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const spoonDir = new THREE.Vector3();
const BOWL_X = -0.75;
const JAR_Z = 0.9; // near the island's front edge (z = 1.15), clear of the judges behind it
const OVEN_STAND_X = 1.45;
const BACK_X = -1.2; // centre of the cabinet run on the back wall
const BACK_W = 5.9;
const STOOL_LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

function Bowl() {
  const mix = useGame(s=>s.mix), stirring = useGame(s=>s.station==='mix'&&(s.screen==='kitchen'||s.screen==='title'));
  const theme = useTheme();
  const voxel = theme.id==='voxel';
  const bowlMat = useMemo(()=>new THREE.MeshStandardMaterial({color:theme.mats.bowl.color,roughness:theme.mats.bowl.rough??.4,metalness:theme.id==='real'?1:0,side:THREE.DoubleSide}),[theme]);
  const batterMat = useMemo(()=>new THREE.MeshStandardMaterial({roughness:.4}),[]);
  batterMat.color.copy(batterColor(mix));
  // one spoon: it rests on the rim, and while stirring its bowl end circles in the batter and its handle is in the baker's hand above the rim
  const spoon=useRef<THREE.Group>(null);
  useFrame(state=>{
    const g=spoon.current; if(!g)return;
    const st=state.clock.elapsedTime*STIR_RATE, c=Math.cos(st), n=Math.sin(st);
    if(stirring){g.position.set(c*.1,.17,n*.1);spoonDir.set(.1+c*.04,.44,-.07+n*.04);}
    else {g.position.set(-.1,.15,0);spoonDir.set(.287,.252,0);}
    stirGrip.set(BOWL_X+spoonDir.x,TOP_Y+spoonDir.y,BOWL_Z+spoonDir.z);
    g.quaternion.setFromUnitVectors(UP,spoonDir.sub(g.position).normalize());
  });
  return <group position={[BOWL_X,TOP_Y,BOWL_Z]}>
    {voxel?<Box size={[.5,.22,.5]} slot="bowl" position={[0,.11,0]}/>:<mesh material={bowlMat} castShadow position={[0,.24,0]} rotation-x={Math.PI}><sphereGeometry args={[.24,28,16,0,Math.PI*2,0,Math.PI/2]}/></mesh>}
    <Cyl r={.2} h={.02} material={batterMat} position={[0,voxel?.23:.15,0]} noShadow/>
    <group ref={spoon}><Cyl r={.015} h={.38} slot="wood" position={[0,.19,0]} noShadow/><Ball r={.035} slot="wood" noShadow/></group>
  </group>;
}

function Jar({x,ing}:{x:number;ing:typeof INGREDIENTS[number]}) {
  const scoop=useGame(s=>s.scoop);
  return <group position={[x,TOP_Y,JAR_Z]} onClick={e=>{e.stopPropagation();if(useGame.getState().station==='mix')scoop(ing,1)}}>
    <Cyl r={.13} h={.24} slot={ing} position={[0,.12,0]} noShadow/>
    <Cyl r={.145} h={.045} slot="wood" position={[0,.262,0]} noShadow/>
  </group>;
}

function Stool({x}:{x:number}) {
  return <group position={[x,0,1.55]}>
    <Cyl r={.2} h={.12} slot="shirt" position={[0,.66,0]} noShadow/>
    {STOOL_LEGS.map(([a,b])=><Cyl key={`${a}${b}`} r={.022} h={.62} slot="wood" position={[a*.13,.31,b*.13]} noShadow/>)}
  </group>;
}

export function Kitchen({visit=false,jury=false}:{visit?:boolean;jury?:boolean}) {
  const theme=useTheme();
  const avatar=useGame(s=>s.avatar);
  const oven=useGame(s=>s.oven), station=useGame(s=>s.station), mix=useGame(s=>s.mix), dials=useGame(s=>s.dials);
  const tray=useGame(s=>s.lastTray), visiting=useGame(s=>s.visiting), selected=useGame(s=>s.selectedPiece);
  const k=visiting?kitchenById(visiting):null;
  const results=useGame(s=>s.results); const last=results[results.length-1];
  const kind=visit||jury?'competition':oven;
  const look=visit&&k?KITCHEN_LOOK[k.id]:undefined;
  const wallMat=look?tint(look.wall):themeMat(theme,'wall'), floorMat=look?tint(look.floor):themeMat(theme,'floor');
  const visitTray=k?last?.trays[k.id]??null:null;
  const shownTray=visit?visitTray:tray;
  // while baking the tray stays on the counter until the baker picks it up (hidden per frame below)
  const mode=jury?'empty':visit?(visitTray?'result':'empty'):station==='result'?'result':station==='spread'?'spread':station==='baking'||station==='oven'?'batter':'empty';
  const p=()=>{ const s=useGame.getState(); if(visit)return s.ringStart?Math.min(1,(Date.now()-s.ringStart)/RING_MS):-1;return s.station==='baking'?Math.min(1,(Date.now()-s.bakeStart)/BAKE_MS):-1;};
  const busy=()=> {const s=useGame.getState();return !visit&&!jury&&s.station==='mix'&&(s.screen==='kitchen'||s.screen==='title');};
  const batterMat=useMemo(()=>new THREE.MeshStandardMaterial({roughness:.4}),[]);
  batterMat.color.copy(batterColor(mix));
  const counterTray=useRef<THREE.Group>(null);
  useFrame(()=>{const v=p();if(counterTray.current)counterTray.current.visible=!(v>=STEP.pickup&&v<1);});
  const goalRef=useRef<BakerGoal>({x:BOWL_X,z:BAKER_Z,face:0,carry:false,reach:false,speed:WALK_SPEED});
  /** The baker's errand: fetch the tray, carry it to the oven, slide it in, wait, pull it out, carry it back. */
  const goal=()=> {
    const g=goalRef.current, v=p(), s=useGame.getState();
    const standZ=ovenStandZ(kind);
    g.face=0;g.carry=false;g.reach=false;g.speed=WALK_SPEED;g.z=BAKER_Z;
    if(v<0||v>=1){g.x=visit?(visitTray?TRAY_POS[0]:OVEN_STAND_X):jury?JURY_GUEST_X:s.station==='oven'?OVEN_STAND_X:s.station==='mix'?BOWL_X:TRAY_POS[0];}
    else if(v<STEP.pickup){g.x=TRAY_POS[0];g.speed=4.5;}
    else if(v<STEP.leave){
      g.x=OVEN_X;g.z=standZ;g.face=Math.PI;g.speed=3;
      g.carry=v<STEP.arrive||v>=STEP.out;
      g.reach=(v>=STEP.arrive&&v<STEP.inside+.03)||(v>=STEP.pull-.02&&v<STEP.out);
      if(v>=STEP.shut&&v<STEP.reopen-.03)g.z=standZ+.3; // a step back while it bakes
    }
    else {g.x=TRAY_POS[0];g.carry=true;g.speed=4.5;}
    return g;
  };
  return <group>
    {/* room */}
    <Box size={[8.5,.25,5.1]} material={floorMat} position={[0,-.125,-.2]}/>
    <Box size={[8.5,3.5,.13]} material={wallMat} position={[0,1.65,-2.72]} noShadow/>
    <Box size={[.13,3.5,5.1]} material={wallMat} position={[-4.25,1.65,-.2]} noShadow/>
    {/* window in the side wall */}
    <Box size={[.07,1.5,1.5]} slot="wood" position={[-4.17,1.95,.6]} noShadow/>
    <Box size={[.08,1.3,1.3]} slot="water" position={[-4.16,1.95,.6]} noShadow/>
    <Box size={[.1,1.3,.05]} slot="wood" position={[-4.15,1.95,.6]} noShadow/>
    {/* back wall: base cabinets, stone top and splashback, wall cabinets */}
    <Box size={[BACK_W,.86,.62]} slot="counter" position={[BACK_X,.43,-2.34]}/>
    <Box size={[BACK_W+.04,.06,.68]} slot="marble" position={[BACK_X,.89,-2.32]} noShadow/>
    <Box size={[BACK_W,.88,.04]} slot="marble" position={[BACK_X,1.38,-2.63]} noShadow/>
    <Box size={[BACK_W,1.1,.42]} slot="counter" position={[BACK_X,2.4,-2.44]}/>
    {[-2.4,-1.2,0].map(x=><Box key={x} size={[.018,1.04,.012]} slot="ovenDark" position={[BACK_X+x+1.2,2.4,-2.225]} noShadow sharp/>)}
    {/* things that live on the back counter, out of the way */}
    <Cyl r={.09} r2={.05} h={.3} slot="wood" position={[-3.7,1.07,-2.35]} noShadow/>
    <Cyl r={.07} r2={.04} h={.22} slot="shirt" position={[-3.45,1.03,-2.3]} noShadow/>
    <Cyl r={.2} h={.03} slot="wood" position={[-2.6,1.12,-2.56]} rotation-x={Math.PI/2-.12} noShadow/>
    <Cyl r={.14} h={.02} slot="tray" position={[.9,.93,-2.3]} noShadow/>
    {/* island: stone top with waterfall ends over a wooden body */}
    <Box size={[4.6,.08,1.4]} slot="marble" position={[-.7,TOP_Y-.04,.45]}/>
    {[-2.96,1.56].map(x=><Box key={x} size={[.08,TOP_Y-.08,1.4]} slot="marble" position={[x,(TOP_Y-.08)/2,.45]}/>)}
    <Box size={[4.44,TOP_Y-.1,1]} slot="counter" position={[-.7,(TOP_Y-.1)/2,.25]} noShadow/>
    {[-2,-.7,.6].map(x=><Stool key={x} x={x}/>)}
    {!visit&&<><Bowl/>{INGREDIENTS.map((ing,i)=><Jar key={ing} ing={ing} x={-2.6+i*.36}/>)}</>}
    <group ref={counterTray}><TrayStation mode={mode} small={kind==='test'} mix={mix} tray={shownTray} selected={selected} onSelect={i=>useGame.getState().selectPiece(i)} onSpreadDone={v=>useGame.getState().setEvenness(v)}/></group>
    <Oven kind={kind} batter={batterMat} dials={visit?useGame.getState().protocol.dials:dials} progress={p} {...(!visit&&!jury?{onDial:(d:keyof typeof dials,v:number)=>useGame.getState().setDial(d,v)}:{})} glowBoost={visit&&k?.id==='corner'?.35:0}/>
    <Baker position={[jury?JURY_GUEST_X:visit?OVEN_STAND_X:BOWL_X,0,BAKER_Z]} goal={goal} carried={<CarriedTray kind={kind} batter={batterMat}/>} busy={busy} hand={()=>stirGrip} apron={visit&&k?.id==='butter'?'accent':'apron'} {...(!visit?{look:avatar}:{})}/>
    {jury&&<Jury/>}
    {visit&&k&&<KitchenDecor id={k.id}/>}
    <group position={[BACK_X,3.18,-2.64]}>
      <Text fontSize={.2} color={theme.mats.ovenDark.color} maxWidth={3} textAlign="center" letterSpacing={.12}>{visit?k?.name:'BENCHBAKE'}</Text>
    </group>
    {visit&&k?.id==='mill'&&<Text fontSize={.13} color={theme.mats.ovenDark.color} position={[-1.2,1.4,-2.6]} maxWidth={1.6} textAlign="center">Give it a bit longer. Always.</Text>}
    {visit&&k?.id==='sunny'&&<group position={[-.6,TOP_Y+.02,.5]} rotation-z={.06}><Box size={[.5,.025,.6]} slot="chocolate"/></group>}
    {visit&&k?.id==='butter'&&<Box size={[.025,.65,.05]} slot="accent" position={[OVEN_X,1.8,OVEN_Z+.8]}/>}
  </group>;
}
