import { random } from '../craft/textures';
import { Bob } from '../play/bob';
import type { Puppet } from '../props/puppet';
import type { SceneName } from '../time/sun';
import * as THREE from 'three';
import { programme, type PropName, type Slot, type Spot, type Stage } from './programme';

interface Actor {
  name: PropName;
  puppet: Puppet;
  spot: Spot;
  state: 'away' | 'coming' | 'here' | 'going';
  /** How much of the way it has come or gone, 0 to 1. */
  part: number;
  phase: number;
  bob: Bob;
  /** The parts that a hand can take hold of. */
  solid: THREE.Mesh[];
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Decides who is on stage, brings them on and takes them off. Nothing ever appears or vanishes in view. */
export class StageManager {
  private readonly actors = new Map<PropName, Actor>();
  private readonly chance = random(Math.floor(Math.random() * 1e9));
  private scene: SceneName | undefined;
  private slots: { list: Slot; at: number; until: number }[] = [];
  private stage: Stage = { width: 16, wide: true, word: { half: 3, top: 1, bottom: -0.3 } };
  private time = 0;

  constructor(private readonly need: (name: PropName) => void, private readonly pace = 1) {}

  /** Who the opening picture needs. */
  static opening(scene: SceneName, stage: Stage) {
    return programme(scene, stage).flatMap((list) => list[0] ? [list[0][0]] : []);
  }

