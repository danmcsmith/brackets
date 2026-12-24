import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, tieAt } from '../craft/shapes';
import { runningStitch } from '../craft/stitches';
import { loadModel } from './model';
import type { Puppet } from './puppet';

const GORES = 10;

/** A stuffed felt balloon, sewn from ten panels in code. The basket was modelled in 3D Builds. */
export async function createBalloon(craft: Craft): Promise<Puppet> {
  const { scene: basket, part } = await loadModel('balloon');
  part('basket').material = craft.wicker();
  part('rim').material = craft.bareWood('#8a5a2e');

  // One smooth line from crown to mouth: a round top that eases into a cone.
  const profile = new THREE.CubicBezierCurve(new THREE.Vector2(0.2, -1.1), new THREE.Vector2(0.62, -0.5), new THREE.Vector2(0.9, -0.38), new THREE.Vector2(0.9, 0.1));
  const crown = new THREE.EllipseCurve(0, 0.1, 0.9, 0.9, 0, Math.PI / 2);
  const outline = (steps: number) => [...profile.getSpacedPoints(steps), ...crown.getSpacedPoints(steps).slice(1)];
  // Each panel swells between its seams.
  const swell = (a: number) => 1 - 0.075 * Math.abs(Math.cos((a * GORES) / 2)) ** 9;
  const shape = new THREE.LatheGeometry(outline(56).map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y)), GORES * 28);
  const at = shape.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const k = swell(Math.atan2(at.getZ(i), at.getX(i)) + Math.PI / GORES);
    at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k);
  }
  shape.computeVertexNormals();
  const envelope = new THREE.Mesh(shape);
  craft.dressFelt(envelope, '#f0e2c4', {
    paint: `
      float gore = mod(floor(atan(p.z, p.x) / 6.28318 * ${GORES}. + .5), 2.);
      base = mix(base, vec3(.64, .085, .05), gore);
      base = mix(base, vec3(.72, .40, .07), smoothstep(.008, -.008, abs(p.y - .06) - .11));`,
  });

  const thread = craft.thread('#7a4a2a');
  for (let g = 0; g < GORES; g++) {
    const a = ((g + 0.5) / GORES) * Math.PI * 2;
    const seam = outline(12).slice(0, -1).map((p) => new THREE.Vector3(Math.cos(a) * (p.x * 0.925 + 0.012), p.y, Math.sin(a) * (p.x * 0.925 + 0.012)));
    envelope.add(runningStitch(seam, thread, { length: 0.07, gap: 0.05, thick: 0.009, closed: false, seed: g }));
  }

  const body = new THREE.Group();
  basket.position.y = -1.92;
  body.add(envelope, basket);
  const rope = new THREE.CylinderGeometry(0.011, 0.011, 1, 10);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const from = new THREE.Vector3(x * 0.19, -1.56, z * 0.19), to = new THREE.Vector3(x * 0.15, -1.05, z * 0.15);
    const line = new THREE.Mesh(rope, thread);
    line.position.copy(from).add(to).multiplyScalar(0.5);
    line.scale.y = from.distanceTo(to);
    line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    body.add(line);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 28, 18), craft.brass());
  cap.position.y = 1.02;
  body.add(cap);
  castShadows(body);
  return {
    body, ties: [tieAt(body, 0, 1.06, 0)],
    heft: 1, spin: 1.2, sway: { x: 0.14, y: 0.12, turn: 0.4, nod: 0.02, roll: 0.035 }, rest: { turn: 0, nod: 0.1, roll: 0 },
    play: (t) => { basket.rotation.z = Math.sin(t * 0.7) * 0.03; },
  };
}
