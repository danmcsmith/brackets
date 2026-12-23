import * as THREE from 'three';

/** A flat sheet, such as felt or paper, cut to a shape and lying in x and y, with softly rounded edges. */
export function sheet(shape: THREE.Shape, thick: number, soft = thick * 0.45) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: thick - soft * 2, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 5, curveSegments: 40,
  }).translate(0, 0, -thick / 2 + soft);
}

/** Height of a stuffed cushion's face at a distance from its middle. */
export const cushionHeight = (r: number, radius: number, thick: number) => thick * Math.max(0, 1 - (r / radius) ** 2.4) ** 0.5;

/** A round stuffed cushion that faces +z. */
export function cushion(radius: number, thick: number) {
  const profile: THREE.Vector2[] = [], steps = 26;
  for (let i = -steps; i <= steps; i++) {
    const r = radius * Math.sin(((steps - Math.abs(i)) / steps) * (Math.PI / 2));
    profile.push(new THREE.Vector2(Math.max(r, 0.0001), Math.sign(i) * cushionHeight(r, radius, thick)));
  }
  return new THREE.LatheGeometry(profile, 128).rotateX(Math.PI / 2);
}

/** A round shape turned about x, from points of [x, radius]. */
export function turnedAlongX(points: [x: number, r: number][], sides = 56) {
  const curve = new THREE.SplineCurve(points.map(([x, r]) => new THREE.Vector2(r, x)));
  const profile = curve.getPoints(points.length * 10).map((p) => new THREE.Vector2(Math.max(p.x, 0.0001), p.y));
  return new THREE.LatheGeometry(profile, sides).rotateZ(-Math.PI / 2);
}

export const ring = (radius: number, z: number | ((a: number) => number), steps = 48, cx = 0, cy = 0) =>
  Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2;
    return new THREE.Vector3(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, typeof z === 'number' ? z : z(a));
  });

/** Turns shadows on for everything in a group, apart from fuzz. */
export function castShadows(group: THREE.Object3D) {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) o.castShadow = o.receiveShadow = true;
  });
}

export function tieAt(parent: THREE.Object3D, x: number, y: number, z: number) {
  const tie = new THREE.Object3D();
  tie.position.set(x, y, z);
  parent.add(tie);
  return tie;
}
