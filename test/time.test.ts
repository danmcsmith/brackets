import { describe, expect, it } from 'vitest';
import { createClock, momentOf, wallTime } from '../src/time/clock';
import { placeOf, sceneFor, sunAt, type SceneName } from '../src/time/sun';

const scene = (tz: string, date: string, time: string) => sceneFor(createClock(`?tz=${tz}&date=${date}&time=${time}`).sun());
/** The scenes of one whole day, in order, without repeats. */
function wholeDay(tz: string, date: string, minutes = 5) {
  const seen: SceneName[] = [];
  for (let m = 0; m < 1440; m += minutes) {
    const s = scene(tz, date, `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
    if (seen.at(-1) !== s) seen.push(s);
  }
  return seen;
}

describe('the sun', () => {
  // Published by timeanddate.com and the US Naval Observatory: the sun's centre is 0.83 degrees down at sunrise and sunset.
  it.each([
    ['London, June solstice sunrise', '2026-06-21T03:43:00Z', 51.5, -0.1],
    ['London, June solstice sunset', '2026-06-21T20:21:00Z', 51.5, -0.1],
    ['New York, December solstice sunrise', '2026-12-21T12:17:00Z', 40.7, -74],
    ['New York, December solstice sunset', '2026-12-21T21:32:00Z', 40.7, -74],
  ])('%s', (_, at, lat, lon) => expect(sunAt(Date.parse(at), lat, lon).height).toBeCloseTo(-0.83, 0));
});

describe('an ordinary day', () => {
  it.each([
    ['03:00', 'night'], ['07:00', 'sunrise'], ['12:00', 'day'], ['19:10', 'sunset'], ['23:00', 'night'],
  ])('New York in March at %s is %s', (time, name) => expect(scene('America/New_York', '2026-03-20', time)).toBe(name));

  it('goes round in order', () =>
    expect(wholeDay('America/New_York', '2026-10-05')).toEqual(['night', 'sunrise', 'day', 'sunset', 'night']));

  it('stays night, without a jump, through midnight', () => {
    const a = createClock('?tz=Europe/Paris&date=2026-03-01&time=23:59').sun(), b = createClock('?tz=Europe/Paris&date=2026-03-02&time=00:01').sun();
    expect([sceneFor(a), sceneFor(b)]).toEqual(['night', 'night']);
    expect(Math.abs(a.height - b.height)).toBeLessThan(0.5);
  });

  it('never jumps: the sun and the morning both move smoothly all day', () => {
    for (const tz of ['Asia/Tokyo', 'Arctic/Longyearbyen', 'UTC']) {
      const from = Date.parse('2026-05-10T00:00:00Z');
      let last = createClock(`?tz=${tz}`, () => from).sun();
      for (let m = 1; m <= 1440; m++) {
        const next = createClock(`?tz=${tz}`, () => from + m * 60000).sun();
        expect(Math.abs(next.height - last.height)).toBeLessThan(0.4);
        expect(Math.abs(next.morning - last.morning)).toBeLessThan(0.05);
        last = next;
      }
    }
  });
});

describe('clock changes', () => {
  it('moves sunrise by an hour on the clock when summer time starts', () => {
    // London changed on 29 March 2026.
    expect(scene('Europe/London', '2026-03-28', '05:40')).toBe('sunrise');
    expect(scene('Europe/London', '2026-03-29', '05:40')).toBe('night');
    expect(scene('Europe/London', '2026-03-29', '06:40')).toBe('sunrise');
  });
  it('reads clocks on both sides of a change', () => {
    expect(momentOf(Date.UTC(2026, 2, 28, 12), 'Europe/London')).toBe(Date.UTC(2026, 2, 28, 12));
    expect(momentOf(Date.UTC(2026, 2, 29, 12), 'Europe/London')).toBe(Date.UTC(2026, 2, 29, 11));
  });
  it('copes with a time that the change skips', () => {
    const ms = momentOf(Date.UTC(2026, 2, 8, 2, 30), 'America/New_York');
    expect(Math.abs(wallTime(ms, 'America/New_York') - Date.UTC(2026, 2, 8, 2, 30))).toBeLessThanOrEqual(3600000);
  });
});

describe('the southern half of the world', () => {
  it('has long days in December and short ones in June', () => {
    expect(scene('Australia/Sydney', '2026-12-21', '18:30')).toBe('day');
    expect(scene('Australia/Sydney', '2026-06-21', '18:30')).toBe('night');
  });
  it('still has its sunrise in the morning', () =>
    expect(wholeDay('Australia/Sydney', '2026-06-21')).toEqual(['night', 'sunrise', 'day', 'sunset', 'night']));
});

describe('the far north', () => {
  it('has no night in summer', () => {
    const day = wholeDay('Arctic/Longyearbyen', '2026-06-21');
    expect(new Set(day)).toEqual(new Set(['day']));
    expect(wholeDay('Europe/Helsinki', '2026-06-21')).toContain('sunset');
  });
  it('has no day in winter', () => expect(new Set(wholeDay('Arctic/Longyearbyen', '2026-12-21'))).toEqual(new Set(['night'])));
  it('goes from sunrise straight to sunset when the sun stays low', () =>
    expect(wholeDay('Atlantic/Reykjavik', '2026-12-21')).toEqual(['night', 'sunrise', 'sunset', 'night']));
});

describe('a zone that belongs to no place', () => {
  it.each([
    ['05:59', 'night'], ['06:01', 'sunrise'], ['07:59', 'sunrise'], ['08:01', 'day'], ['17:59', 'day'],
    ['18:01', 'sunset'], ['19:59', 'sunset'], ['20:01', 'night'], ['00:00', 'night'], ['23:59', 'night'],
  ])('UTC at %s is %s', (time, name) => {
    expect(placeOf('UTC')).toBeUndefined();
    expect(scene('UTC', '2026-04-04', time)).toBe(name);
  });
});

describe('the address', () => {
  it('runs faster with ?speed=', () => {
    let now = Date.parse('2026-01-01T00:00:00Z');
    const clock = createClock('?tz=UTC&time=06:00&speed=3600', () => now), start = clock.moment();
    now += 2000;
    expect(clock.moment() - start).toBe(7200000);
  });
  it('ignores what it cannot read', () => {
    const now = Date.parse('2026-01-01T10:00:00Z');
    expect(createClock('?tz=Mars/Base&time=99:99&date=soon&speed=fast', () => now).moment()).toBe(now);
  });
  it('knows old zone names', () => expect(placeOf('Asia/Calcutta')).toEqual(placeOf('Asia/Kolkata')));
  it('has a place for every zone the browser can name', () => {
    const missing = Intl.supportedValuesOf('timeZone').filter((z) => z.includes('/') && !z.startsWith('Etc/') && !placeOf(z));
    expect(missing).toEqual([]);
  });
});
