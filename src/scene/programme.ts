import type { Craft } from '../craft/materials';
import type { Puppet } from '../props/puppet';
import type { SceneName } from '../time/sun';

/** What the audience's window allows, in scene units. The word's edges keep the props off it. */
export interface Stage {
  width: number;
  /** Room beside the word for strings to hang past it. */
  wide: boolean;
  word: { half: number; top: number; bottom: number };
}

export interface Spot {
  x: number; y: number; z: number; size: number;
  /** 1 faces right, -1 faces left. */
  face?: 1 | -1;
  /** How it comes and goes: hoisted by its strings, flying through, or on a stick from below. */
  by?: 'hoist' | 'flight' | 'stick';
  /** For things that never stop: seconds to cross half the stage. */
  crossing?: number;
}

/** Everything that can hang on stage. Each is made only when it is first needed, or when the page is idle. */
export const makers = {
  plane: async (c: Craft) => (await import('../props/plane')).createPlane(c),
  balloon: async (c: Craft) => (await import('../props/balloon')).createBalloon(c),
  kite: async (c: Craft) => (await import('../props/kite')).createKite(c),
  cloud: async (c: Craft, detail: number) => (await import('../props/cloud')).createCloud(c, detail),
  bluebird: async (c: Craft) => (await import('../props/bird')).createBirds(c, [['#5f8fc4', '#f0e3cc']]),
  pinkbird: async (c: Craft) => (await import('../props/bird')).createBirds(c, [['#cf6f7c', '#f3e2cf']]),
  flock: async (c: Craft) => (await import('../props/bird')).createBirds(
    c, [['#d9694f', '#f0b98a'], ['#7a4a80', '#eab08a'], ['#e59a5c', '#f6d3a4']], [[0.55, 0.25, 0, 1], [-0.62, -0.02, -0.5, 0.86], [0.1, -0.62, 0.3, 0.78]],
  ),
  straggler: async (c: Craft) => (await import('../props/bird')).createBirds(c, [['#e8955a', '#f3c79a']]),
  moon: async (c: Craft) => (await import('../props/moon')).createMoon(c),
  planet: async (c: Craft) => (await import('../props/planet')).createPlanet(c),
  stars: async (c: Craft) => (await import('../props/stars')).createStars(c),
  rocket: async (c: Craft) => (await import('../props/rocket')).createRocket(c),
  satellite: async (c: Craft) => (await import('../props/satellite')).createSatellite(c),
  comet: async (c: Craft) => (await import('../props/comet')).createComet(c),
} satisfies Record<string, (c: Craft, detail: number) => Promise<Puppet>>;
export type PropName = keyof typeof makers;

/** Places on stage. Each holds one prop at a time and works through its list. `null` is an empty spell. */
export type Slot = ([PropName, Spot] | null)[];

export function programme(scene: SceneName, stage: Stage): Slot[] {
  const { width, wide, word } = stage;
  const w = Math.min(width, 19);
  /** Above the word if there is room, or else beside it. */
  const high = (x: number, y: number, below: number, half: number) =>
    y - below > word.top || !wide ? x : Math.sign(x) * Math.max(Math.abs(x), word.half + half);
  const small = Math.min(1, width / 4.5);

  if (wide) {
    // Far enough apart that the rocket's strings pass beside the planet.
    const rocketX = Math.max(0.262 * w, word.half + 0.75), planetX = Math.min(Math.max(0.405 * w, rocketX + 1.9), width / 2 - 0.95);
    switch (scene) {
      case 'sunrise': return [
        [['bluebird', { x: high(-0.27 * w, 2.5, 0.6, 0.8), y: 2.5, z: 0, size: 1, by: 'flight' }], null],
        [['pinkbird', { x: high(0.14 * w, 2.3, 0.6, 0.8), y: 2.3, z: 0.2, size: 1.05, by: 'flight' }], null],
        [['cloud', { x: high(0.34 * w, 2.75, 0.6, 1.4), y: 2.75, z: -1.2, size: 0.9 }]],
      ];
      case 'day': return [
        [
          ['plane', { x: high(-0.25 * w, 2.42, 1.2, 1.8), y: 2.42, z: 0, size: 1.34, by: 'flight' }],
          ['balloon', { x: Math.min(-0.31 * w, -word.half - 1.25), y: 2.15, z: -0.3, size: 0.98 }],
        ],
        [['cloud', { x: high(0.355 * w, 1.75, 0.6, 1.5), y: 1.75, z: -1.1, size: 1 }]],
        [null, ['kite', { x: Math.max(0.37 * w, word.half + 1), y: -0.75, z: -1.75, size: 0.95 }]],
      ];
      case 'sunset': return [
        [['flock', { x: high(-0.27 * w, 2.55, 1, 1.4), y: 2.55, z: 0, size: 1, face: -1, by: 'flight' }], null],
        [['straggler', { x: high(0.16 * w, 3, 0.6, 0.8), y: 3, z: -0.6, size: 0.95, face: -1, by: 'flight' }], null],
      ];
      case 'night': return [
        [['stars', { x: 0, y: 0, z: 0, size: 1 }]],
        [['moon', { x: high(-0.285 * w, 2.25, 1.1, 1.2), y: 2.25, z: -0.7, size: 1 }]],
        [['planet', { x: high(planetX, 2.2, 0.7, 1.3), y: 2.2, z: -0.9, size: 0.85 }]],
        [['rocket', { x: rocketX, y: -1.95, z: 0.2, size: 1 }]],
        [['satellite', { x: -0.42 * w, y: -1.5, z: 0, size: 0.8 }], null],
        [['comet', { x: 0, y: 2.55, z: -1.75, size: 0.9, face: -1, by: 'flight', crossing: 34 }], null],
      ];
    }
  }
  switch (scene) {
    case 'sunrise': return [
      [
        ['bluebird', { x: -0.17 * w, y: 2.15, z: 0, size: 0.95 * small, by: 'flight' }],
        ['pinkbird', { x: -0.1 * w, y: 2.3, z: 0, size: 0.95 * small, by: 'flight' }],
      ],
      [['cloud', { x: 0.29 * w, y: 3.5, z: -1.5, size: 0.48 * small }]],
    ];
    case 'day': return [
      [
        ['plane', { x: -0.085 * w, y: 2.25, z: 0, size: small, by: 'flight' }],
        ['balloon', { x: -0.17 * w, y: 2.75, z: 0, size: 0.72 * small }],
        ['kite', { x: -0.17 * w, y: 2.55, z: 0, size: 0.85 * small }],
      ],
      [['cloud', { x: 0.34 * w, y: 3.75, z: -1.5, size: 0.42 * small }]],
    ];
    case 'sunset': return [
      [['flock', { x: -0.04 * w, y: 2.55, z: 0, size: 0.82 * small, face: -1, by: 'flight' }], null],
    ];
    case 'night': return [
      [['stars', { x: 0, y: 0, z: 0, size: 1 }]],
      [['moon', { x: -0.2 * w, y: 2.7, z: -0.7, size: 0.66 * small }]],
      [
        ['planet', { x: 0.24 * w, y: 2.2, z: -0.3, size: 0.6 * small }],
        ['satellite', { x: 0.22 * w, y: 2.2, z: -0.3, size: 0.62 * small }],
      ],
      [['rocket', { x: 0.08 * w, y: -2, z: 0.2, size: 0.95 * small, by: 'stick' }]],
      [null, ['comet', { x: 0, y: 1.3, z: -1.75, size: 0.5 * small, face: -1, by: 'flight', crossing: 26 }]],
    ];
  }
}
