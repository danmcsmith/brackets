import { ZONES } from './zones';

const RAD = Math.PI / 180;

export interface Sun {
  /** Degrees above the horizon. */
  height: number;
  /** 1 in the morning, 0 in the evening. It slides from one to the other around noon and midnight. */
  morning: number;
}
export type SceneName = 'night' | 'sunrise' | 'day' | 'sunset';

const step = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const morningFrom = (hourAngle: number) => step(-0.2, 0.2, -Math.sin(hourAngle));

/** The coordinates of a zone's main city, or nothing for zones such as UTC that belong to no place. */
export function placeOf(zone: string): { lat: number; lon: number } | undefined {
  for (const row of ZONES.split('\n')) {
    const [place, ...names] = row.split(' ');
    if (names.includes(zone)) {
      const [lat, lon] = place!.split(',').map(Number);
      return { lat: lat!, lon: lon! };
    }
  }
}

/** Where the sun stands, to about a hundredth of a degree (Astronomical Almanac, low precision). */
export function sunAt(ms: number, lat: number, lon: number): Sun {
  const days = ms / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * days) * RAD;
  const long = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const tilt = (23.439 - 0.00000036 * days) * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(long));
  const hourAngle = ((18.697374558 + 24.06570982441908 * days) * 15 + lon) * RAD - ascension;
  const height = Math.asin(
    Math.sin(lat * RAD) * Math.sin(declination) + Math.cos(lat * RAD) * Math.cos(declination) * Math.cos(hourAngle),
  );
  return { height: height / RAD, morning: morningFrom(hourAngle) };
}

/** For a zone with no place: sunrise 6 to 8, day 8 to 18, sunset 18 to 20, night for the rest. */
export function sunByClock(hours: number): Sun {
  const points = [[0, -40], [6, -6], [8, 6], [13, 50], [18, 6], [20, -6], [24, -40]] as const;
  const i = points.findIndex(([h]) => h > hours);
  const [h0, a0] = points[i - 1]!, [h1, a1] = points[i]!;
  return { height: a0 + ((a1 - a0) * (hours - h0)) / (h1 - h0), morning: morningFrom(((hours - 13) / 12) * Math.PI) };
}

export function sceneFor({ height, morning }: Sun): SceneName {
  if (height < -6) return 'night';
  if (height >= 6) return 'day';
  return morning > 0.5 ? 'sunrise' : 'sunset';
}
