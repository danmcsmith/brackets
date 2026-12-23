import type * as THREE from 'three';

/** Something that hangs on strings. The theatre moves `body`; the puppet only moves its own joints. */
export interface Puppet {
  body: THREE.Group;
  /** Where each string is tied, inside `body`. */
  ties: THREE.Object3D[];
  /** Turns the puppet's own joints. `t` is in seconds. */
  play?(t: number): void;
}
