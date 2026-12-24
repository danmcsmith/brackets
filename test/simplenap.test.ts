import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { closedMarkup, feedbackParts } from '../src/simplenap/form';
import { FEEDBACK_OPEN, fillParts, sitemap } from '../src/simplenap/parts';
import { allowsNotes, findNote } from '../src/simplenap/policy';

const page = readFileSync('simplenap/index.html', 'utf8');

it('says "Coming soon" twice, and has no badge, while there is no Play address', () => {
  const html = fillParts(page, '/simplenap', { playUrl: '' });
  expect(html.match(/Coming soon to Google Play/g)).toHaveLength(2);
  expect(html).not.toContain('google-play-badge');
});

it('swaps both lines for the badge once there is one', () => {
  const html = fillParts(page, '/simplenap', { playUrl: 'https://play.google.com/store/apps/details?id=example' });
  expect(html).not.toContain('Coming soon');
  expect(html.match(/Get it on Google Play/g)).toHaveLength(2);
});

it('leaves no unfilled part or bracketed note', () => {
  expect(fillParts(page, '/simplenap')).not.toMatch(/part:|\[[^\]]*(owner|confirm|date)/i);
});

it('keeps to the wording rules', () => {
  const text = fillParts(page, '/simplenap').replace(/<!doctype[^>]*>|<[^>]+>/gi, ' ');
  expect(text).not.toMatch(/—|!|\b(he|she|his|her)\b|Brackets LLC|#1|\bbest\b|trusted by|nothing to buy|always free|free forever/i);
});

const pages = [['/simplenap', 'index'], ['/simplenap/feedback', 'feedback'], ['/simplenap/privacy', 'privacy']];
const build = (address: string, file: string, open: boolean) =>
  fillParts(readFileSync(`simplenap/${file}.html`, 'utf8'), address, { feedbackOpen: open, more: { ...feedbackParts(open), privacy: '' } });

it.each(pages)('links to the form from %s only while it is open', (address, file) => {
  expect(build(address, file, true).match(/<a href="\/simplenap\/feedback"/g)).toHaveLength(2);
  expect(build(address, file, false)).not.toContain('<a href="/simplenap/feedback"');
});

it('shows the form while it is open', () => {
  const html = build('/simplenap/feedback', 'feedback', true);
  expect(html).toContain('<form');
  expect(html).toContain('src="/src/simplenap/feedback.ts"');
  expect(html).not.toMatch(/noindex|opens soon/);
  expect(sitemap(true)).toContain('/simplenap/feedback<');
});

it('says that feedback opens soon while it is closed', () => {
  const html = build('/simplenap/feedback', 'feedback', false);
  expect(html).toContain(closedMarkup);
  expect(html).toContain('<meta name="robots" content="noindex" />');
  expect(html).not.toMatch(/<form|<script/);
  expect(sitemap(false)).not.toContain('/simplenap/feedback');
  expect(sitemap(false)).toContain('/simplenap/privacy');
});

it('has the form closed until email is set up', () => {
  // Change this line when the form opens.
  expect(FEEDBACK_OPEN).toBe(false);
});

it('finds a note in the policy, but not a link', () => {
  expect(findNote('Effective date: [the date]')).toBe('[the date]');
  expect(findNote('Use the [form](/simplenap/feedback).')).toBeUndefined();
});

it('stops every build with a note, unless it can only be a test', () => {
  for (const vercel of [undefined, '', 'production', 'development']) expect(allowsNotes({ command: 'build', mode: 'production', vercel })).toBe(false);
  expect(allowsNotes({ command: 'build', mode: 'production', vercel: 'preview' })).toBe(true);
  expect(allowsNotes({ command: 'build', mode: 'draft' })).toBe(true);
  expect(allowsNotes({ command: 'serve', mode: 'development' })).toBe(true);
});
