import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useGame } from '../store';
import { classmates, CLASSROOM_SLIDES } from '../sim/classroom';
import { SLIDE_IMAGES } from '../ui/ClassroomSlides';
import { Baker, type BakerGoal } from './Baker';
import { Box } from './theme';

/** Batch the static audience by geometry and surface, retaining their individual colors. */
function SeatedAudience({ children }: { children: ReactNode }) {
  const root = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const group = root.current;
    if (!group) return;
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const batches = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]>();
    group.traverse(object => {
      if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
      const mesh = object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
      const parameters = (mesh.geometry as THREE.BufferGeometry & { parameters?: object }).parameters;
      const key = JSON.stringify([mesh.geometry.type, parameters, mesh.material.map?.uuid, mesh.material.roughness, mesh.material.metalness]);
      const batch = batches.get(key) ?? [];
      batch.push(mesh);
      batches.set(key, batch);
    });
    const originals: { mesh: THREE.Mesh; parent: THREE.Object3D }[] = [];
    const instances: THREE.InstancedMesh[] = [];
    for (const meshes of batches.values()) {
      const first = meshes[0];
      if (!first) continue;
      const material = first.material.clone();
      material.color.set('white');
      const instance = new THREE.InstancedMesh(first.geometry, material, meshes.length);
      instance.receiveShadow = true;
      meshes.forEach((mesh, index) => {
        instance.setMatrixAt(index, new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
        instance.setColorAt(index, mesh.material.color);
        if (mesh.parent) originals.push({ mesh, parent: mesh.parent });
      });
      instance.instanceMatrix.needsUpdate = true;
      instance.computeBoundingSphere();
      instances.push(instance);
      group.add(instance);
    }
    originals.forEach(({ mesh, parent }) => parent.remove(mesh));
    return () => {
      originals.forEach(({ mesh, parent }) => parent.add(mesh));
      instances.forEach(instance => {
        group.remove(instance);
        (instance.material as THREE.Material).dispose();
        instance.dispose();
        // Geometry remains owned and disposed by the original React meshes.
      });
    };
  }, []);
  return <group ref={root}>{children}</group>;
}

function Chair({ x, z, height = .46 }: { x: number; z: number; height?: number }) {
  return <group name="classroom-chair">
    <Box size={[.72, .1, .76]} position={[x, height, z]} slot="wood" sharp noShadow/>
    <Box size={[.72, .66, .08]} position={[x, height + .38, z + .38]} slot="wood" sharp noShadow/>
    {[-.25, .25].flatMap(dx => [-.23, .23].map(dz => <Box key={`${dx}:${dz}`} size={[.06, height - .05, .06]} position={[x + dx, (height - .05) / 2, z + dz]} slot="steel" sharp noShadow/>))}
  </group>;
}

/** A classroom inside the existing renderer, with the game's own baker parts. */
export function Classroom() {
  const avatar = useGame(s => s.avatar);
  const session = useGame(s => s.classroomSession) ?? 'p1';
  const slide = useGame(s => s.classroomSlide);
  const crowd = useMemo(() => classmates([...session].reduce((a, c) => a + c.charCodeAt(0), 0) * 9173), [session]);
  const seat = useMemo<BakerGoal>(() => ({ x: 0, z: 2.5, face: Math.PI, carry: false, reach: false, speed: 2.2, sit: true }), []);
  // Eyes face local +Z, so face 0 looks straight at the class, away from the board; no reach/lean distorts the torso.
  const professorGoal = useMemo<BakerGoal>(() => ({ x: -4.65, z: -3.7, face: 0, carry: false, reach: false, speed: 0 }), []);
  const texture = useMemo(() => {
    const list = CLASSROOM_SLIDES[session];
    const index = list[slide] ?? list[0]!;
    const t = new THREE.TextureLoader().load(SLIDE_IMAGES[index]!.url);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [session, slide]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group name="classroom">
    <Box size={[12, .2, 12]} position={[0, -.1, 0]} slot="floor" sharp/>
    <Box size={[12, 5.8, .25]} position={[0, 2.8, -5.5]} slot="wall" sharp/>
    <Box size={[.25, 5.8, 12]} position={[-6, 2.8, 0]} slot="wall" sharp/>
    <Box size={[11, .22, 2.5]} position={[-.3, .11, -3.95]} slot="wood" sharp/>
    <Box size={[8.1, 4.1, .16]} position={[0, 3.15, -5.28]} slot="wood" sharp/>
    <Box size={[7.8, 3.8, .1]} position={[0, 3.15, -5.17]} slot="leaf" sharp/>
    <mesh position={[0, 3.2, -5.09]} name="lecture-slide">
      <planeGeometry args={[7.5, 4.21875]}/>
      <meshBasicMaterial map={texture} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1}/>
    </mesh>
    <SeatedAudience key={session}>{crowd.map((character, i) => {
      const x = [-3.8, -1.5, 1.5, 3.8][i % 4] ?? 0;
      const z = -.7 + Math.floor(i / 4) * 2.1;
      return <group key={i}>
        <Box size={[1.15, .12, .6]} position={[x, 1.15, z - .45]} slot="wood" sharp noShadow/>
        <Box size={[.11, 1.1, .11]} position={[x - .44, .55, z - .45]} slot="steel" sharp noShadow/>
        <Box size={[.11, 1.1, .11]} position={[x + .44, .55, z - .45]} slot="steel" sharp noShadow/>
        <Chair x={x} z={z + .2}/>
        <Baker staticPose seated seatHeight={0.51} name={`classmate-${i}`} position={[x, 0, z + .18]} rotationY={Math.PI} look={character} size={.85}/>
      </group>;
    })}</SeatedAudience>
    <Chair x={0} z={2.5} height={.52}/>
    <Baker name="classroom-player" position={[0, 0, 5.5]} seatHeight={0.57} look={avatar} size={1} goal={() => seat}/>
    <Baker name="baking-professor" position={[-4.65, .22, -3.7]} rotationY={0} size={1.1} look={{skin:'#a86a43',hair:'#a3a3a3',apron:'#8fae98',shirt:'#f2efe8',hat:'toque',hairLength:0,build:1}} goal={() => professorGoal}/>
  </group>;
}
