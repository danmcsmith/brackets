import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, sheet, tieAt, turnedAlongX } from '../craft/shapes';
import { runningStitch } from '../craft/stitches';
import type { Puppet } from './puppet';

/** One felt bird with hinged wings. Its beak points along +x. */
function sew(craft: Craft, colour: string, wingColour: string, beat: number) {
  const bird = new THREE.Group();
  const shape = turnedAlongX([[-0.52, 0], [-0.46, 0.05], [-0.28, 0.13], [-0.02, 0.205], [0.16, 0.2], [0.3, 0.165], [0.4, 0.15], [0.49, 0.09], [0.52, 0]]);
  const at = shape.attributes.position as THREE.BufferAttribute;
  // Lift the head and the tail a little.
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    at.setY(i, at.getY(i) + 0.09 * THREE.MathUtils.smoothstep(x, 0.05, 0.4) + 0.06 * THREE.MathUtils.smoothstep(-x, 0.1, 0.5));
  }
  shape.computeVertexNormals();
  const body = new THREE.Mesh(shape);
  craft.dressFelt(body, colour);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.17, 12).rotateZ(-Math.PI / 2), craft.paint('#d9962e'));
  beak.position.set(0.58, 0.085, 0);
  const eye = new THREE.SphereGeometry(0.03, 14, 10), jet = craft.button('#120d14');
  for (const side of [1, -1]) {
    const bead = new THREE.Mesh(eye, jet);
    bead.position.set(0.41, 0.145, side * 0.122);
    bird.add(bead);
  }

  const fork = new THREE.Shape([[0, 0.035], [-0.3, 0.12], [-0.23, 0], [-0.3, -0.12], [0, -0.035]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tail = new THREE.Mesh(sheet(fork, 0.035));
  craft.dressFelt(tail, wingColour);
  tail.position.set(-0.45, 0.06, 0);
  tail.rotation.set(0.9, 0, -0.12);

  const leaf = new THREE.Shape();
  leaf.moveTo(0.16, 0).bezierCurveTo(0.17, 0.26, 0.04, 0.52, -0.2, 0.7).bezierCurveTo(-0.25, 0.45, -0.22, 0.2, -0.13, 0).lineTo(0.16, 0);
  const edge = leaf.getSpacedPoints(30).slice(0, -1).map((p) => {
    const middle = new THREE.Vector2(-0.04, 0.3);
    return new THREE.Vector3(middle.x + (p.x - middle.x) * 0.76, middle.y + (p.y - middle.y) * 0.84, 0.024);
  });
  const thread = craft.thread('#a8623c'), brass = craft.brass();
  const hinges = [1, -1].map((side) => {
    const wing = new THREE.Mesh(sheet(leaf, 0.036));
    craft.dressFelt(wing, wingColour);
    for (const face of [1, -1]) {
      const sewn = runningStitch(edge, thread, { length: 0.055, gap: 0.035, thick: 0.007, seed: 3 });
      sewn.scale.z = face;
      wing.add(sewn);
    }
    wing.rotation.x = Math.PI / 2;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), brass);
    const hinge = new THREE.Group();
    hinge.add(wing, pin);
    const shoulder = new THREE.Group();
    shoulder.scale.z = side;
    shoulder.position.set(0.05, 0.11, side * 0.15);
    shoulder.add(hinge);
    bird.add(shoulder);
    return hinge;
  });
  bird.add(body, beak, tail);
  castShadows(bird);
  const ties = [tieAt(bird, 0.08, 0.235, 0), ...hinges.map((h) => tieAt(h, -0.14, 0.02, 0.6))];
  return {
    bird, ties,
    /** A few slow beats, then a glide. */
    flap(t: number) {
      const effort = 0.32 + 0.3 * Math.sin(t * 0.31 + beat * 5);
      const angle = 0.3 + Math.sin(t * 2.9 + beat) * effort;
      hinges.forEach((h) => (h.rotation.x = -angle));
    },
  };
}

type Coat = [body: string, wing: string];

/** Birds that keep together. Each flies at its own beat. */
export function createBirds(craft: Craft, coats: Coat[], places: [x: number, y: number, z: number, size: number][] = [[0, 0, 0, 1]]): Puppet {
  const body = new THREE.Group();
  const birds = coats.map(([coat, wing], i) => {
    const one = sew(craft, coat, wing, i * 2.1 + coat.charCodeAt(2));
    const [x, y, z, size] = places[i]!;
    one.bird.position.set(x, y, z);
    one.bird.scale.setScalar(size);
    body.add(one.bird);
    return { ...one, y };
  });
  return {
    body, ties: birds.flatMap((b) => b.ties),
    heft: 0.55, spin: 0.8, sway: { x: 0.17, y: 0.1, turn: 0.12, nod: 0.03, roll: 0.05 },
    rest: { turn: 0.42, nod: 0.24, roll: 0.06 },
    play(t) {
      birds.forEach((b, i) => {
        b.flap(t);
        b.bird.position.y = b.y + Math.sin(t * (0.6 + i * 0.13) + i * 2) * 0.06;
      });
    },
  };
}
