import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, tieAt } from '../craft/shapes';
import type { Puppet } from './puppet';

/** A knitted ball with a ring cut from corrugated card. */
export function createPlanet(craft: Craft): Puppet {
  const body = new THREE.Group(), tilted = new THREE.Group();
  tilted.add(new THREE.Mesh(new THREE.SphereGeometry(0.66, 128, 80), craft.knit()));
  const band = new THREE.Shape().absarc(0, 0, 1.2, 0, Math.PI * 2);
  band.holes.push(new THREE.Path().absarc(0, 0, 0.88, 0, Math.PI * 2, true));
  const card = new THREE.ExtrudeGeometry(band, { depth: 0.05, bevelEnabled: false, curveSegments: 72 }).translate(0, 0, -0.025).rotateX(Math.PI / 2);
  tilted.add(new THREE.Mesh(card, craft.ring()));
  tilted.rotation.set(0.36, 0, 0.3);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), craft.brass());
  cap.position.y = 0.67;
  body.add(tilted, cap);
  castShadows(body);
  return {
    body, ties: [tieAt(body, 0, 0.7, 0)],
    heft: 1.5, spin: 1.5, sway: { x: 0.08, y: 0.05, turn: 0.16, nod: 0.02, roll: 0.04 },
    play: (t) => { tilted.children[0]!.rotation.y = t * 0.05; },
  };
}
