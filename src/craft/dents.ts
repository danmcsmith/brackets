import * as THREE from 'three';

export const SPOTS = 12;

interface Spot { depth: number; speed: number; goal: number; brushed: number; age: number; held: boolean }

/** Where a soft surface has been pressed or stroked, in the surface's own coordinates. The shader does the bending. */
export class Dents {
  /** xyz: where. w: how deep. */
  readonly at = Array.from({ length: SPOTS }, () => new THREE.Vector4());
  /** xyz: which way the nap was brushed. w: how much. */
  readonly way = Array.from({ length: SPOTS }, () => new THREE.Vector4());
  /** Zero while nothing is dented, so that an untouched surface costs nothing. */
  readonly touched = { value: 0 };
  private readonly spots: Spot[] = this.at.map(() => ({ depth: 0, speed: 0, goal: 0, brushed: 0, age: 99, held: false }));

  constructor(readonly radius: number, readonly deep: number) {}

  private next() {
    // The faintest mark makes way for a new one.
    const worth = (s: Spot) => (s.held ? 9 : 0) + s.depth / this.deep + s.brushed * 0.5;
    return this.spots.reduce((best, s, i) => (worth(s) < worth(this.spots[best]!) ? i : best), 0);
  }

  /** Presses a thumb in. Call the answer to take it away again. */
  press(point: THREE.Vector3) {
    const i = this.next(), s = this.spots[i]!;
    this.at[i]!.set(point.x, point.y, point.z, 0);
    this.way[i]!.set(0, 0, 0, 0);
    Object.assign(s, { depth: 0, speed: 0, goal: this.deep, brushed: 0, age: 99, held: true });
    return () => { s.held = false; s.goal = 0; };
  }

  /** Brushes the nap over, pressing only lightly. */
  stroke(point: THREE.Vector3, way: THREE.Vector3, press = 0) {
    const i = this.next(), s = this.spots[i]!;
    this.at[i]!.set(point.x, point.y, point.z, 0);
    this.way[i]!.set(way.x, way.y, way.z, 0);
    Object.assign(s, { depth: press * this.deep, speed: 0, goal: 0, brushed: 0, age: 0, held: false });
  }

  update(dt: number) {
    let any = 0;
    this.spots.forEach((s, i) => {
      // In quickly, out slowly, like stuffing.
      const f = s.held ? 18 : 2.6, steps = Math.ceil(dt * 60);
      for (let k = 0; k < steps; k++) {
        s.speed += (f * f * (s.goal - s.depth) - 2 * (s.held ? 0.9 : 0.8) * f * s.speed) * (dt / steps);
        s.depth += s.speed * (dt / steps);
      }
      s.age += dt;
      s.brushed = Math.min(1, s.age / 0.15) * (1 - THREE.MathUtils.smoothstep(s.age, 3.5, 6));
      if (!s.held && Math.abs(s.depth) < 1e-4 && Math.abs(s.speed) < 1e-3) s.depth = s.speed = 0;
      this.at[i]!.w = s.depth;
      this.way[i]!.w = s.brushed;
      any = Math.max(any, Math.abs(s.depth), s.brushed);
    });
    this.touched.value = any > 0 ? 1 : 0;
  }
}
