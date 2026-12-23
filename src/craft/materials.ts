import * as THREE from 'three';
import * as textures from './textures';

// Handmade surfaces for models without UVs: each texture is projected from three sides and blended ("triplanar").

interface Surface {
  texture: THREE.Texture;
  /** Texture repeats per scene unit. */
  repeat: number;
  /** How strongly the relief bends the light. */
  relief: number;
  /** GLSL that may change `base` (colour) and `rough`. It can read `p` (position), `n` (normal) and `h` (height). */
  paint?: string;
  /** Fuzz: fibres that stand up from the surface, in scene units. */
  pile?: { length: number; layers: number; cut: number };
}

const FUNCTIONS = /* glsl */ `
  uniform sampler2D uRelief;
  uniform float uRepeat;
  uniform float uBump;
  varying vec3 vP;
  varying vec3 vN;
  varying float vLayer;
  float hash1(vec3 q) { return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float noise3(vec3 q) {
    vec3 i = floor(q), f = fract(q);
    f = f * f * (3. - 2. * f);
    return mix(
      mix(mix(hash1(i), hash1(i + vec3(1,0,0)), f.x), mix(hash1(i + vec3(0,1,0)), hash1(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash1(i + vec3(0,0,1)), hash1(i + vec3(1,0,1)), f.x), mix(hash1(i + vec3(0,1,1)), hash1(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
`;

