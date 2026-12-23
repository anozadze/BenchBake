import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { useGame, BAKE_MS, RING_MS } from "../store";
import { kitchenById } from "../sim/franchise";
import { type Ingredient, INGREDIENTS } from "../sim/bake";
import { Baker, type BakerGoal, STIR_RATE, WALK_SPEED } from "./Baker";
import { Jury } from "./Jury";
import { KITCHEN_BAKER, KITCHEN_LOOK, KitchenBakerExtras, KitchenDecor, tint } from "./Decor";
import { CarriedTray, doorHandle, doorOpenAt, Oven, OVEN_X, OVEN_Z, ovenFront, ovenNearZ, ovenStandZ, STEP } from "./Oven";
import { Box, Cyl, Ball, themeMat, useTheme } from "./theme";
import { batterColor, TRAY_POS, TrayStation } from "./TrayStation";

/** Layout, in metres. The island top is the work surface; the baker stands behind it. */
const TOP_Y = 0.96;
const BAKER_Z = -0.78; // the round body stays clear of the island's back edge (z = -0.25)
const BOWL_Z = 0.15;
const BOWL_R = 0.34;
const BOWL_H = 0.26;
const JURY_GUEST_X = 0.95; // where the baker waits beside the judges
/** Where the stirring hand grips the spoon; written by the bowl, read by the baker. */
const stirGrip = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const spoonDir = new THREE.Vector3();
const BOWL_X = -0.75;
const JAR_Z = 0.9; // near the island's front edge (z = 1.15), clear of the judges behind it
const OVEN_STAND_X = 1.45;
const LANE_END_X = 2.1; // between the island's end (x = 1.6) and the open oven door (x = 2.63)
const VISITOR_X = -1.9; // where the player's baker watches a franchise kitchen at work
const BACK_X = -1.2; // centre of the cabinet run on the back wall
const BACK_W = 5.9;
const STOOL_LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;

const jarX=(i:number)=>-2.6+i*.36;
function Bowl() {
  const mix = useGame(s=>s.mix), stirring = useGame(s=>s.station==='mix'&&(s.screen==='kitchen'||s.screen==='title'));
  const theme = useTheme();
  const bowlMat = useMemo(()=>new THREE.MeshStandardMaterial({color:theme.mats.bowl.color,roughness:theme.mats.bowl.rough??.4,side:THREE.DoubleSide}),[theme]);
  const batterMat = useMemo(()=>new THREE.MeshStandardMaterial({roughness:.4}),[]);
  batterMat.color.copy(batterColor(mix));
  // one spoon: it rests on the rim, and while stirring its bowl end circles in the batter and its handle is in the baker's hand above the rim
  const spoon=useRef<THREE.Group>(null);
  useFrame(state=>{
    const g=spoon.current; if(!g)return;
    const st=state.clock.elapsedTime*STIR_RATE, c=Math.cos(st), n=Math.sin(st);
    if(stirring){g.position.set(c*.15,.2,n*.15);spoonDir.set(.1+c*.05,.56,-.12+n*.05);}
    else {g.position.set(-.1,.19,0);spoonDir.set(.36,.3,0);}
    stirGrip.set(BOWL_X+spoonDir.x,TOP_Y+spoonDir.y,BOWL_Z+spoonDir.z);
    g.quaternion.setFromUnitVectors(UP,spoonDir.sub(g.position).normalize());
  });
  // a wide, shallow bowl: rim BOWL_R wide and BOWL_H above the worktop
  return <group position={[BOWL_X,TOP_Y,BOWL_Z]}>
    <mesh material={bowlMat} castShadow position={[0,BOWL_H,0]} rotation-x={Math.PI} scale={[1,BOWL_H/BOWL_R,1]}><sphereGeometry args={[BOWL_R,32,16,0,Math.PI*2,0,Math.PI/2]}/></mesh>
    <Cyl r={.31} h={.02} material={batterMat} position={[0,.19,0]} noShadow/>
    <group ref={spoon}><Cyl r={.016} h={.48} slot="wood" position={[0,.24,0]} noShadow/><Ball r={.04} slot="wood" noShadow/></group>
  </group>;
}

