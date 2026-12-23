import type * as THREE from 'three';

/** Something that hangs on strings. The stage manager moves `body`; the puppet only moves its own joints. */
export interface Puppet {
  body: THREE.Group;
  /** Where each string is tied, inside `body`. */
  ties: THREE.Object3D[];
  /** How far it swings: sideways, up and down, and the angles it turns, nods and rolls. */
  sway: { x: number; y: number; turn: number; nod: number; roll: number };
  /** How it hangs at rest: turned toward the audience, nodding and rolling. */
  rest?: { turn: number; nod: number; roll: number };
  /** Turns the puppet's own joints. `t` is in seconds. */
  play?(t: number): void;
  /** Moves loose pieces, such as stars, to suit the width of the stage. */
  arrange?(width: number, wide: boolean): void;
  /** A stick from below the stage, used instead of strings. */
  stick?: THREE.Object3D;
}
