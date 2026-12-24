import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, cushion, cushionHeight, ring, tieAt } from '../craft/shapes';
import { runningStitch } from '../craft/stitches';
import { Dents } from '../craft/dents';
import type { Puppet } from './puppet';

const R = 1.05, THICK = 0.42;

/** A stuffed moon, with craters patched on by hand. */
export function createMoon(craft: Craft): Puppet {
  const body = new THREE.Group(), moon = new THREE.Mesh(cushion(R, THICK));
  const dents = new Dents(0.3, 0.17);
  craft.dressFelt(moon, '#f4dfa6', { dents });
  body.add(moon);
  const over = (x: number, y: number) => cushionHeight(Math.hypot(x, y), R, THICK);
  const brown = craft.thread('#a08a5c');
  moon.add(runningStitch(ring(0.93, over(0.93, 0) + 0.006, 64), brown, { length: 0.09, gap: 0.055, thick: 0.011 }));
  for (const [x, y, r, colour] of [[-0.38, 0.26, 0.25, '#d3c293'], [0.4, -0.27, 0.23, '#c9b684'], [-0.22, -0.52, 0.13, '#d3c293'], [0.3, 0.5, 0.1, '#cdbb8b']] as const) {
    const shape = new THREE.RingGeometry(0.0001, r, 40, 6), at = shape.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) {
      const wobble = 1 + 0.07 * Math.sin(Math.atan2(at.getY(i), at.getX(i)) * 3 + x * 9);
      const px = x + at.getX(i) * wobble, py = y + at.getY(i) * wobble;
      at.setXYZ(i, px, py, over(px, py) + 0.016);
    }
    shape.computeVertexNormals();
    const patch = new THREE.Mesh(shape);
    craft.dressFelt(patch, colour, { dents });
    const line = ring(r * 0.8, 0, 40, x, y).map((p) => p.setZ(over(p.x, p.y) + 0.024));
    patch.add(runningStitch(line, craft.thread('#7d6840'), { length: r * 0.24, gap: r * 0.16, thick: 0.009 }));
    body.add(patch);
  }
  castShadows(body);
  const ties = [-0.46, 0.4].map((x) => tieAt(body, x, Math.sqrt(R * R - x * x) - 0.03, 0));
  return { body, ties, dents, heft: 1.9, spin: 0.5, sway: { x: 0.06, y: 0.05, turn: 0.12, nod: 0, roll: 0.03 }, rest: { turn: -0.1, nod: 0, roll: 0.05 } };
}
