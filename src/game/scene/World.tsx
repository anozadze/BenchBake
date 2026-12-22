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
import { TownPins } from "../ui/TownPins";

function Rig({town}:{town:boolean}) {
  const {camera,size}=useThree(); const target=useRef(new THREE.Vector3()); const look=useRef(new THREE.Vector3());
  useFrame(()=>{
    const s=useGame.getState();
    let zoom=0; // 0: whole room
    const zoomBase= Math.min(size.width/(town?11:10),size.height/(town?9:8));
    if(town){target.current.set(7,8.5,10);look.current.set(0,0,0);}
    else if(s.screen==='jury'){look.current.set(-.8,1.6,-.3);target.current.set(4.7,6.15,7.7);zoom=Math.min(size.width/5.8,size.height/4.5);}
    else if(s.screen==='title'){target.current.set(4.9,5.6,8);look.current.set(-.6,1.2,0);zoom=Math.min(size.width/8.6,size.height/4.2);}
    else if(s.screen==='intro'||s.screen==='roundIntro'||s.screen==='phase2Intro'){target.current.set(6.8,5.3,8.5);look.current.set(0,.8,-.2);}
    else { const x=s.station==='oven'||s.station==='baking'?1.25:s.station==='spread'||s.station==='result'?-.15:-.6;
      target.current.set(x*.5+5.5,5.6,8);look.current.set(x*.5,1.25,-.2);zoom=Math.min(size.width/8.6,size.height/5.6);
    }
    if(!town){camera.position.copy(target.current);camera.lookAt(look.current);}
    if(camera instanceof THREE.OrthographicCamera&&!town){camera.zoom=zoom||zoomBase*.9;camera.updateProjectionMatrix();}
  });
  useEffect(()=>{if(town){camera.position.set(7,8.5,10);camera.lookAt(0,0,0)}},[town,camera]);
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
  return <div ref={wrapper} className={`world ${t.pixelated?'pixelated':''}`} aria-label={town?'Franchise town map':'3D bakery kitchen'}>
    <Canvas shadows dpr={t.dpr} gl={{antialias:!t.pixelated,alpha:false,powerPreference:'high-performance'}} onCreated={({gl})=>{gl.shadowMap.type=THREE.PCFShadowMap}} >
      <ThemeProvider id={id}>
        <color attach="background" args={[bg]}/><fog attach="fog" args={[bg,18,65]}/>
        <Rig town={town}/><Lights/>
        {town?<Town celebrate={screen==='end'}/>:<Kitchen visit={screen==='visit'} jury={screen==='jury'}/>}
        <Stepper wrapper={wrapper}/>
        <EffectComposer multisampling={0}><ToneMapping/></EffectComposer>
      </ThemeProvider>
    </Canvas>
    {town&&screen!=='end'&&<TownPins/>}
  </div>;
}
