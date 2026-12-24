import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, sheet, tieAt } from '../craft/shapes';
import type { Puppet } from './puppet';

/** A paper kite on two wooden spars, with a tail of paper bows. */
export function createKite(craft: Craft): Puppet {
  const body = new THREE.Group();
  const top = [0, 0.62], right = [0.45, 0.14], foot = [0, -0.72], left = [-0.45, 0.14], cross = [0, 0.14];
  for (const [colour, corners] of [
    ['#d8483a', [top, right, cross]], ['#f1dfb8', [right, foot, cross]], ['#3f8791', [foot, left, cross]], ['#e2a93a', [left, top, cross]],
  ] as const) {
    const panel = new THREE.Mesh(sheet(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))), 0.014, 0.004), craft.paper(colour));
    body.add(panel);
  }
  const wood = craft.bareWood();
  const spar = (length: number, y: number, flat: boolean) => {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, length, 8), wood);
    stick.position.set(0, y, 0.024);
    if (flat) stick.rotation.z = Math.PI / 2;
    body.add(stick);
  };
  spar(1.4, -0.05, false);
  spar(0.94, 0.14, true);

  const links: THREE.Group[] = [];
  const line = new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6).translate(0, -0.1, 0), cotton = craft.thread('#f1e6d0');
  const bow = sheet(new THREE.Shape([[0, 0.015], [0.1, 0.06], [0.1, -0.06], [0, -0.015], [-0.1, -0.06], [-0.1, 0.06]].map(([x, y]) => new THREE.Vector2(x, y))), 0.012, 0.003);
  let hold: THREE.Object3D = body;
  for (const colour of ['#d8483a', '#e2a93a', '#3f8791', '#f1dfb8', '#d8483a']) {
    const link = new THREE.Group(), knot = new THREE.Mesh(bow, craft.paper(colour));
    link.position.y = hold === body ? -0.72 : -0.2;
    knot.position.y = -0.2;
    link.add(new THREE.Mesh(line, cotton), knot);
    hold.add(link);
    links.push(link);
    hold = link;
  }
  castShadows(body);
  return {
    body, ties: [tieAt(body, 0, 0.6, 0.03), tieAt(body, 0.42, 0.14, 0.03)],
    heft: 0.6, spin: 1.2, sway: { x: 0.22, y: 0.12, turn: 0.2, nod: 0.06, roll: 0.1 }, rest: { turn: 0.3, nod: -0.05, roll: 0.42 },
    play(t) {
      links.forEach((l, i) => (l.rotation.z = -0.12 + Math.sin(t * 1.3 - i * 0.9) * 0.2));
    },
  };
}
