import * as THREE from 'three';
import type { Craft } from '../craft/materials';
import { castShadows } from '../craft/shapes';
import { Dents } from '../craft/dents';
import { runningStitch } from '../craft/stitches';
import type { Look } from './sky';

const HALF = 20; // the hills reach this far each way, past the edge of even a very wide window

type Profile = (x: number) => number;
const HILLS: { z: number; top: Profile; card: boolean }[] = [
  { z: -1.9, card: true, top: (x) => -2.42 + 0.42 * Math.cos(x * 0.68 - 0.2) + 0.12 * Math.sin(x * 1.31 + 1) },
  { z: -1.15, card: false, top: (x) => -2.98 + 0.34 * Math.sin(x * 0.61 - 2.2) + 0.16 * Math.sin(x * 0.27 + 0.4) },
  { z: -0.35, card: true, top: (x) => -3.72 + 0.2 * Math.sin(x * 0.8 + 2.2) + 0.09 * Math.sin(x * 0.43) },
];

/** A thick sheet with a round top edge. `reach` is how far down its face goes. */
function hillShape(top: Profile, thick: number, reach: number) {
  const across = 320, r = thick / 2, positions: number[] = [], normals: number[] = [], index: number[] = [];
  const rows: [number, number, number][] = [[-reach, r, 0], [-reach * 0.25, r, 0], [-0.05, r, 0]];
  for (let i = 0; i <= 8; i++) rows.push([-r + r * Math.sin((i / 8) * Math.PI), r * Math.cos((i / 8) * Math.PI), Math.sin((i / 8) * Math.PI)]);
  for (let i = 0; i <= across; i++) {
    const x = -HALF + (i / across) * HALF * 2, h = top(x), slope = (top(x + 0.01) - top(x - 0.01)) / 0.02;
    for (const [y, z, up] of rows) {
      positions.push(x, h + y, z);
      const n = new THREE.Vector3(-slope * up, up, z / r).normalize();
      normals.push(n.x, n.y, n.z);
    }
  }
  const n = rows.length;
  for (let i = 0; i < across; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return shape.setIndex(index);
}

/** Felt hills with card behind them, and trees that fold flat like a page in a pop-up book. */
export function createLand(craft: Craft) {
  const group = new THREE.Group();
  const soft: { mesh: THREE.Mesh; dents: Dents }[] = [];
  const dyes: ((c: THREE.Color) => void)[] = [];
  for (const { z, top, card } of HILLS) {
    const dents = new Dents(0.34, 0.16);
    const hill = new THREE.Mesh(hillShape(top, 0.13, 4));
    dyes.push(craft.dressFelt(hill, '#ffffff', { pile: hillShape(top, 0.13, 0.12), dents }));
    soft.push({ mesh: hill, dents });
    const line = Array.from({ length: 161 }, (_, i) => {
      const x = -HALF + (i / 160) * HALF * 2;
      return new THREE.Vector3(x, top(x) - 0.2, 0.072);
    });
    hill.add(runningStitch(line, craft.thread('#f3e6cc'), { length: 0.13, gap: 0.085, thick: 0.013, closed: false, seed: 7 }));
    hill.position.z = z;
    group.add(hill);
    if (card) {
      const back = new THREE.Mesh(hillShape((x) => top(x) + 0.085, 0.09, 1), craft.kraft());
      back.position.z = z - 0.12;
      group.add(back);
    }
  }

  const wood = craft.bareWood(), thread = craft.thread('#f3e6cc');
  const treeDyes: ((c: THREE.Color) => void)[] = [];
  const cone = () => {
    const tree = new THREE.Group();
    const felt = new THREE.Mesh(new THREE.LatheGeometry(
      new THREE.SplineCurve([[0, 1.42], [0.05, 1.38], [0.26, 0.86], [0.44, 0.4], [0.47, 0.31], [0.4, 0.28], [0, 0.3]].map(([r, y]) => new THREE.Vector2(r, y))).getPoints(36).reverse()
        .map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y)), 40));
    treeDyes.push(craft.dressFelt(felt, '#ffffff'));
    felt.add(runningStitch(Array.from({ length: 40 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 0.437, 0.45, Math.sin(a) * 0.437);
    }), thread, { length: 0.075, gap: 0.05, thick: 0.01 }));
    tree.add(felt);
    return tree;
  };
  const pompom = () => {
    const tree = new THREE.Group();
    const wool = new THREE.Mesh(new THREE.SphereGeometry(0.44, 72, 48));
    treeDyes.push(craft.dressFelt(wool, '#ffffff', { fur: 0.05 }));
    wool.position.y = 0.95;
    wool.scale.y = 1.12;
    tree.add(wool);
    return tree;
  };
  const trees = ([[cone, -1, 0.9], [pompom, 0, 1.02], [cone, 0.93, 0.72]] as const).map(([make, x, size]) => {
    const tree = make();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.67, 12).translate(0, 0.215, 0), wood);
    tree.add(trunk);
    tree.scale.setScalar(size);
    group.add(tree);
    return { tree, side: x };
  });
  castShadows(group);

  let scale = 1, raised = 0;
  const c = new THREE.Color(), dye = (rgb: [number, number, number]) => c.setRGB(...rgb, THREE.SRGBColorSpace);
  return {
    group, soft,
    resize(width: number, wide: boolean) {
      scale = wide ? 1 : 0.72;
      raised = wide ? 0 : 0.35;
      const w = Math.min(width, 18) / scale, gap = Math.max(0.068 * w, 0.64), middle = Math.min(0.355 * w, w / 2 - 0.95);
      for (const { tree, side } of trees) {
        const at = middle + side * gap;
        tree.userData.foot = HILLS[1]!.top(at) - 0.12;
        tree.position.set(at, 0, HILLS[1]!.z - 0.2);
      }
    },
    update({ land }: Look, t: number) {
      const rise = THREE.MathUtils.smoothstep(land.rise, 0, 1);
      group.visible = rise > 0.001;
      group.scale.set(scale, scale, 1);
      // The bottom edge of the hills stays below the window at every size.
      group.position.y = -4.5 * (1 - scale) + raised - land.lower * scale - (1 - rise) * 3.4;
      [land.back, land.middle, land.front].forEach((rgb, i) => dyes[i]!(dye(rgb)));
      treeDyes.forEach((d) => d(dye(land.tree)));
      trees.forEach(({ tree }, i) => {
        const up = THREE.MathUtils.smoothstep(land.trees * 1.5 - i * 0.2, 0, 1);
        tree.visible = up > 0.001;
        // Folding, it also drops behind the hill it stands on.
        tree.position.y = tree.userData.foot - (1 - up) * 0.75;
        tree.rotation.set((1 - up) * -1.75, 0, Math.sin(t * (0.5 + i * 0.09) + i * 2) * 0.018);
      });
    },
  };
}
