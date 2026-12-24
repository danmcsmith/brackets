import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { fillParts } from '../src/simplenap/parts';

const page = readFileSync('simplenap/index.html', 'utf8');

it('says "Coming soon" twice, and has no badge, while there is no Play address', () => {
  const html = fillParts(page, '/simplenap', '');
  expect(html.match(/Coming soon to Google Play/g)).toHaveLength(2);
  expect(html).not.toContain('google-play-badge');
});

it('swaps both lines for the badge once there is one', () => {
  const html = fillParts(page, '/simplenap', 'https://play.google.com/store/apps/details?id=example');
  expect(html).not.toContain('Coming soon');
  expect(html.match(/Get it on Google Play/g)).toHaveLength(2);
  expect(html).toContain('class="plain" href="#day"');
});

it('leaves no unfilled part or bracketed note', () => {
  expect(fillParts(page, '/simplenap')).not.toMatch(/part:|\[[^\]]*(owner|confirm|date)/i);
});

it('keeps to the wording rules', () => {
  const text = fillParts(page, '/simplenap').replace(/<!doctype[^>]*>|<[^>]+>/gi, ' ');
  expect(text).not.toMatch(/—|!|\b(he|she|his|her)\b|Brackets LLC|#1|\bbest\b|trusted by/i);
});
