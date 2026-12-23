import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Craft } from '../craft/materials';
import { castShadows, cushion, cushionHeight, ring, sheet } from '../craft/shapes';
import { runningStitch } from '../craft/stitches';

/** The felt sun on its wooden stage arm. Its place comes from the real sun's height, so it isn't on strings. */
export function createSun(craft: Craft) {
  const group = new THREE.Group(), face = new THREE.Group();
  const disc = new THREE.Mesh(cushion(0.94, 0.24));
  const dyeDisc = craft.dressFelt(disc, '#f0b13c');
  disc.add(runningStitch(ring(0.77, cushionHeight(0.77, 0.94, 0.24) + 0.006, 60), craft.thread('#a8551f'), { length: 0.1, gap: 0.06, thick: 0.013 }));

  const ray = new THREE.Shape([[-0.2, 0.8], [0.2, 0.8], [0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y)));
  const rays = (from: number) => new THREE.Mesh(mergeGeometries(
    Array.from({ length: 6 }, (_, i) => sheet(ray, 0.07).rotateZ(((i * 2 + from) / 12) * Math.PI * 2)),
  ));
  const gold = rays(0), orange = rays(1);
  const dyeGold = craft.dressFelt(gold, '#f0b13c'), dyeOrange = craft.dressFelt(orange, '#e8763e');
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), craft.brass());
  pin.position.z = 0.24;
  face.add(disc, gold, orange, pin);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 8, 0.06).translate(0, -4, -0.14), craft.bareWood());
  group.add(arm, face);
  castShadows(group);

  const c = new THREE.Color();
  return {
    group,
    turn: (t: number) => { face.rotation.z = Math.sin(t * 0.11) * 0.07 + Math.sin(t * 0.047) * 0.05; },
    /** Yellow at sunrise, orange at sunset. */
    dye(morning: number) {
      dyeDisc(c.set('#f59a35').lerp(new THREE.Color('#f3bd4c'), morning));
      dyeGold(c.set('#f7a63c').lerp(new THREE.Color('#f3bd4c'), morning));
      dyeOrange(c.set('#e0532c').lerp(new THREE.Color('#ee9560'), morning));
    },
  };
}
