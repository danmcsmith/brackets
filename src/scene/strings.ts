import * as THREE from 'three';

/** The marionette strings. Each ends above the top of the picture, however tall the window is. */
export class Strings {
  readonly group = new THREE.Group();
  private readonly shape = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0);
  private readonly material = new THREE.MeshStandardMaterial({ color: '#f6ead2', roughness: 0.8 });
  private readonly strings: { mesh: THREE.Mesh; tie: THREE.Object3D; owner: THREE.Object3D; lean: number }[] = [];
  private readonly low = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  add(tie: THREE.Object3D, owner: THREE.Object3D) {
    const mesh = new THREE.Mesh(this.shape, this.material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    // The hand above holds each string a little to one side, so that no two are quite parallel.
    const lean = 0.05 + ((this.strings.length * 0.618) % 1) * 0.11;
    this.strings.push({ mesh, tie, owner, lean: this.strings.length % 2 ? -lean : lean });
  }

  update(holdAt: (z: number) => number, pixel: (z: number) => number) {
    for (const { mesh, tie, owner, lean } of this.strings) {
      tie.getWorldPosition(this.low);
      const hold = holdAt(this.low.z);
      mesh.visible = owner.visible && tie.visible && this.low.y < hold;
      if (!mesh.visible) continue;
      // The hand above stays where it is when the puppet is tugged aside.
      this.way.set(lean - (tie.userData.pull ?? owner.userData.pull ?? 0), hold - this.low.y, 0);
      const length = this.way.length(), thick = Math.max(0.0085, pixel(this.low.z) * 0.6);
      mesh.position.copy(this.low);
      mesh.quaternion.setFromUnitVectors(this.up, this.way.divideScalar(length));
      mesh.scale.set(thick, length, thick);
    }
  }
}
