import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { runningStitch } from '../craft/stitches';
import type { Puppet } from './puppet';

// A stuffed cloud, shaped in code: soft lobes that melt together, pinched where the two halves are sewn.
const LOBES: [x: number, y: number, z: number, r: number][] = [
  [-1.12, -0.16, 0, 0.36], [-0.62, 0.2, 0, 0.47], [0.04, 0.46, 0, 0.55], [0.7, 0.2, 0, 0.46],
  [1.16, -0.17, 0, 0.34], [-0.34, -0.1, 0.16, 0.44], [0.38, -0.12, 0.16, 0.44],
];
const MELT = 15; // higher keeps the lobes more separate

function distance(p: THREE.Vector3) {
  let sum = 0;
  for (const [x, y, z, r] of LOBES) sum += Math.exp(-MELT * (Math.hypot(p.x - x, p.y - y, (p.z - z) * 1.18) - r));
  let d = -Math.log(sum) / MELT;
  d = Math.log(Math.exp(9 * d) + Math.exp(9 * (-0.46 - p.y))) / 9; // a softly flattened base
  return d + 0.075 * Math.exp(-((p.z / 0.055) ** 2)); // the seam
}

/** Walks from outside toward the cloud's spine until it meets the surface. */
function surface(out: THREE.Vector3, direction: THREE.Vector3) {
  const spine = new THREE.Vector3(THREE.MathUtils.clamp(direction.x * 1.25, -0.95, 0.95), 0, 0);
  let t = 2.6;
  for (let i = 0; i < 60 && t > 0; i++) {
    out.copy(spine).addScaledVector(direction, t);
    const d = distance(out);
    if (d < 0.0015) break;
    t -= d * 0.7;
  }
  return out;
}

export function createCloud(craft: Craft, detail: number): Puppet {
  const shape = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.6));
  const at = shape.attributes.position as THREE.BufferAttribute, normal = shape.attributes.normal as THREE.BufferAttribute;
  const p = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), e = 0.012;
  for (let i = 0; i < at.count; i++) {
    surface(p, d.fromBufferAttribute(at, i).normalize());
    at.setXYZ(i, p.x, p.y, p.z);
    const slope = (x: number, y: number, z: number) =>
      distance(n.set(p.x + x, p.y + y, p.z + z)) - distance(n.set(p.x - x, p.y - y, p.z - z));
    const nx = slope(e, 0, 0), ny = slope(0, e, 0), nz = slope(0, 0, e);
    n.set(nx, ny, nz).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  const cloud = new THREE.Mesh(shape);
  cloud.castShadow = cloud.receiveShadow = true;
  craft.dressWool(cloud, '#dcd8d2');

  const body = new THREE.Group();
  body.add(cloud);

  // One line of big stitches round the front, holding the stuffing in.
  const thread = craft.thread('#b08d5e');
  const seam = Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2;
    return surface(new THREE.Vector3(), d.set(Math.cos(a), Math.sin(a), 0.62).normalize()).clone().addScaledVector(d, 0.05);
  });
  body.add(runningStitch(seam, thread, { length: 0.13, gap: 0.085, thick: 0.018, seed: 5 }));

  const ties = [-0.55, 0.68].map((x) => {
    const tie = new THREE.Object3D();
    let y = 1.6;
    while (y > 0 && distance(p.set(x, y, 0)) > 0) y -= 0.01;
    tie.position.set(x, y + 0.03, 0);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), craft.brass());
    bead.castShadow = true;
    tie.add(bead);
    body.add(tie);
    return tie;
  });
  return {
    body, ties, sway: { x: 0.16, y: 0.07, turn: 0.09, nod: 0, roll: 0.022 }, rest: { turn: 0.12, nod: 0, roll: 0 },
  };
}
