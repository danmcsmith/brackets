import * as THREE from 'three';
import type { Sky } from './sky';

/** The painted cloth at the back of the stage. It keeps the page's exact sky colours, and catches the puppets' shadows. */
export function createBackdrop(sky: Sky, z: number) {
  const group = new THREE.Group();
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(sky.top) }, middle: { value: new THREE.Color(sky.middle) },
      bottom: { value: new THREE.Color(sky.bottom) }, size: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform vec3 top, middle, bottom;
      uniform vec2 size;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 p = at * size;
        // Wide, uneven brush strokes move the gradient a little up and down.
        float brush = noise(vec2(p.x * .35, p.y * 5.)) * .6 + noise(vec2(p.x * 1.1 + 9., p.y * 16.)) * .4;
        float y = clamp((at.y - .5) * 1.0 + .5 + (brush - .5) * .09, 0., 1.);
        // Mixed as the browser mixes the page's own gradient.
        vec3 a = pow(top, vec3(1. / 2.2)), b = pow(middle, vec3(1. / 2.2)), c = pow(bottom, vec3(1. / 2.2));
        vec3 paint = pow(y > .5 ? mix(b, a, (y - .5) * 2.) : mix(c, b, y * 2.), vec3(2.2));
        paint *= .975 + .05 * brush;
        // Soft folds in the hanging cloth.
        float fold = sin(p.x * 1.3 + sin(p.y * .25 + p.x * .4) * 1.1) * .5 + sin(p.x * 3.1 + 2.) * .2;
        paint *= 1. + fold * .022;
        gl_FragColor = vec4(paint, 1.);
      }`,
  }));
  const shade = new THREE.Mesh(cloth.geometry, new THREE.ShadowMaterial({ color: '#143a66', opacity: 0.2 }));
  shade.position.z = 0.02;
  shade.receiveShadow = true;
  group.add(cloth, shade);
  group.position.z = z;
  return {
    group,
    resize(width: number, height: number) {
      group.scale.set(width, height, 1);
      cloth.material.uniforms.size!.value.set(width, height);
    },
  };
}
