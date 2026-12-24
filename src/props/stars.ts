import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows, tieAt } from '../craft/shapes';
import { loadModel } from './model';
import { Bob } from '../play/bob';
import type { Loose, Puppet } from './puppet';

type Kind = 'gold' | 'silver' | 'button';
/** x is a share of the stage's width. On a narrow stage, none hangs lower than the word. */
type Spot = [x: number, y: number, z: number, size: number];
const STARS: [Kind, wide: Spot, narrow: Spot | undefined][] = [
  ['gold', [0.055, 3.4, 0, 1], [0.03, 3.65, 0, 0.75]],
  ['gold', [-0.482, 1.25, -0.4, 0.75], [-0.42, 1.45, -0.4, 0.55]],
  ['silver', [-0.185, 3.35, -1.9, 0.6], [0.44, 3.5, -1.9, 0.5]],
  ['button', [-0.13, 2.2, -0.3, 0.8], undefined],
  ['gold', [0.135, 1.95, -0.6, 0.62], [0.43, 1.35, -0.6, 0.5]],
  ['silver', [0.215, 3.2, -0.2, 0.7], undefined],
  ['button', [0.488, 2.7, -1.9, 0.75], undefined],
  ['gold', [0.462, -1.5, -0.3, 0.72], undefined],
  ['button', [-0.36, -3.1, -0.5, 0.85], undefined],
];

/** Foil stars and spare buttons, each on its own string. */
export async function createStars(craft: Craft): Promise<Puppet> {
  // The same button as the rocket's window.
  const { part } = await loadModel('rocket');
  const button = part('porthole').geometry;

  // Folded along its points, like a paper star.
  const corners: number[] = [];
  const tip = (i: number) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.115 : 0.27;
    return [Math.cos(a) * r, Math.sin(a) * r, 0];
  };
  for (let i = 0; i < 10; i++) corners.push(...tip(i), ...tip(i + 1), 0, 0, 0.075, ...tip(i + 1), ...tip(i), 0, 0, -0.075);
  const folded = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  folded.computeVertexNormals();

  const materials = { gold: craft.foil('#f0c25a'), silver: craft.foil('#dfe6f5'), button: craft.button('#efe6d2') };
  const body = new THREE.Group();
  const stars = STARS.map(([kind, wide, narrow], i) => {
    const star = new THREE.Group(), thing = new THREE.Mesh(kind === 'button' ? button : folded, materials[kind]);
    if (kind === 'button') thing.rotation.x = Math.PI / 2;
    star.add(thing);
    const tie = tieAt(star, 0, kind === 'button' ? 0.17 : 0.26, 0);
    body.add(star);
    const loose: Loose = { object: star, tie, bob: new Bob(0.45, 3), size: 1, glow: 0 };
    return { star, tie, wide, narrow, loose, x: 0, y: 0, lean: kind === 'button' ? 0 : Math.sin(i * 2.4) * 0.16 };
  });
  castShadows(body);
  return {
    body, ties: stars.map((s) => s.tie), loose: stars.map((s) => s.loose),
    sway: { x: 0, y: 0, turn: 0, nod: 0, roll: 0 },
    arrange(width, wide) {
      for (const s of stars) {
        const spot = wide ? s.wide : s.narrow;
        s.star.visible = s.tie.visible = !!spot;
        if (!spot) continue;
        s.y = spot[1];
        s.x = spot[0] * width * (1 - spot[2] * 0.04);
        s.star.position.z = spot[2];
        s.loose.size = spot[3];
      }
    },
    // Slow turns, so that the foil glints now and then.
    play(t) {
      stars.forEach((s, i) => {
        s.star.rotation.z = s.lean;
        s.star.position.x = s.x;
        s.star.rotation.y = Math.sin(t * (0.23 + i * 0.031) + i * 1.9) * 0.7;
        s.star.position.y = s.y + Math.sin(t * (0.3 + i * 0.027) + i) * 0.04;
      });
    },
  };
}
