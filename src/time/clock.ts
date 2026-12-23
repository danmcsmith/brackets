import { placeOf, sunAt, sunByClock, type Sun } from './sun';

const DAY = 86400000;

/** What the zone's own clocks show at this moment, written as if it were UTC. */
export function wallTime(ms: number, zone: string) {
  const parts: Record<string, number> = {};
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  });
  for (const { type, value } of format.formatToParts(ms)) parts[type] = Number(value);
  return Date.UTC(parts.year!, parts.month! - 1, parts.day!, parts.hour!, parts.minute!, parts.second!);
}

/** The moment when the zone's clocks show `wall`. A time that a clock change skips lands just after it. */
export function momentOf(wall: number, zone: string) {
  let ms = wall;
  for (let i = 0; i < 3; i++) ms += wall - wallTime(ms, zone);
  return ms;
}

const known = (zone: string | null) => {
  try {
    return zone && new Intl.DateTimeFormat('en-US', { timeZone: zone }).resolvedOptions().timeZone ? zone : undefined;
  } catch {
    return undefined;
  }
};

/** The visitor's own clock and time zone, or those asked for in the address: ?time= ?date= ?tz= ?speed= */
export function createClock(query: string, now = () => Date.now()) {
  const ask = new URLSearchParams(query);
  const zone = known(ask.get('tz')) ?? known(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? 'UTC';
  const place = placeOf(zone);
  const started = now();
  const time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(ask.get('time') ?? '');
  const date = /^\d{4}-\d\d-\d\d$/.test(ask.get('date') ?? '') ? Date.parse(ask.get('date')!) : NaN;
  const speed = Math.max(0, Number(ask.get('speed') ?? 1)) || (ask.get('speed') === '0' ? 0 : 1);

  let from = started;
  if (time || !Number.isNaN(date)) {
    const wall = wallTime(started, zone), midnight = Math.floor(wall / DAY) * DAY;
    from = momentOf(
      (Number.isNaN(date) ? midnight : date) + (time ? (Number(time[1]) * 60 + Number(time[2])) * 60000 : wall - midnight), zone,
    );
  }
  const moment = () => from + (now() - started) * speed;
  return {
    zone, speed, moment,
    sun(): Sun {
      const ms = moment();
      if (place) return sunAt(ms, place.lat, place.lon);
      const wall = wallTime(ms, zone);
      return sunByClock((wall % DAY) / 3600000 + (ms % 1000) / 3600000);
    },
  };
}
export type Clock = ReturnType<typeof createClock>;
