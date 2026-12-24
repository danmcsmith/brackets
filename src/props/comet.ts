import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, tieAt } from '../craft/shapes';
import type { Puppet } from './puppet';

/** A ball of wool with a tail of felt ribbons. It flies along +x. */
export function createComet(craft: Craft): Puppet {
  const body = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 64, 44));
  craft.dressWool(ball, '#f0c868');
  body.add(ball);
  const ribbons = ['#f1e2c0', '#e2973c', '#c9d6e8', '#cf5a3c'].map((colour, i) => {
    const length = 1.5 + (i % 2) * 0.3, shape = new THREE.BoxGeometry(length, 0.07, 0.02, 48, 1, 1).translate(-length / 2, 0, 0);
    const at = shape.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < at.count; k++) {
      const x = -at.getX(k);
      at.setY(k, at.getY(k) + Math.sin(x * 3.6 + i) * 0.07 * x);
      at.setZ(k, at.getZ(k) + Math.sin(x * 4.4 + i * 2) * 0.08 * x);
    }
    shape.computeVertexNormals();
    const ribbon = new THREE.Mesh(shape);
    craft.dressFelt(ribbon, colour);
    ribbon.position.set(-0.17, 0.13 - i * 0.085, (i % 2) * 0.08 - 0.04);
    body.add(ribbon);
    return ribbon;
  });
  castShadows(body);
  return {
    body, ties: [tieAt(body, 0, 0.27, 0), tieAt(ribbons[0]!, -0.8, 0.03, 0)],
    heft: 0.6, spin: 1, sway: { x: 0, y: 0.08, turn: 0.1, nod: 0.04, roll: 0.04 }, rest: { turn: 0.2, nod: 0.1, roll: -0.1 },
    play: (t) => ribbons.forEach((r, i) => (r.rotation.z = 0.14 - i * 0.07 + Math.sin(t * 0.9 + i * 1.3) * 0.05)),
  };
}
