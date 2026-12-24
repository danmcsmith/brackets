import * as THREE from 'three';
import { SPOTS, type Dents } from './dents';
import * as textures from './textures';

// Handmade surfaces for models without UVs: each texture is projected from three sides and blended ("triplanar").

interface Surface {
  texture: THREE.Texture;
  /** Texture repeats per scene unit. */
  repeat: number;
  /** How strongly the relief bends the light. */
  relief: number;
  /** GLSL that may change `base` (colour) and `rough`. It can read `p` (position), `n` (normal) and `h` (height),
   *  and may set `lift` to raise or lower the surface. */
  paint?: string;
  /** Fuzz: fibres that stand up from the surface, in scene units. */
  pile?: { length: number; layers: number; cut: number };
  /** Where it has been pressed and stroked. */
  dents?: Dents;
}

/** Adds up the marks near `q`: how far it is pressed in, which way that slopes, and how the nap is brushed. */
const DENTS = /* glsl */ `
  uniform vec4 uDent[${SPOTS}];
  uniform vec4 uWay[${SPOTS}];
  uniform float uSoft;
  uniform float uTouched;
  void feel(vec3 q, out float press, out vec3 slope, out vec3 comb) {
    press = 0.; slope = comb = vec3(0.);
    if (uTouched == 0.) return;
    for (int i = 0; i < ${SPOTS}; i++) {
      vec3 to = q - uDent[i].xyz;
      float r = dot(to, to) / (uSoft * uSoft);
      if (r > 7.) continue;
      // Stuffing that is pushed down in the middle rises a little around the edge.
      float e = exp(-r);
      press += uDent[i].w * (1. - .35 * r) * e;
      slope -= uDent[i].w * (1.35 - .35 * r) * e * 2. * to / (uSoft * uSoft);
      comb += uWay[i].xyz * uWay[i].w * exp(-r * 1.6);
    }
  }`;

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
    if (s.dents) {
      const { at, way, radius, touched } = s.dents;
      Object.assign(shader.uniforms, { uDent: { value: at }, uWay: { value: way }, uSoft: { value: radius }, uTouched: touched });
    }
    shader.uniforms.uRelief = { value: s.texture };
    shader.uniforms.uRepeat = { value: s.repeat };
    shader.uniforms.uBump = { value: s.relief };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN; varying float vLayer;${s.dents ? DENTS : ''}`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        vP = position; vN = normal; vLayer = 0.;
        ${s.dents ? 'float press; vec3 slope, comb; feel(position, press, slope, comb); transformed -= normal * press;' : ''}
        ${layers ? /* glsl */ `
        vLayer = (float(gl_InstanceID) + 1.) / ${layers.toFixed(1)};
        transformed += normal * vLayer * ${s.pile!.length.toFixed(4)}${s.dents ? ' * (1. - clamp(press * 4., 0., .7))' : ''};
        ${s.dents ? `transformed += comb * vLayer * ${(s.pile!.length * 0.9).toFixed(4)};` : ''}
        transformed.y -= vLayer * vLayer * ${(s.pile!.length * 0.35).toFixed(4)};` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;\n${FUNCTIONS}${s.dents ? DENTS : ''}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 p = vP, n = normalize(vN);
        vec3 side = pow(abs(n), vec3(5.)); side /= side.x + side.y + side.z;
        vec4 tx = texture2D(uRelief, p.zy * uRepeat);
        vec4 ty = texture2D(uRelief, p.xz * uRepeat + .37);
        vec4 tz = texture2D(uRelief, p.xy * uRepeat + .71);
        float h = tx.b * side.x + ty.b * side.y + tz.b * side.z;
        vec3 base = diffuseColor.rgb;
        float rough = roughness, lift = 0.;
        ${s.paint ?? ''}
        ${layers ? /* glsl */ `
        // Each fibre fades over the width of a pixel, so that its edge is smooth.
        float inside = h - ${s.pile!.cut.toFixed(3)} - vLayer * ${(1 - s.pile!.cut).toFixed(3)} * .62;
        diffuseColor.a = clamp(inside / max(fwidth(h), .02) + .5, 0., 1.);
        if (diffuseColor.a < .05) discard;
        base *= .72 + .4 * vLayer;` : ''}
        ${s.dents ? /* glsl */ `
        float press; vec3 slope, comb; feel(p, press, slope, comb);
        slope -= n * dot(slope, n);
        base *= 1. - clamp(press * 1.6, -.06, .3);
        // Brushed nap catches the light one way and loses it the other, like velvet.
        float sheen = clamp(dot(comb, vec3(.8, .6, 0.)), -1., 1.);
        base *= 1. + (sheen > 0. ? .5 : .3) * sheen;` : ''}
        diffuseColor.rgb = base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          vec3 a = vec3((tx.xy * 2. - 1.) * uBump, 0.), b = vec3((ty.xy * 2. - 1.) * uBump, 0.), c = vec3((tz.xy * 2. - 1.) * uBump, 0.);
          vec3 bent = n + a.zyx * side.x + b.xzy * side.y + c.xyz * side.z${s.dents ? ' + slope' : ''};
          normal = normalize(normalMatrix * bent) * faceDirection;
          ${s.paint?.includes('lift') ? /* glsl */ `
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(lift) * r1 + dFdy(lift) * r2));` : ''}
        }`);
  };
  material.customProgramCacheKey = () => `${s.paint ?? ''}|${layers}|${JSON.stringify(s.pile ?? 0)}|${!!s.dents}`;
  return material;
}

