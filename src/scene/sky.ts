import type { Sun } from '../time/sun';

// Every colour and light on the page follows from the sun's height. Between the heights listed here, it all blends.

type Colour = [r: number, g: number, b: number];
export interface Look {
  /** From the top of the sky to the bottom, at STOPS. */
  sky: [Colour, Colour, Colour, Colour, Colour];
  ink: { dark: Colour; light: Colour };
  key: { colour: Colour; strength: number; from: Colour };
  fill: { sky: Colour; ground: Colour; strength: number };
  /** How brightly the hall is reflected in brass and foil. */
  hall: number;
  shade: { colour: Colour; strength: number };
  /** The light around the sun on the painted cloth. */
  glow: { colour: Colour; strength: number };
  land: {
    /** 0: under the stage. 1: in place. */
    rise: number; trees: number; lower: number;
    back: Colour; middle: Colour; front: Colour; tree: Colour;
  };
}
export const STOPS = [0, 0.33, 0.55, 0.72, 0.9] as const;

const hex = (s: string): Colour => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as Colour;
const sky = (s: string) => s.split(' ').map(hex) as Look['sky'];

const night: Look = {
  sky: sky('#0b1030 #121540 #161a48 #1e1e50 #28235f'),
  ink: { dark: hex('#12294a'), light: hex('#fdf1d6') },
  key: { colour: hex('#dfe4ff'), strength: 2.3, from: [-5, 7, 11] },
  fill: { sky: hex('#7f8fe0'), ground: hex('#4a3a7a'), strength: 0.8 },
  hall: 0.75,
  shade: { colour: hex('#02030f'), strength: 0.34 },
  glow: { colour: hex('#e07050'), strength: 0 },
  land: { rise: 0, trees: 0, lower: 0, back: hex('#2c2350'), middle: hex('#221c46'), front: hex('#19153a'), tree: hex('#1d2f4a') },
};
const day: Look = {
  sky: sky('#6fb4e0 #8ac5e7 #9dd0eb #b0d9ec #c4e3ed'),
  ink: { dark: hex('#12294a'), light: hex('#fff6e4') },
  key: { colour: hex('#fff0d6'), strength: 3.1, from: [4.6, 7, 11] },
  fill: { sky: hex('#dceeff'), ground: hex('#e2c9a8'), strength: 0.75 },
  hall: 1,
  shade: { colour: hex('#143a66'), strength: 0.2 },
  glow: { colour: hex('#fff3c8'), strength: 0 },
  land: { rise: 1, trees: 1, lower: 0.55, back: hex('#a9c9a4'), middle: hex('#8fb877'), front: hex('#6fa05e'), tree: hex('#4f8a63') },
};
const sunrise: Look = {
  sky: sky('#cdb9dc #eabecb #f6c7bd #fbd2b2 #fde0bc'),
  ink: { dark: hex('#43203f'), light: hex('#fff6e4') },
  key: { colour: hex('#ffe0c0'), strength: 2.8, from: [-7, 5.5, 10] },
  fill: { sky: hex('#f3dcf4'), ground: hex('#f0b99a'), strength: 0.85 },
  hall: 0.95,
  shade: { colour: hex('#6b3a6a'), strength: 0.2 },
  glow: { colour: hex('#ffe9b8'), strength: 0.75 },
  land: { rise: 1, trees: 1, lower: 0, back: hex('#b9a4cf'), middle: hex('#a9bd9a'), front: hex('#7f9f7e'), tree: hex('#6fa088') },
};
const predawn: Look = {
  ...sunrise,
  sky: sky('#1f2058 #3a2f6e #553b7c #7c5088 #b87f92'),
  ink: { dark: hex('#2a1238'), light: hex('#fff3df') },
  key: { colour: hex('#e6d0f0'), strength: 2.1, from: [-6.5, 6, 10.5] },
  fill: { sky: hex('#a99ae6'), ground: hex('#8a5a80'), strength: 0.8 },
  shade: { colour: hex('#120828'), strength: 0.28 },
  glow: { colour: hex('#f0b0a0'), strength: 0.3 },
  land: { ...sunrise.land, rise: 1, trees: 0, back: hex('#6a5596'), middle: hex('#58608a'), front: hex('#3f4d70'), tree: hex('#3f6078') },
};
const golden: Look = {
  sky: sky('#8fb2d8 #c0c4cf #eccdaa #f8c184 #ffcb86'),
  ink: { dark: hex('#3a1f3a'), light: hex('#fff0d8') },
  key: { colour: hex('#ffd9a0'), strength: 3.2, from: [6.5, 5.5, 10] },
  fill: { sky: hex('#f0dcd8'), ground: hex('#eab488'), strength: 0.75 },
  hall: 1,
  shade: { colour: hex('#6a3a50'), strength: 0.22 },
  glow: { colour: hex('#ffe0a0'), strength: 0.5 },
  land: { rise: 1, trees: 0.6, lower: 0.25, back: hex('#c9a583'), middle: hex('#a88a5e'), front: hex('#7f7a50'), tree: hex('#6a7a4a') },
};
const sunset: Look = {
  sky: sky('#3f2a63 #6b3064 #93395d #dd6442 #ffae55'),
  ink: { dark: hex('#2a0f2a'), light: hex('#fff0d8') },
  key: { colour: hex('#ffb878'), strength: 3, from: [8.5, 3.6, 8.5] },
  fill: { sky: hex('#b07ac0'), ground: hex('#e07850'), strength: 0.75 },
  hall: 0.85,
  shade: { colour: hex('#1c0830'), strength: 0.3 },
  glow: { colour: hex('#ffb45a'), strength: 0.5 },
  land: { rise: 1, trees: 0, lower: 0, back: hex('#9c4560'), middle: hex('#6e355f'), front: hex('#472850'), tree: hex('#4a2a50') },
};
const dusk: Look = {
  ...sunset,
  sky: sky('#1a1a4a #2b2058 #452861 #743a5e #b0564e'),
  key: { colour: hex('#e8b8d0'), strength: 2.2, from: [5, 5.5, 10] },
  fill: { sky: hex('#8a78cc'), ground: hex('#7a4468'), strength: 0.8 },
  glow: { colour: hex('#f08058'), strength: 0.25 },
  land: { ...sunset.land, rise: 1, back: hex('#5a3560'), middle: hex('#432a58'), front: hex('#2f2148') },
};