  add(name: PropName, puppet: Puppet) {
    puppet.body.visible = false;
    puppet.body.rotation.order = 'YXZ';
    const phase = [...name].reduce((sum, c) => sum * 1.7 + c.charCodeAt(0), 0) % 40;
    const solid: THREE.Mesh[] = [];
    if (!puppet.loose) puppet.body.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) solid.push(o); });
    const bob = new Bob(puppet.heft, puppet.spin);
    this.actors.set(name, { name, puppet, bob, solid, spot: { x: 0, y: 0, z: 0, size: 1 }, state: 'away', part: 0, phase });
    puppet.arrange?.(this.stage.width, this.stage.wide);
  }

  resize(stage: Stage) {
    this.stage = stage;
    if (this.scene) {
      const next = programme(this.scene, stage);
      this.slots = next.map((list, i) => ({ list, at: (this.slots[i]?.at ?? 0) % list.length, until: this.slots[i]?.until ?? this.dwell(list[0]) }));
    }
    for (const a of this.actors.values()) {
      a.puppet.arrange?.(stage.width, stage.wide);
      const wanted = this.wanted().get(a.name);
      if (wanted) a.spot = { ...wanted };
    }
  }

  /** Everything on stage that a hand can take hold of. */
  solid() {
    const found = new Map<THREE.Mesh, { bob: Bob; body: THREE.Group; soft: Puppet['dents'] }>();
    for (const { puppet, state, bob, solid } of this.actors.values()) {
      if (state !== 'away') for (const mesh of solid) found.set(mesh, { bob, body: puppet.body, soft: puppet.dents });
    }
    return found;
  }

  loose() {
    return [...this.actors.values()].flatMap((a) => (a.state === 'here' ? (a.puppet.loose ?? []).filter((l) => l.object.visible) : []));
  }

  private dwell(entry: Slot[number] | undefined) {
    if (entry && entry[1].crossing) return this.time; // never stops
    return this.time + (entry ? 45 + this.chance() * 60 : 12 + this.chance() * 30);
  }

  private wanted() {
    return new Map(this.slots.flatMap(({ list, at }) => (list[at] ? [list[at]] : [])));
  }

  /** `at once` puts everyone in place without an entrance, for the opening picture. */
  update(dt: number, scene: SceneName, atOnce = false) {
    this.time += dt;
    for (const { puppet, bob, state } of this.actors.values()) {
      puppet.dents?.update(dt);
      for (const each of [bob, ...(puppet.loose ?? []).map((l) => l.bob)]) {
        if (state === 'away') each.reset();
        else {
          // Nobody can hold back a puppet whose turn is over.
          if (state === 'going') each.release();
          each.update(dt);
        }
      }
    }
    if (scene !== this.scene) {
      this.scene = scene;
      this.slots = programme(scene, this.stage).map((list) => ({ list, at: 0, until: this.dwell(list[0]) }));
    }
    for (const slot of this.slots) {
      if (slot.list.length > 1 && this.time > slot.until) {
        const now = slot.list[slot.at];
        const actor = now && this.actors.get(now[0]);
        // Don't call someone off before they have arrived.
        if (actor && actor.state !== 'here') continue;
        slot.at = (slot.at + 1) % slot.list.length;
        slot.until = this.dwell(slot.list[slot.at]);
      }
    }

    const wanted = this.wanted();
    for (const name of wanted.keys()) if (!this.actors.has(name)) this.need(name);
    // Newcomers wait in the wings until everyone who is leaving has left.
    // A comet passes behind the others, so only a change of scene waits for it.
    const cast = new Set(this.slots.flatMap(({ list }) => list.flatMap((entry) => (entry ? [entry[0]] : []))));
    const leaving = [...this.actors.values()].some((a) => a.state !== 'away' && !wanted.has(a.name) && !(a.spot.crossing && cast.has(a.name)));
    for (const a of this.actors.values()) {
      const spot = wanted.get(a.name);
      if (atOnce) {
        a.state = spot ? 'here' : 'away';
        if (spot) a.spot = { ...spot };
      }
      const seconds = ((cast.has(a.name) && a.spot.crossing) || (a.spot.by === 'flight' ? 8 : 5)) / this.pace;
      if (a.state === 'away' && spot && !leaving) {
        a.spot = { ...spot };
        a.state = 'coming';
        a.part = 0;
      } else if (a.state === 'here') {
        if (!spot) {
          a.state = 'going';
          a.part = 0;
        } else {
          // The same prop may hang elsewhere in the next scene. It is carried there slowly.
          const k = 1 - Math.exp(-dt * 0.5 * this.pace);
          for (const key of ['x', 'y', 'z', 'size'] as const) a.spot[key] += (spot[key] - a.spot[key]) * k;
        }
      } else if (a.state === 'coming' || a.state === 'going') {
        a.part += dt / seconds;
        if (a.part >= 1) a.state = a.state === 'coming' ? 'here' : 'away';
      }
    }
  }

  pose(t: number) {
    for (const a of this.actors.values()) {
      const { body, sway, rest, stick, ties } = a.puppet, s = a.spot, face = s.face ?? 1;
      body.visible = a.state !== 'away';
      if (!body.visible) continue;
      if (stick) {
        stick.visible = s.by === 'stick';
        ties.forEach((tie) => (tie.visible = !stick.visible));
      }

      let dx = 0, dy = 0;
      if (a.state !== 'here') {
        const out = a.state === 'coming' ? 1 - Math.min(1, a.part) : Math.min(1, a.part);
        if (s.by === 'flight') {
          const edge = this.stage.width * 0.56 + 2.4;
          const far = s.crossing ? out : out * out;
          dx = a.state === 'coming' ? (-edge - s.x * face) * far * face : (edge - s.x * face) * far * face;
        } else {
          dy = (s.by === 'stick' ? -6 : 8 - Math.min(0, s.y)) * smooth(out);
          // From below the word, swing outward to pass beside it.
          if (s.y < 0 && s.by !== 'stick') dx = Math.sign(s.x) * 0.45 * smooth(Math.min(1, out * 2.5));
        }
      }

      // Slow waves whose lengths share no common beat, so the sway never visibly repeats.
      const p = a.phase, q = 0.88 + (p % 1) * 0.24;
      const drift = (f: number, g: number, c: number) => Math.sin(t * f * q + c + p) * 0.65 + Math.sin(t * g * q + c * 2.7 + p * 1.3) * 0.35;
      const { bob } = a;
      body.position.set(s.x + dx + drift(0.41, 0.263, 0) * sway.x * s.size + bob.x, s.y + dy + drift(0.53, 0.347, 1.3) * sway.y * s.size + bob.y, s.z);
      body.userData.pull = bob.x;
      const turn = (rest?.turn ?? 0) + drift(0.23, 0.171, 0.6) * sway.turn + bob.turn;
      body.rotation.set(
        ((rest?.nod ?? 0) + drift(0.61, 0.43, 2) * sway.nod) * face, face === 1 ? -turn : Math.PI + turn, (rest?.roll ?? 0) + drift(0.47, 0.31, 0.9) * sway.roll + bob.roll,
      );
      body.scale.setScalar(s.size);
      a.puppet.play?.(t + p);
      for (const { object, tie, bob: own, size, glow } of a.puppet.loose ?? []) {
        object.position.x += own.x;
        object.position.y += own.y;
        object.rotation.y += own.turn;
        object.rotation.z += own.roll;
        object.scale.setScalar(size * (1 + glow * 0.3));
        tie.userData.pull = own.x;
      }
    }
  }
}