const standard = (colour: string, roughness: number, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: colour, roughness, metalness: 0, envMapIntensity: 0.55, ...more });

export function createCraft(pileScale: number) {
  const felt = textures.felt(), wool = textures.wool(), wood = textures.wood(), cork = textures.cork();

  /** Adds standing fibres to a mesh, as copies of its surface that each keep only the tips of the fibres. */
  const fuzz = (mesh: THREE.Mesh, colour: string, s: Surface) => {
    const layers = Math.round(s.pile!.layers * pileScale);
    if (layers < 2) return undefined;
    const shells = new THREE.InstancedMesh(mesh.geometry, craft(standard(colour, 1, { alphaToCoverage: true }), s, layers), layers);
    for (let i = 0; i < layers; i++) shells.setMatrixAt(i, new THREE.Matrix4());
    shells.receiveShadow = true;
    shells.raycast = () => {};
    mesh.add(shells);
    return shells;
  };

  const FELT = 'base *= .74 + .5 * h; base *= .93 + .14 * noise3(p * 5.);';
  const surfaces = {
    felt: { texture: felt, repeat: 1.15, relief: 0.75, paint: FELT, pile: { length: 0.013, layers: 6, cut: 0.42 } },
    wool: {
      texture: wool, repeat: 1.35, relief: 0.9,
      paint: 'base *= .8 + .3 * h; base *= .95 + .1 * noise3(p * 3.);',
      pile: { length: 0.055, layers: 16, cut: 0.3 },
    },
  } satisfies Record<string, Surface>;
  const WORN = 'base *= .86 + .28 * h; float bare = smoothstep(.76, .84, noise3(p * 5.) * .6 + noise3(p * 19.) * .3 + h * .25); base = mix(base, vec3(.62, .40, .20) * (.7 + .5 * h), bare); rough = mix(rough, .85, bare);';

  return {
    /** Felt with its fuzz. `paint` may colour it in panels. `pile` is another surface to grow the fuzz from, and `fur` its length. */
    dressFelt(mesh: THREE.Mesh, colour: string, { paint = '', pile, fur, dents }: { paint?: string; pile?: THREE.BufferGeometry; fur?: number; dents?: Dents } = {}) {
      const s: Surface = { ...surfaces.felt, ...(dents && { dents }), paint: paint + FELT, pile: fur ? { length: fur, layers: 11, cut: 0.38 } : surfaces.felt.pile };
      const skin = craft(standard(colour, 0.95), s);
      mesh.material = skin;
      const shells = fuzz(pile ? new THREE.Mesh(pile) : mesh, colour, s);
      if (shells && pile) mesh.add(shells);
      /** Dyes the felt. */
      return (to: THREE.Color) => {
        skin.color.copy(to);
        if (shells) (shells.material as THREE.MeshStandardMaterial).color.copy(to);
      };
    },
    dressWool(mesh: THREE.Mesh, colour: string, dents?: Dents) {
      const s: Surface = { ...surfaces.wool, ...(dents && { dents }) };
      mesh.material = craft(standard(colour, 1), s);
      fuzz(mesh, colour, s);
    },
    /** Rows of knitting around the y axis of a ball. The stitches are finer than a pixel in places,
     *  so each pixel averages sixteen looks at the pattern. */
    knit: () => craft(standard('#4f8f98', 0.95), {
      texture: wool, repeat: 1.6, relief: 0.35,
      paint: /* glsl */ `
        vec3 sum = vec3(0.), stepX = dFdx(p), stepY = dFdy(p);
        for (int i = 0; i < 16; i++) {
          vec3 q = p + stepX * (float(i % 4) / 4. - .375) + stepY * (float(i / 4) / 4. - .375);
          float slant = abs(fract(atan(q.z, q.x) * 5.7296) - .5);
          float row = q.y * 9. + slant * 1.5, stitch = abs(fract(row) - .5) * 2., band = floor(row);
          vec3 yarn = mix(base, vec3(.80, .42, .14), step(.5, band) * step(band, 2.5));
          yarn = mix(yarn, vec3(.62, .13, .08), step(-4.5, band) * step(band, -3.5));
          float body = (1. - stitch * stitch) * (1. - pow(slant * 2., 6.)) * (1. - pow(1. - slant * 2., 8.));
          sum += yarn * (.42 + .78 * body);
        }
        base = sum / 16. * (.85 + .3 * h);`,
    }),
    /** Crinkled kitchen foil. */
    foil: (colour: string) => craft(standard(colour, 0.32, { metalness: 0.9, envMapIntensity: 1.5 }), {
      texture: cork, repeat: 1.1, relief: 0.32, paint: 'rough = .24 + .2 * h;',
    }),
    paint: (colour: string) => craft(standard(colour, 0.5), { texture: wood, repeat: 1.1, relief: 0.6, paint: WORN }),
    paper: (colour: string) => craft(standard(colour, 0.85, { side: THREE.DoubleSide }), {
      texture: felt, repeat: 0.5, relief: 0.12, paint: 'base *= .95 + .1 * noise3(p * 6.);',
    }),
    /** Bare corrugated card, with the flutes showing on every edge that faces up. */
    kraft: () => craft(standard('#c8965c', 0.9), {
      texture: wood, repeat: 1.2, relief: 0.2,
      paint: 'base *= .86 + .2 * h; float flute = .5 + .5 * sin(p.x * 62.); base *= mix(1., .55 + .55 * flute, smoothstep(.35, .7, abs(n.y)));',
    }),
    /** The planet's ring: card cut across its flutes, so that they fan out from the middle. */
    ring: () => craft(standard('#c8965c', 0.9), {
      texture: wood, repeat: 1.2, relief: 0.2,
      paint: /* glsl */ `
        float flute = 0.;
        vec3 stepX = dFdx(p), stepY = dFdy(p);
        for (int i = 0; i < 16; i++) {
          vec3 q = p + stepX * (float(i % 4) / 4. - .375) + stepY * (float(i / 4) / 4. - .375);
          flute += .5 + .5 * sin(atan(q.z, q.x) * 96.);
        }
        base *= (.72 + .38 * flute / 16.) * (.9 + .2 * h);`,
    }),
    wicker: () => craft(standard('#b57c40', 0.8), {
      texture: wood, repeat: 2, relief: 0.4,
      paint: /* glsl */ `
        float across = (abs(n.x) > abs(n.z) ? p.z : p.x) * 21., up = p.y * 30.;
        float over = mod(floor(across) + floor(up), 2.);
        float round0 = 1. - pow(abs(fract(up) - .5) * 2., 2.), arch = sin(fract(across) * 3.1416);
        float body = round0 * mix(.55 + .2 * (1. - arch), .65 + .35 * arch, over);
        lift = body * .016; base *= .35 + .85 * body;`,
    }),
    /** Blue foil in a painted wooden frame, for the satellite's panels. */
    panel: () => craft(standard('#2f6299', 0.35, { envMapIntensity: 1.1 }), {
      texture: wood, repeat: 1, relief: 0.15,
      paint: /* glsl */ `
        vec2 cell = abs(fract(vec2(p.x / .155, p.z / .2) + .5) - .5) * vec2(.155, .2);
        float line = max(1. - smoothstep(.006, .010, min(cell.x, cell.y)), smoothstep(.283, .287, abs(p.x)));
        line = max(line, smoothstep(.178, .182, abs(p.z)));
        base *= .7 + .6 * noise3(p * vec3(9., 1., 9.)); base = mix(base, vec3(.74, .52, .22), line); rough = mix(rough, .6, line);`,
    }),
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
    bareWood: (colour = '#a8713c') => craft(standard(colour, 0.7), {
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
    button: (colour = '#3b2529') => craft(standard(colour, 0.28, { envMapIntensity: 0.9 }), {
      texture: wood, repeat: 1, relief: 0.08, paint: 'base *= .7 + .9 * noise3(p * vec3(9., 9., 3.));',
    }),
    thread: (colour: string) => standard(colour, 0.85),
  };
}

export type Craft = ReturnType<typeof createCraft>;
