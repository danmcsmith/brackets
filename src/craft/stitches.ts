import * as THREE from 'three';
import { random } from './textures';

/** A running stitch along a closed line of points: short threads, each a little uneven, as if sewn by hand. */
export function runningStitch(
  line: THREE.Vector3[], material: THREE.Material, { length = 0.075, gap = 0.05, thick = 0.011, seed = 1, closed = true } = {},
) {
  const curve = new THREE.CatmullRomCurve3(line, closed, 'centripetal');
  curve.arcLengthDivisions = line.length * 12;
  const count = Math.max(1, Math.round(curve.getLength() / (length + gap)));
  const stitches = new THREE.InstancedMesh(new THREE.CapsuleGeometry(thick, length - thick, 3, 6), material, count);
  const r = random(seed), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count, way = curve.getTangentAt(u);
    way.x += (r() - 0.5) * 0.2; way.y += (r() - 0.5) * 0.1; way.z += (r() - 0.5) * 0.2;
    q.setFromUnitVectors(up, way.normalize());
    stitches.setMatrixAt(i, m.compose(curve.getPointAt(u), q, new THREE.Vector3(1, 0.85 + r() * 0.3, 1)));
  }
  stitches.castShadow = stitches.receiveShadow = true;
  return stitches;
}

/** The outline of a panel with round corners, flat in x and z at height y. */
export function panelOutline(chord: number, span: number, corner: number, inset: number, y: number) {
  const w = chord / 2 - inset, l = span / 2 - inset, r = Math.max(0.01, corner - inset), points: THREE.Vector3[] = [];
  for (const [sx, sz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const) {
    for (let i = 0; i <= 5; i++) {
      const a = (from + i / 5) * (Math.PI / 2);
      points.push(new THREE.Vector3(sx * (w - r) + Math.cos(a) * r, y, sz * (l - r) + Math.sin(a) * r));
    }
  }
  return points;
}