function craft(material: THREE.MeshStandardMaterial, s: Surface, layers = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRelief = { value: s.texture };
    shader.uniforms.uRepeat = { value: s.repeat };
    shader.uniforms.uBump = { value: s.relief };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN; varying float vLayer;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vP = position; vN = normal; vLayer = 0.;
        ${layers ? /* glsl */ `
        vLayer = (float(gl_InstanceID) + 1.) / ${layers.toFixed(1)};
        transformed += normal * vLayer * ${s.pile!.length.toFixed(4)};
        transformed.y -= vLayer * vLayer * ${(s.pile!.length * 0.35).toFixed(4)};` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;\n${FUNCTIONS}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 p = vP, n = normalize(vN);
        vec3 side = pow(abs(n), vec3(5.)); side /= side.x + side.y + side.z;
        vec4 tx = texture2D(uRelief, p.zy * uRepeat);
        vec4 ty = texture2D(uRelief, p.xz * uRepeat + .37);
        vec4 tz = texture2D(uRelief, p.xy * uRepeat + .71);
        float h = tx.b * side.x + ty.b * side.y + tz.b * side.z;
        vec3 base = diffuseColor.rgb;
        float rough = roughness;
        ${s.paint ?? ''}
        ${layers ? /* glsl */ `
        if (h < ${s.pile!.cut.toFixed(3)} + vLayer * ${(1 - s.pile!.cut).toFixed(3)} * .62) discard;
        base *= .72 + .4 * vLayer;` : ''}
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 a = vec3((tx.xy * 2. - 1.) * uBump, 0.), b = vec3((ty.xy * 2. - 1.) * uBump, 0.), c = vec3((tz.xy * 2. - 1.) * uBump, 0.);
          vec3 bent = n + a.zyx * side.x + b.xzy * side.y + c.xyz * side.z;
          normal = normalize(normalMatrix * bent) * faceDirection;
        }`);
  };
  material.customProgramCacheKey = () => `${s.paint ?? ''}|${layers}|${JSON.stringify(s.pile ?? 0)}`;
  return material;
}

const standard = (colour: string, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: colour, roughness, metalness: 0, envMapIntensity: 0.55, ...more });

export function createCraft(pileScale: number) {
  const felt = textures.felt(), wool = textures.wool(), wood = textures.wood(), cork = textures.cork();

  /** Adds standing fibres to a mesh, as copies of its surface that each keep only the tips of the fibres. */
  const fuzz = (mesh: THREE.Mesh, colour: string, s: Surface) => {
    const layers = Math.round(s.pile!.layers * pileScale);
    if (layers < 2) return;
    const shells = new THREE.InstancedMesh(mesh.geometry, craft(standard(colour, 1), s, layers), layers);
    for (let i = 0; i < layers; i++) shells.setMatrixAt(i, new THREE.Matrix4());
    shells.receiveShadow = true;
    shells.raycast = () => {};
    mesh.add(shells);
  };

  const surfaces = {
    felt: {
      texture: felt, repeat: 1.15, relief: 0.75,
      paint: 'base *= .74 + .5 * h; base *= .93 + .14 * noise3(p * 5.);',
      pile: { length: 0.013, layers: 6, cut: 0.42 },
    },
    wool: {
      texture: wool, repeat: 0.85, relief: 1.1,
      paint: 'base *= .8 + .3 * h; base *= .95 + .1 * noise3(p * 3.);',
      pile: { length: 0.06, layers: 12, cut: 0.3 },
    },
  } satisfies Record<string, Surface>;

  return {
    dressFelt(mesh: THREE.Mesh, colour: string) {
      mesh.material = craft(standard(colour, 0.95), surfaces.felt);
      fuzz(mesh, colour, surfaces.felt);
    },
    dressWool(mesh: THREE.Mesh, colour: string) {
      mesh.material = craft(standard(colour, 1), surfaces.wool);
      fuzz(mesh, colour, surfaces.wool);
    },
    /** Red paint with a hand-painted cream stripe, rubbed through to pale wood here and there. */
    paintedBody: () => craft(standard('#cf3d2f', 0.46), {
      texture: wood, repeat: 0.8, relief: 0.7,
      paint: /* glsl */ `
        float along = clamp((p.x + 1.28) / 2.2, 0., 1.);
        float line = mix(.13, .045, smoothstep(0., .5, along)) + .008 * sin(p.x * 9.) + .006 * noise3(p * 14.);
        float wide = mix(.018, .05, along);
        float stripe = smoothstep(wide + .008, wide - .004, abs(p.y - line));
        base = mix(base, vec3(.90, .80, .62), stripe);
        base *= .88 + .24 * h;
        float rub = noise3(p * 4.3) * .55 + noise3(p * 17.) * .3 + h * .3;
        float ends = smoothstep(.80, .915, p.x) + smoothstep(-1.12, -1.27, p.x);
        float bare = smoothstep(.80, .86, rub + ends * .2);
        base = mix(base, vec3(.62, .40, .20) * (.7 + .5 * h), bare);
        if (p.y > .05 && (p.y < .12 || abs(n.y) < .3) && p.x < .0 && p.x > -.5 && abs(p.z) < .137) base = vec3(.13, .07, .04);
        rough = mix(rough, .85, bare);`,
    }),
    bareWood: () => craft(standard('#a8713c', 0.7), {
      texture: wood, repeat: 1.6, relief: 0.6, paint: 'base *= .6 + .75 * h;',
    }),
    cork: () => craft(standard('#c08a55', 0.92), {
      texture: cork, repeat: 1.9, relief: 0.9,
      paint: 'base *= .45 + .8 * h; base = mix(base, vec3(.16, .07, .03), smoothstep(.34, .2, h) * .7);',
    }),
    /** Cream paint on the faces; the cut edges show the flutes between the liners. */
    card: () => craft(standard('#efe0c2', 0.9), {
      texture: wood, repeat: 1.2, relief: 0.25,
      paint: /* glsl */ `
        base *= .9 + .18 * h;
        float edge = smoothstep(.75, .5, abs(n.z));
        float flute = .5 + .5 * sin(p.x * 95. + p.y * 70. + sign(p.z) * 1.4);
        vec3 kraft = vec3(.50, .32, .17) * mix(.35, 1.1, max(flute, smoothstep(.017, .021, abs(p.z))));
        float rubbed = smoothstep(.62, .72, noise3(p * 9.) * .7 + noise3(p * 30.) * .3);
        base = mix(mix(base, vec3(.52, .35, .19), rubbed * .55), kraft, edge);`,
    }),
    brass: () => craft(standard('#d6a448', 0.34, { metalness: 1, envMapIntensity: 1.15 }), {
      texture: wood, repeat: 1.4, relief: 0.18,
      paint: 'float dull = noise3(p * 7.); base *= .72 + .4 * dull; rough = .24 + .34 * dull;',
    }),
    button: () => craft(standard('#3b2529', 0.28, { envMapIntensity: 0.9 }), {
      texture: wood, repeat: 1, relief: 0.08, paint: 'base *= .7 + .9 * noise3(p * vec3(9., 9., 3.));',
    }),
    thread: (colour: string) => standard(colour, 0.85),
  };
}

export type Craft = ReturnType<typeof createCraft>;
