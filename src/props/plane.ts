import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Craft } from '../craft/materials';
import { panelOutline, runningStitch } from '../craft/stitches';
import type { Puppet } from './puppet';

/** The propeller plane: modelled in 3D Builds, dressed here. Sizes match assets/models/plane/source. */
export async function createPlane(craft: Craft): Promise<Puppet> {
  const { scene } = await new GLTFLoader().loadAsync('/models/plane.glb');
  const part = (name: string) => {
    const found = scene.getObjectByName(name);
    if (!(found instanceof THREE.Mesh)) throw new Error(`plane.glb has no part "${name}"`);
    found.castShadow = found.receiveShadow = true;
    return found as THREE.Mesh;
  };

  const brass = craft.brass(), wood = craft.bareWood(), button = craft.button(), thread = craft.thread('#8c3b22');
  part('body').material = craft.paintedBody();
  part('nose').material = craft.cork();
  part('fin').material = craft.card();
  for (const name of ['strut_1', 'strut_2', 'strut_3', 'strut_4']) part(name).material = wood;
  for (const name of ['wheel_l', 'wheel_r']) part(name).material = button;
  for (const name of ['leg', 'propeller', 'eye_left', 'eye_right', 'eye_tail']) part(name).material = brass;

  for (const [name, chord, span, corner] of [
    ['wing_upper', 0.62, 2.68, 0.26], ['wing_lower', 0.54, 2.24, 0.227], ['tailplane', 0.34, 0.92, 0.143],
  ] as const) {
    const wing = part(name);
    craft.dressFelt(wing, '#dda93f');
    for (const y of [0.056, -0.056]) {
      wing.add(runningStitch(panelOutline(chord, span, corner, 0.075, y), thread, { seed: name.length }));
    }
  }

  const body = new THREE.Group();
  // The plane turns about a point near its middle, between the wings.
  scene.position.set(-0.1, -0.1, 0);
  body.add(scene);

  const ties = ['eye_left', 'eye_right', 'eye_tail'].map((name) => {
    const tie = new THREE.Object3D();
    tie.position.y = 0.085;
    part(name).add(tie);
    return tie;
  });

  const propeller = part('propeller'), rest = propeller.quaternion.clone(), turn = new THREE.Quaternion();
  const axle = new THREE.Vector3(0, 1, 0);
  return {
    body, ties,
    // A draught catches the propeller: it never quite stops, and never runs at one speed.
    play(t) {
      propeller.quaternion.copy(rest).multiply(turn.setFromAxisAngle(axle, t * 2.4 + Math.sin(t * 0.37) * 2.2));
    },
  };
}
