import { Classroom } from './Classroom';
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrthographicCamera } from "@react-three/drei";
import { EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { Suspense, useEffect, useRef } from "react";
import studio from "@/assets/materials/studio.asset.json";
import * as THREE from "three";
import { useGame, BAKE_MS, RING_MS } from "../store";
import { ThemeProvider, THEMES, useTheme } from "./theme";
import { Kitchen } from "./Kitchen";
import { Town } from "./Town";
import { TRAY_POS } from "./TrayStation";
import { OVEN_SHAPE, OVEN_X, OVEN_Z } from "./Oven";
import { TownPins } from "../ui/TownPins";

/** The player's walk to the seat, then a pause before the camera turns to the front (ms). */
const SETTLE_MS = 1800;
/** How fast the camera glides to a new view (per second). */
const CAMERA_EASE = 5;
function Rig({town}:{town:boolean}) {
  const {camera,size}=useThree(); const target=useRef(new THREE.Vector3()); const look=useRef(new THREE.Vector3());
  const lectureStart=useRef<number|null>(null);
  const seatTime=useRef<number|null>(null);
  const lookNow=useRef<THREE.Vector3|null>(null);
  useFrame((_,delta)=>{
    const s=useGame.getState();
    let zoom=0; // 0: whole room
    const zoomBase= Math.min(size.width/(town?11:10),size.height/(town?9:8));
    if(town){lookNow.current=null;return;}
    if(s.screen==='classroom'){
      lectureStart.current ??= performance.now();
      const player = _.scene.getObjectByName('classroom-player');
      if (player && Math.abs(player.position.z - 2.5) < .03) seatTime.current ??= performance.now();
      const seated=seatTime.current !== null && performance.now()-seatTime.current>SETTLE_MS;
      if(seated){look.current.set(-.4,2.7,-3.4);target.current.set(1.9,5.6,9);zoom=Math.min(size.width/12.5,size.height/8.2);}
      else{look.current.set(0,1,0);target.current.set(8,9,14);zoom=Math.min(size.width/15,size.height/12);}
    }
    else if(s.screen==='jury'){look.current.set(-.8,1.6,-.3);target.current.set(4.7,6.15,7.7);zoom=Math.min(size.width/5.8,size.height/4.5);}
    else if(s.screen==='title'){target.current.set(4.9,5.6,8);look.current.set(-.6,1.2,0);zoom=Math.min(size.width/8.6,size.height/4.2);}
    else if(s.screen==='intro'||s.screen==='roundIntro'||s.screen==='phase2Intro'){target.current.set(6.8,5.3,8.5);look.current.set(0,.8,-.2);}
    else if(s.screen==='kitchen'&&s.station==='spread'&&s.oven!=='test'){
      // close in on the tray, from steeply above, so the batter is easy to reach with a finger
      look.current.set(TRAY_POS[0],TRAY_POS[1],TRAY_POS[2]);target.current.set(TRAY_POS[0]+1.2,TRAY_POS[1]+7,TRAY_POS[2]+3.6);zoom=Math.min(size.width/1.75,size.height/1.75);
    }
    else if(s.screen==='kitchen'&&s.station==='oven'){
      // close in on the oven and its dials; the bake itself plays in the wider view
      const o=OVEN_SHAPE[s.oven], midY=o.base+o.h/2, tall=o.h+1.9, wide=o.w+2.4;
      look.current.set(OVEN_X-.45,midY+.25,OVEN_Z+.3);target.current.set(OVEN_X-.45+3.4,midY+3.85,OVEN_Z+.3+7);zoom=Math.min(size.width/wide,size.height/tall);
    }
    else { const x=s.station==='oven'||s.station==='baking'?1.6:s.station==='spread'||s.station==='result'?-.15:-.6;
      target.current.set(x*.5+5.5,5.6,8);look.current.set(x*.5,1.25,-.2);zoom=Math.min(size.width/8.6,size.height/5.6);
    }
    if(s.screen!=="classroom"){lectureStart.current=null;seatTime.current=null;}
    const goalZoom=zoom||zoomBase*.9;
    const ortho=camera instanceof THREE.OrthographicCamera;
    if(!lookNow.current){lookNow.current=look.current.clone();camera.position.copy(target.current);if(ortho)camera.zoom=goalZoom;}
    const k=1-Math.exp(-CAMERA_EASE*Math.min(delta,.05));
    camera.position.lerp(target.current,k);lookNow.current.lerp(look.current,k);camera.lookAt(lookNow.current);
    if(ortho){camera.zoom+=(goalZoom-camera.zoom)*k;camera.updateProjectionMatrix();}
  });
  useEffect(()=>{if(town){camera.position.set(7,8.5,10);camera.lookAt(0,0,0);if(camera instanceof THREE.OrthographicCamera){camera.zoom=Math.min(size.width/11,size.height/9);camera.updateProjectionMatrix();}}},[town,camera]); // eslint-disable-line react-hooks/exhaustive-deps
  return <OrthographicCamera makeDefault position={[6,5,8]} zoom={Math.min(size.width/11,size.height/9)} near={.1} far={80}/>;
}
function Stepper({wrapper}:{wrapper:React.RefObject<HTMLDivElement|null>}) {
  const frames=useRef(0); const {gl,scene,camera}=useThree();
  useEffect(()=>{if(import.meta.env.DEV) Object.assign(window,{__three:{gl,scene,camera}})},[gl,scene,camera]);
  useFrame(({scene})=>{
    const s=useGame.getState();
    if(s.station==='baking'&&s.bakeStart>0&&Date.now()-s.bakeStart>=BAKE_MS)s.finishBake();
    if(s.ringStart>0&&Date.now()-s.ringStart>=RING_MS)s.finishRing();
    frames.current++;
    if(frames.current>2&&scene.environment&&wrapper.current)wrapper.current.dataset['sceneReady']='1';
  });return null;
}
function Lights() {
  const t=useTheme();
  return <>
    <Environment resolution={64}>
      <Lightformer form="rect" intensity={t.env.intensity*3} color={t.env.top} position={[0,5,0]} rotation-x={-Math.PI/2} scale={[10,10,1]}/>
      <Lightformer form="rect" intensity={t.env.intensity*2} color={t.env.side} position={[-5,2,0]} rotation-y={Math.PI/2} scale={[6,4,1]}/>
      <Lightformer form="rect" intensity={t.env.intensity} color="#c2d6ee" position={[5,3,-2]} rotation-y={-Math.PI/2} scale={[6,4,1]}/>
    </Environment>
    {t.id==='real'&&<Suspense fallback={null}><Environment files={studio.url} environmentIntensity={.65}/></Suspense>}
    <directionalLight color={t.key.color} intensity={t.key.intensity} position={[-3,7,4]} castShadow shadow-mapSize={[1024,1024]} shadow-normalBias={.035} shadow-bias={-.0001} shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={7} shadow-camera-bottom={-7} shadow-camera-near={.1} shadow-camera-far={25}/>
  </>;
}
export function World() {
  const id=useGame(s=>s.theme), screen=useGame(s=>s.screen); const wrapper=useRef<HTMLDivElement>(null);
  const town=['map','compare','seasonEnd','finale','end'].includes(screen);
  const t=THEMES[id];
  // the season's ending plays at dusk, so the kitchens' lights show
  const bg=screen==='end'?'#232747':t.bg;
  return <div ref={wrapper} className={`world ${t.pixelated?'pixelated':''}`} aria-label={screen==='classroom'?'3D university classroom':town?'Franchise town map':'3D bakery kitchen'}>
    <Canvas shadows dpr={t.dpr} gl={{antialias:!t.pixelated,alpha:false,powerPreference:'high-performance'}} onCreated={({gl})=>{gl.shadowMap.type=THREE.PCFShadowMap}} >
      <ThemeProvider id={id}>
        <color attach="background" args={[bg]}/><fog attach="fog" args={[bg,18,65]}/>
        <Rig town={town}/><Lights/>
        {screen==='classroom'?<Classroom/>:town?<Town celebrate={screen==='end'}/>:<Kitchen visit={screen==='visit'} jury={screen==='jury'}/>}
        <Stepper wrapper={wrapper}/>
        <EffectComposer multisampling={0}><ToneMapping/></EffectComposer>
      </ThemeProvider>
    </Canvas>
    {town&&screen!=='end'&&<TownPins/>}
  </div>;
}
