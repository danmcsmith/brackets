import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Loads one of the models made in 3D Builds. `part` finds a piece by its name. */
export async function loadModel(name: string) {
  const { scene } = await new GLTFLoader().loadAsync(`/models/${name}.glb`);
  const part = (piece: string) => {
    const found = scene.getObjectByName(piece);
    if (!(found instanceof THREE.Mesh)) throw new Error(`${name}.glb has no part "${piece}"`);
    found.castShadow = found.receiveShadow = true;
    return found as THREE.Mesh;
  };
  return { scene, part };
}