/** A scoop more or less shows in the room: the baker throws pieces into the bowl, or picks one out and tosses it back to its jar. */
const TOSS_S=.95;
const toss={ing:null as Ingredient|null,add:true,start:0,active:false};
const tossHand=new THREE.Vector3();
const WIND=new THREE.Vector3(BOWL_X-.55,TOP_Y+.85,BAKER_Z+.2), RELEASE=new THREE.Vector3(BOWL_X-.3,TOP_Y+.55,BAKER_Z+.5);
const PICK=new THREE.Vector3(BOWL_X-.12,TOP_Y+.26,BOWL_Z-.16), LIFT=new THREE.Vector3(BOWL_X-.5,TOP_Y+.75,BAKER_Z+.35);
const LAND:readonly [number,number][]=[[-.1,-.04],[.09,.07],[0,-.13]];
const to=new THREE.Vector3();
function Piece({ing}:{ing:Ingredient}) {
  if(ing==='chocolate')return <Box size={[.08,.04,.08]} slot="chocolate" noShadow/>;
  if(ing==='butter')return <Box size={[.1,.055,.07]} slot="butter" noShadow/>;
  if(ing==='eggs')return <Ball r={.055} slot="eggs" scale={[1,1.3,1]} noShadow/>;
  return <Ball r={.05} slot="flour" noShadow/>;
}
function Toss() {
  const prev=useRef(useGame.getState().mix);
  const pieces=useRef<Record<string,THREE.Group|null>>({});
  useFrame(state=>{
    const s=useGame.getState(), now=state.clock.elapsedTime;
    if(s.mix!==prev.current){
      const changed=INGREDIENTS.filter(i=>s.mix[i]!==prev.current[i]), ing=changed[0];
      if(ing&&changed.length===1&&s.station==='mix'&&s.screen==='kitchen'){toss.ing=ing;toss.add=s.mix[ing]>prev.current[ing];toss.start=now;}
      prev.current=s.mix;
    }
    const u=toss.ing?(now-toss.start)/TOSS_S:2;
    toss.active=u<1&&s.station==='mix';
    if(toss.active){
      if(toss.add)u<.35?tossHand.lerpVectors(RELEASE,WIND,u/.35):tossHand.lerpVectors(WIND,RELEASE,Math.min(1,(u-.35)/.2));
      else u<.3?tossHand.copy(PICK):tossHand.lerpVectors(PICK,LIFT,Math.min(1,(u-.3)/.3));
    }
    INGREDIENTS.forEach((ing,j)=>LAND.forEach(([lx,lz],i)=>{
      const g=pieces.current[ing+i]; if(!g)return;
      let show=toss.active&&toss.ing===ing&&(toss.add||i===0);
      if(show&&toss.add){
        const v=(u-.5-i*.07)/.3;
        if(v<0)g.position.copy(tossHand).setY(tossHand.y-.05+i*.05);
        else if(v<1){g.position.lerpVectors(RELEASE,to.set(BOWL_X+lx,TOP_Y+.2,BOWL_Z+lz),v);g.position.y+=v*(1-v);}
        else show=false;
        g.scale.setScalar(1);
      } else if(show){
        if(u<.2)show=false;
        else if(u<.6)g.position.copy(tossHand).setY(tossHand.y-.07);
        else {const v=(u-.6)/.4;g.position.lerpVectors(LIFT,to.set(jarX(j),TOP_Y+.32,JAR_Z),v);g.position.y+=1.4*v*(1-v);g.scale.setScalar(1-v*.5);}
        if(u<.6)g.scale.setScalar(1);
      }
      g.visible=show;
      if(show)g.rotation.x=u*7+i;
    }));
  });
  return <>{INGREDIENTS.map(ing=>LAND.map((_,i)=><group name={`ingredient-${ing}-${i}`} key={ing+i} ref={el=>{pieces.current[ing+i]=el}} visible={false}><Piece ing={ing}/></group>))}</>;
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
  useFrame(()=>{const v=p();if(counterTray.current)counterTray.current.visible=!(v>=STEP.pickup&&v<STEP.down);});
  const goalRef=useRef<BakerGoal>({x:BOWL_X,z:BAKER_Z,face:0,carry:false,reach:false,speed:WALK_SPEED,grab:null});
  const startAt = useRef(new THREE.Vector3(BOWL_X, 0, BAKER_Z));
  const wasBaking = useRef(false);
  /** Move along the clear aisle rather than cutting through the island. */
  const route = (from: THREE.Vector3, points: readonly [number, number][], amount: number, g: BakerGoal) => {
    let length = 0, px = from.x, pz = from.z;
    for (const [x,z] of points) { length += Math.hypot(x-px,z-pz); px=x; pz=z; }
    let left = Math.max(0, Math.min(1, amount)) * length;
    px=from.x; pz=from.z;
    for (const [x,z] of points) {
      const d=Math.hypot(x-px,z-pz);
      if (left<=d && d>0) { const u=left/d; g.x=px+(x-px)*u; g.z=pz+(z-pz)*u; return; }
      left-=d;px=x;pz=z;
    }
    g.x=px;g.z=pz;
  };
  const goal=(at:THREE.Vector3)=> {
    const g=goalRef.current, v=p(), s=useGame.getState();
    const standZ=ovenStandZ(kind), nearZ=ovenNearZ(kind);
    g.face=0;g.carry=false;g.reach=false;g.grab=null;g.speed=WALK_SPEED;g.scripted=false;
    if(v<0||v>=1){
      wasBaking.current=false;
      g.x=visit?(visitTray?TRAY_POS[0]:OVEN_STAND_X):jury?JURY_GUEST_X:s.station==='oven'?OVEN_STAND_X:s.station==='mix'?BOWL_X:TRAY_POS[0];
      g.z=BAKER_Z;
      if(at.x>LANE_END_X+.05){g.x=LANE_END_X;g.z=standZ;}
      else if(at.x>LANE_END_X-.05&&at.z>BAKER_Z+.05){g.x=LANE_END_X;g.z=BAKER_Z;}
      return g;
    }
    if(!wasBaking.current){startAt.current.copy(at);wasBaking.current=true;}
    g.scripted=true;
    const ovenAt=new THREE.Vector3(OVEN_X,0,standZ), trayAt=new THREE.Vector3(TRAY_POS[0],0,BAKER_Z);
    const toOven:readonly [number,number][]=[[LANE_END_X,BAKER_Z],[LANE_END_X,standZ],[OVEN_X,standZ]];
    const toTray:readonly [number,number][]=[[LANE_END_X,standZ],[LANE_END_X,BAKER_Z],[TRAY_POS[0],BAKER_Z]];
    if(v<STEP.toOven)route(startAt.current,[[LANE_END_X,BAKER_Z],[LANE_END_X,standZ],[OVEN_X,nearZ]],v/STEP.toOven,g);
    else if(v>=STEP.opened&&v<STEP.pickup)route(ovenAt,toTray,(v-STEP.opened)/(STEP.pickup-STEP.opened),g);
    else if(v>=STEP.pickup&&v<STEP.arrive){route(trayAt,toOven,(v-STEP.pickup)/(STEP.arrive-STEP.pickup),g);g.carry=true;}
    else if(v>=STEP.out&&v<STEP.down){route(ovenAt,toTray,(v-STEP.out)/(STEP.down-STEP.out),g);g.carry=true;}
    else if(v>=STEP.down&&v<STEP.back)route(trayAt,toOven,(v-STEP.down)/(STEP.back-STEP.down),g);
    else {
      g.x=OVEN_X;g.z=nearZ+doorOpenAt(v)*(standZ-nearZ);g.face=Math.PI;
      g.reach=(v>=STEP.arrive&&v<STEP.inside)||(v>=STEP.pull&&v<STEP.out);
      if((v>=STEP.toOven&&v<STEP.opened)||(v>=STEP.inside&&v<STEP.shut)||(v>=STEP.reopen&&v<STEP.pull)||v>=STEP.back)g.grab=doorHandle;
    }
    return g;
  };
  const host=visit&&k?KITCHEN_BAKER[k.id]:undefined;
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
    {!visit&&<><Bowl/>{INGREDIENTS.map((ing,i)=><Jar key={ing} ing={ing} x={jarX(i)}/>)}</>}
    <group ref={counterTray}><TrayStation mode={mode} small={kind==='test'} mix={mix} tray={shownTray} selected={selected} onSelect={i=>useGame.getState().selectPiece(i)} onSpreadDone={v=>useGame.getState().setEvenness(v)}/></group>
    <Oven kind={kind} batter={batterMat} dials={visit?useGame.getState().protocol.dials:dials} progress={p} {...(!visit&&!jury?{onDial:(d:keyof typeof dials,v:number)=>useGame.getState().setDial(d,v)}:{})} glowBoost={visit&&k?.id==='corner'?.35:0}/>
    {!visit&&!jury&&<Toss/>}
    <Baker name={visit?'kitchen-host':'player-baker'} position={[jury?JURY_GUEST_X:visit?OVEN_STAND_X:BOWL_X,0,BAKER_Z]} goal={goal} carried={<CarriedTray kind={kind} batter={batterMat}/>} busy={busy} hand={()=>stirGrip} leftHand={()=>toss.active?tossHand:null} {...(visit?(host?{look:host,extras:k?<KitchenBakerExtras id={k.id}/>:null}:{}):{look:avatar})}/>
    {/* on a visit the kitchen's own baker works; the player's baker stands aside and watches */}
    {visit&&<Baker name="visiting-baker" position={[VISITOR_X,0,BAKER_Z]} rotationY={1.05} look={avatar}/>}
    {jury&&<Jury/>}
    {visit&&k&&<KitchenDecor id={k.id}/>}
    <group position={[BACK_X,3.18,-2.64]}>
      <Text fontSize={.2} color={theme.mats.ovenDark.color} maxWidth={3} textAlign="center" letterSpacing={.12}>{visit?k?.name:'BENCHBAKE'}</Text>
    </group>
    {visit&&k?.id==='mill'&&<Text fontSize={.13} color={theme.mats.ovenDark.color} position={[-1.2,1.4,-2.6]} maxWidth={1.6} textAlign="center">Give it a bit longer. Always.</Text>}
    {visit&&k?.id==='sunny'&&<group position={[-.6,TOP_Y+.02,.5]} rotation-z={.06}><Box size={[.5,.025,.6]} slot="chocolate"/></group>}
    {visit&&k?.id==='butter'&&<Box size={[.025,.65,.05]} slot="accent" position={[OVEN_X+.72,1.3,ovenFront('competition')+.03]}/>}
  </group>;
}
