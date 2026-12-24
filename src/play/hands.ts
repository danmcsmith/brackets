import * as THREE from 'three';
import type { Dents } from '../craft/dents';
import type { Loose } from '../props/puppet';
import type { StageManager } from '../scene/manager';
import type { Stage } from '../scene/programme';
import type { Bob } from './bob';
import type { Constellation } from './constellation';

/** A soft surface that can be pressed. */
export interface Soft { mesh: THREE.Mesh; dents: Dents }

interface Touch { bob?: Bob; star?: Loose; soft?: Soft; point: THREE.Vector3; middle: number }
interface Hand extends Touch {
  x: number; y: number; since: number; moved: boolean;
  lift?: () => void;
  /** Where the last brush stroke was, on the soft surface. */
  brushed?: THREE.Vector3;
}

/** Lets visitors tug the puppets, press the felt and join the stars. */
export class Hands {
  private readonly hands = new Map<number, Hand>();
  private readonly ray = new THREE.Raycaster();
  private readonly spot = new THREE.Vector2();
  private hover: { x: number; y: number } | undefined;
  private stroked: { soft: Soft; point: THREE.Vector3 } | undefined;
  private open = false;

  constructor(
    private readonly canvas: HTMLCanvasElement, private readonly camera: THREE.PerspectiveCamera, private readonly manager: StageManager,
    private readonly hills: Soft[], private readonly constellation: Constellation, private readonly stage: () => Stage,
  ) {
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e, true));
    canvas.addEventListener('pointercancel', (e) => this.up(e, false));
    canvas.addEventListener('pointerleave', () => (this.hover = undefined));
  }

  /** Off while the page holds still for people who asked for less motion. */
  allow(yes: boolean) {
    this.open = yes;
    if (yes) return;
    for (const hand of this.hands.values()) this.drop(hand);
    this.hands.clear();
    this.canvas.style.cursor = '';
  }

  private aim(x: number, y: number) {
    const box = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(this.spot.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera);
  }

  /** What is under this point of the window. Stars are small, so near enough will do. */
  private find(x: number, y: number, reach: number): Touch | undefined {
    const box = this.canvas.getBoundingClientRect(), v = new THREE.Vector3();
    let star: Loose | undefined, near = reach;
    for (const loose of this.manager.loose()) {
      loose.object.getWorldPosition(v).project(this.camera);
      const d = Math.hypot(box.left + ((v.x + 1) / 2) * box.width - x, box.top + ((1 - v.y) / 2) * box.height - y);
      if (d < near) { near = d; star = loose; }
    }
    this.aim(x, y);
    const props = this.manager.solid(), hits = this.ray.intersectObjects([...props.keys(), ...this.hills.map((h) => h.mesh)], false);
    const hit = hits.find(({ object }) => {
      for (let o: THREE.Object3D | null = object; o; o = o.parent) if (!o.visible) return false;
      return true;
    });
    if (star && (!hit || near < reach * 0.6)) return { star, bob: star.bob, point: star.object.getWorldPosition(new THREE.Vector3()), middle: 0 };
    if (!hit) return undefined;
    const hill = this.hills.find((h) => h.mesh === hit.object);
    if (hill) return { soft: hill, point: hit.point, middle: 0 };
    const { bob, body, soft } = props.get(hit.object as THREE.Mesh)!;
    return { bob, point: hit.point, middle: hit.point.x - body.position.x, ...(soft && { soft: { mesh: hit.object as THREE.Mesh, dents: soft } }) };
  }

  private down(e: PointerEvent) {
    if (!this.open || e.button !== 0) return;
    const touch = this.find(e.clientX, e.clientY, e.pointerType === 'mouse' ? 24 : 34);
    if (!touch) return;
    const hand: Hand = { ...touch, x: e.clientX, y: e.clientY, since: e.timeStamp, moved: false };
    if (touch.soft) {
      const local = touch.soft.mesh.worldToLocal(touch.point.clone());
      hand.lift = touch.soft.dents.press(local);
      hand.brushed = local;
    }
    this.hands.set(e.pointerId, hand);
    this.canvas.setPointerCapture(e.pointerId);
    this.canvas.style.cursor = touch.bob ? 'grabbing' : '';
  }

  private move(e: PointerEvent) {
    if (!this.open) return;
    const hand = this.hands.get(e.pointerId);
    if (!hand) {
      if (e.pointerType === 'mouse') this.hover = { x: e.clientX, y: e.clientY };
      return;
    }
    const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
    if (Math.hypot(dx, dy) > 7) hand.moved = true;
    if (!hand.moved) return;
    if (hand.bob) {
      const unit = this.stage().width / this.canvas.clientWidth;
      hand.bob.hold(dx * unit, -dy * unit, hand.middle);
    } else if (hand.soft) {
      // Across a hill, the thumb becomes a brush.
      this.aim(e.clientX, e.clientY);
      const hit = this.ray.intersectObject(hand.soft.mesh, false)[0];
      if (hit) hand.brushed = this.brush(hand.soft, hit.point, hand.brushed, 0.4, () => hand.lift?.());
    }
  }

  /** Lays a stroke once the hand has gone far enough. Answers where the last one was. */
  private brush(soft: Soft, world: THREE.Vector3, last: THREE.Vector3 | undefined, press: number, begin?: () => void) {
    const point = soft.mesh.worldToLocal(world.clone());
    if (!last) return point;
    const way = point.clone().sub(last), far = way.length(), each = soft.dents.radius * 0.7;
    if (far < each) return last;
    begin?.();
    way.divideScalar(far);
    // A quick hand skips ahead between frames. Fill in the strokes it missed.
    const strokes = Math.min(6, Math.floor(far / each));
    for (let i = strokes - 1; i >= 0; i--) soft.dents.stroke(point.clone().addScaledVector(way, -i * each), way, press);
    return point;
  }

  private up(e: PointerEvent, tapped: boolean) {
    const hand = this.hands.get(e.pointerId);
    if (!hand) return;
    this.hands.delete(e.pointerId);
    this.drop(hand);
    this.canvas.style.cursor = '';
    if (tapped && hand.star && !hand.moved && e.timeStamp - hand.since < 600) this.constellation.tap(hand.star);
    if (e.pointerType === 'mouse') this.hover = { x: e.clientX, y: e.clientY };
  }

  private drop(hand: Hand) {
    hand.bob?.release();
    hand.lift?.();
  }

  /** Once a frame: shows what can be taken hold of, and brushes wool that the mouse passes over. */
  update() {
    if (!this.open || !this.hover || this.hands.size) return;
    const touch = this.find(this.hover.x, this.hover.y, 24);
    this.hover = undefined;
    this.canvas.style.cursor = touch?.bob ? 'grab' : '';
    if (!touch?.soft || !touch.bob) { this.stroked = undefined; return; }
    const { soft } = touch, last = this.stroked?.soft.mesh === soft.mesh ? this.stroked.point : undefined;
    this.stroked = { soft, point: this.brush(soft, touch.point, last, 0) };
  }
}
