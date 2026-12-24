import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { tieAt } from '../craft/shapes';
import { loadModel } from './model';
import type { Puppet } from './puppet';

/** A toy space rocket made from a cotton reel, with a button for a window. Modelled in 3D Builds. */
export async function createRocket(craft: Craft): Promise<Puppet> {
  const { scene, part } = await loadModel('rocket');
  const brass = craft.brass(), red = craft.paint('#cf3d2f');
  part('hull').material = craft.paint('#efe0c2');
  part('nose').material = red;
  part('skirt').material = brass;
  part('porthole').material = craft.button('#4b8791');
  for (const name of ['fin_1', 'fin_2', 'fin_3']) part(name).material = red;
  const flames = ['flame_1', 'flame_2'].map((name) => {
    craft.dressFelt(part(name), '#eda03a');
    return part(name);
  });
  const ties = ['eye_top', 'eye_low'].map((name) => {
    part(name).material = brass;
    return tieAt(part(name), 0, 0.085, 0);
  });

  const body = new THREE.Group(), lean = new THREE.Group();
  scene.position.y = -0.62;
  lean.rotation.z = -0.62;
  lean.add(scene);
  const stick = new THREE.Mesh(new THREE.BoxGeometry(0.13, 8, 0.06).translate(0, -4, -0.36), craft.bareWood());
  stick.castShadow = stick.receiveShadow = true;
  body.add(lean, stick);
  return {
    body, ties, stick,
    heft: 1.2, spin: 9, sway: { x: 0.1, y: 0.12, turn: 0.22, nod: 0.03, roll: 0.05 }, rest: { turn: 0.15, nod: 0.05, roll: 0 },
    play: (t) => flames.forEach((f, i) => f.scale.set(1, 1 + Math.sin(t * 2.3 + i * 1.7) * 0.07, 1)),
  };
}
