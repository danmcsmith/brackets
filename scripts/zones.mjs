// Rebuilds src/time/zones.ts from the IANA time zone database (public domain), as installed on this computer.
//   node scripts/zones.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = process.argv[2] ?? '/usr/share/zoneinfo';
const read = (file) => readFileSync(`${dir}/${file}`, 'utf8').split('\n');

/** "+513030-0000731" is degrees, minutes and maybe seconds. One decimal is about 11 km: plenty for a sky. */
const degrees = (text, size) => {
  const at = 1 + size, value = +text.slice(1, at) + +text.slice(at, at + 2) / 60;
  return +((text[0] === '-' ? -1 : 1) * value).toFixed(1);
};
const places = new Map();
for (const line of read('zone.tab')) {
  if (!line || line[0] === '#') continue;
  const [, where, zone] = line.split('\t'), [, lat, lon] = where.match(/^([+-]\d+)([+-]\d+)$/);
  places.set(zone, `${degrees(lat, 2)},${degrees(lon, 3)}`);
}
// Older names, such as Asia/Calcutta, which some browsers still give.
for (const line of read('tzdata.zi')) {
  const [kind, zone, alias] = line.split(' ');
  if (kind === 'L' && alias.includes('/') && places.has(zone) && !places.has(alias)) places.set(alias, places.get(zone));
}
const byPlace = new Map();
for (const [zone, place] of places) byPlace.set(place, [...(byPlace.get(place) ?? []), zone]);
const rows = [...byPlace].map(([place, zones]) => `${place} ${zones.join(' ')}`).sort();
writeFileSync(new URL('../src/time/zones.ts', import.meta.url), `// Made by scripts/zones.mjs from the IANA time zone database, which is in the public domain. Don't edit by hand.
// Each line: latitude,longitude of the zone's main city, then every name for that zone.
export const ZONES = \`
${rows.join('\n')}
\`;
`);
console.log(`${places.size} zones`);
