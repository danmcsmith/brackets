import * as THREE from 'three';
import { STOPS, type Look } from './sky';

/** The painted cloth at the back of the stage. It keeps the page's exact sky colours, and catches the puppets' shadows. */
export function createBackdrop(z: number) {
  const group = new THREE.Group();
  const stops = Array.from({ length: 5 }, () => new THREE.Vector3());
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: {
      stops: { value: stops }, size: { value: new THREE.Vector2(1, 1) },
      sun: { value: new THREE.Vector2() }, roof: { value: 0 }, glow: { value: new THREE.Vector4() },
    },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `
      varying vec2 at;
      uniform vec3 stops[5];
      uniform vec2 size, sun;
      uniform vec4 glow;
      uniform float roof;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec2 p = at * size;
        // Wide, uneven brush strokes move the gradient a little up and down.
        float brush = noise(vec2(p.x * .35, p.y * 5.)) * .6 + noise(vec2(p.x * 1.1 + 9., p.y * 16.)) * .4;
        float y = 1. - at.y + (brush - .5) * .07;
        // Mixed as the browser mixes the page's own gradient.
        vec3 paint = stops[0];
        ${STOPS.slice(1).map((s, i) => `paint = mix(paint, stops[${i + 1}], clamp((y - ${STOPS[i]!.toFixed(2)}) / ${(s - STOPS[i]!).toFixed(2)}, 0., 1.));`).join('\n        ')}
        float near = length((p - size * .5 - sun) * vec2(1., 1.15));
        paint = mix(paint, glow.rgb, glow.a * exp(-near * near * .16) * smoothstep(roof, roof - 1.1, p.y - size.y * .5));
        paint = mix(paint / 12.92, pow((paint + .055) / 1.055, vec3(2.4)), step(.04045, paint)) * (.975 + .05 * brush);
        // Soft folds in the hanging cloth.
        float fold = sin(p.x * 1.3 + sin(p.y * .25 + p.x * .4) * 1.1) * .5 + sin(p.x * 3.1 + 2.) * .2;
        gl_FragColor = vec4(paint * (1. + fold * .022), 1.);
      }`,
  }));
  const shade = new THREE.Mesh(cloth.geometry, new THREE.ShadowMaterial());
  shade.position.z = 0.02;
  shade.receiveShadow = true;
  group.add(cloth, shade);
  group.position.z = z;
  const { uniforms } = cloth.material;
  return {
    group,
    /** `roof` is the bottom of the word: the sun's glow stays below it, or it would wash the word out. */
    resize(width: number, height: number, roof: number) {
      uniforms.roof!.value = roof;
      group.scale.set(width, height, 1);
      uniforms.size!.value.set(width, height);
    },
    paint(look: Look, sun: THREE.Vector3) {
      look.sky.forEach((c, i) => stops[i]!.set(...c));
      uniforms.sun!.value.set(sun.x, sun.y);
      uniforms.glow!.value.set(...look.glow.colour, look.glow.strength);
      shade.material.color.setRGB(...look.shade.colour, THREE.SRGBColorSpace);
      shade.material.opacity = look.shade.strength;
    },
  };
}
