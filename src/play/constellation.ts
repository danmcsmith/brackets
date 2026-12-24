import * as THREE from 'three';
import type { Loose } from '../props/puppet';
import type { Stage } from '../scene/programme';

const LASTS = 60, STITCH = 0.13, GAP = 0.09, MOST = 90;
const BEHIND = -1.65; // the thread runs behind the moon, the planet and the rocket

interface Seam { a: Loose; b: Loose; age: number; mesh: THREE.InstancedMesh }

/** Tap one star, then another, and a thread is sewn between them. After a minute it comes undone. */
export class Constellation {
  readonly group = new THREE.Group();
  private readonly seams: Seam[] = [];
  private readonly shape = new THREE.CapsuleGeometry(0.014, STITCH - 0.014, 3, 6);
  private chosen: { star: Loose; age: number } | undefined;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly seen = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3(1, 1, 1);
  private readonly matrix = new THREE.Matrix4();

  constructor(private readonly thread: THREE.Material) {}

  tap(star: Loose) {
    star.bob.flick(5);
    const first = this.chosen?.star;
    if (first === star) { this.chosen = undefined; return; }
    this.chosen = { star, age: 0 };
    if (!first || this.seams.some(({ a, b, age }) => age < LASTS && ((a === first && b === star) || (a === star && b === first)))) return;
    const mesh = new THREE.InstancedMesh(this.shape, this.thread, MOST);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.group.add(mesh);
    this.seams.push({ a: first, b: star, age: 0, mesh });
  }

  /** `out` is false when the stars are leaving, or have left. */
  update(dt: number, out: boolean, camera: THREE.Camera, { width, word }: Stage) {
    if (this.chosen) {
      this.chosen.age += dt;
      if (this.chosen.age > 10 || !out || !this.chosen.star.object.visible) this.chosen = undefined;
    }
    for (let i = this.seams.length - 1; i >= 0; i--) {
      const seam = this.seams[i]!, { a, b, mesh } = seam;
      seam.age += dt;
      if (!out) seam.age = Math.max(seam.age, LASTS);
      a.object.getWorldPosition(this.from);
      b.object.getWorldPosition(this.to);
      const far = this.way.subVectors(this.to, this.from).length();
      this.way.divideScalar(far);
      // Start and stop at the stars' edges.
      const start = a.size * 0.27 + 0.05, room = far - start - b.size * 0.27 - 0.05;
      const count = Math.max(1, Math.min(MOST, Math.floor((room + GAP) / (STITCH + GAP)))), pitch = room / count;
      const quick = Math.max(14, count / 1.6); // stitches a second
      const last = Math.min(count, seam.age * quick), gone = (seam.age - LASTS) * quick * 1.4;
      if (gone > count || !a.object.visible || !b.object.visible) {
        mesh.removeFromParent();
        mesh.dispose();
        this.seams.splice(i, 1);
        continue;
      }
      this.turn.setFromUnitVectors(this.up, this.way);
      let n = 0;
      for (let k = Math.max(0, Math.floor(gone)); k < last; k++) {
        this.at.copy(this.from).addScaledVector(this.way, start + (k + 0.5) * pitch);
        // Away from its stars it drops back, along the line of sight, so that it still looks straight.
        const back = THREE.MathUtils.lerp(this.at.z, Math.min(this.at.z, BEHIND), THREE.MathUtils.smoothstep(Math.min(k, count - 1 - k), 0, 3));
        const eye = camera.position.z, further = (eye - back) / (eye - this.at.z);
        this.at.set(this.at.x * further, this.at.y * further, back);
        // The thread runs behind the cloth where the word is, so it never crosses a letter.
        this.seen.copy(this.at).project(camera);
        const x = this.seen.x * width / 2, y = this.seen.y * 4.5;
        if (Math.abs(x) < word.half + 0.12 && y < word.top + 0.12 && y > word.bottom - 0.12) continue;
        // The newest stitch is still being pulled through.
        this.size.y = Math.max(0.05, Math.min(1, last - k));
        mesh.setMatrixAt(n++, this.matrix.compose(this.at, this.turn, this.size));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** How awake a star is, from 0 to 1. */
  glow(star: Loose, before: number, dt: number) {
    return before + ((this.chosen?.star === star ? 1 : 0) - before) * (1 - Math.exp(-dt * 9));
  }
}
