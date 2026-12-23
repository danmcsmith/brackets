/** The colours of one moment. The page and the 3D scene both read them, so they always match. */
export interface Sky {
  top: string;
  middle: string;
  bottom: string;
  ink: string;
  key: { colour: string; strength: number };
  fill: { sky: string; ground: string; strength: number };
}

export const day: Sky = {
  top: '#6fb4e0',
  middle: '#98cdea',
  bottom: '#cfe8ee',
  ink: '#12294a',
  key: { colour: '#fff0d6', strength: 3.1 },
  fill: { sky: '#dceeff', ground: '#e2c9a8', strength: 0.75 },
};

export function paintPage(sky: Sky) {
  const { style } = document.documentElement;
  style.setProperty('--sky-top', sky.top);
  style.setProperty('--sky-middle', sky.middle);
  style.setProperty('--sky-bottom', sky.bottom);
  style.setProperty('--ink', sky.ink);
}
