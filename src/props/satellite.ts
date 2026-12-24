import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { tieAt } from '../craft/shapes';
import { loadModel } from './model';
import type { Puppet } from './puppet';

/** A card box with foil wings. Modelled in 3D Builds. */
export async function createSatellite(craft: Craft): Promise<Puppet> {
  const { scene, part } = await loadModel('satellite');
  const brass = craft.brass();
  part('box').material = craft.kraft();
  for (const name of ['rod', 'dish', 'eye_l', 'eye_r']) part(name).material = brass;
  for (const name of ['panel_l', 'panel_r']) part(name).material = craft.panel();
  part('bead').material = craft.paint('#cf3d2f');
  const body = new THREE.Group();
  body.add(scene);
  return {
    body, ties: ['eye_l', 'eye_r'].map((name) => tieAt(part(name), 0, 0.085, 0)),
    heft: 0.8, spin: 2, sway: { x: 0.1, y: 0.07, turn: 0.22, nod: 0.06, roll: 0.05 }, rest: { turn: -0.3, nod: 0.12, roll: 0.14 },
  };
}