type Track = [height: number, look: Look][];
const MORNING: Track = [[-9, night], [-5, predawn], [-1, sunrise], [2.5, sunrise], [8, day]];
const EVENING: Track = [[-9, night], [-5, dusk], [-1.5, sunset], [1.5, sunset], [4.5, golden], [8, day]];

function mix<T>(a: T, b: T, t: number): T {
  if (typeof a === 'number') return (a + ((b as number) - a) * t) as T;
  if (Array.isArray(a)) return a.map((v, i) => mix(v, (b as unknown[])[i], t)) as T;
  const out = {} as Record<string, unknown>;
  for (const k in a) out[k] = mix(a[k], b[k], t);
  return out as T;
}
function along(track: Track, height: number): Look {
  const i = track.findIndex(([h]) => h > height);
  if (i === 0) return track[0]![1];
  if (i < 0) return track.at(-1)![1];
  const [h0, a] = track[i - 1]!, [h1, b] = track[i]!;
  return mix(a, b, (height - h0) / (h1 - h0));
}
/** The grey on which black ink and white ink read equally well, at 4.58 to 1. */
const BALANCE = 0.179;

/** While the sky behind the word is close to that grey, it is painted evenly there and shadows soften, or neither ink would do. */
function steady(look: Look): Look {
  const middle = behindWord(look), close = Math.max(0, 1 - Math.abs(Math.log(luminance(middle) / BALANCE)) / 0.45);
  if (!close) return look;
  const [top, upper, lower, ...rest] = look.sky, even = Math.min(1, close * 1.3);
  return {
    ...look, sky: [top, mix(upper, middle, even), mix(lower, middle, even), ...rest],
    shade: { ...look.shade, strength: look.shade.strength * (1 - close * 0.75) },
  };
}

export const lookFor = ({ height, morning }: Sun) => steady(
  morning === 1 ? along(MORNING, height) : morning === 0 ? along(EVENING, height) : mix(along(EVENING, height), along(MORNING, height), morning),
);

export const luminance = (c: Colour) =>
  c.reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i]! * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), 0);
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The sky's colour right behind the word, whose middle is 46% of the way down. */
export const behindWord = (look: Look) => mix(look.sky[1], look.sky[2], (0.46 - STOPS[1]) / (STOPS[2] - STOPS[1]));

/** Light ink on a dark sky, dark ink on a light one, pushed toward white or black while the sky is between the two. */
export function inkFor(look: Look): Colour {
  const back = luminance(behindWord(look)), dark = back > BALANCE;
  let ink = dark ? look.ink.dark : look.ink.light;
  for (let i = 0; i < 12 && contrast(luminance(ink), back) < 6; i++) ink = mix(ink, dark ? [0, 0, 0] : [1, 1, 1], 0.25);
  return ink;
}

const css = (c: Colour) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
export function paintPage(look: Look) {
  const { style } = document.documentElement;
  look.sky.forEach((c, i) => style.setProperty(`--sky-${i}`, css(c)));
  style.setProperty('--ink', css(inkFor(look)));
}
