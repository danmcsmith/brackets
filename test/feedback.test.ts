import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { handleFeedback } from '../api/feedback';
import { check, isEmail } from '../src/simplenap/form';

const settings = { RESEND_API_KEY: 'key-secret', FEEDBACK_TO: 'owner@example.test', FEEDBACK_FROM: 'form@example.test' };
const accepted = () => vi.fn<typeof fetch>(async () => Response.json({ id: '1' }));
let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => { log = vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

const request = (fields: Record<string, string>, { headers = {}, json = true } = {}) => {
  const body = new FormData();
  for (const [name, value] of Object.entries({ kind: 'problem', message: 'It stopped.', email: '', phone: '', more: '', ...fields })) body.set(name, value);
  return new Request('https://site.test/api/feedback', {
    method: 'POST', body, headers: { Origin: 'https://site.test', Accept: json ? 'application/json' : 'text/html', ...headers },
  });
};
const sentTo = (post: ReturnType<typeof accepted>, call = 0) => JSON.parse(post.mock.calls[call][1]!.body as string);
const ask = async (req: Request, post = accepted(), using: object = settings, open = true) => {
  const response = await handleFeedback(req, using, post, open);
  return { response, body: await response.text(), post };
};

it('emails a message as plain text and says so', async () => {
  const { response, body, post } = await ask(request({ kind: 'idea', message: 'Two\r\nlines', email: 'parent@example.test', phone: 'SimpleNap 1.2, Android 16' }));
  expect(response.status).toBe(200);
  expect(body).toBe('{"state":"sent"}');
  const email = sentTo(post);
  expect(email).toMatchObject({ from: settings.FEEDBACK_FROM, to: [settings.FEEDBACK_TO], subject: 'SimpleNap feedback: An idea', reply_to: 'parent@example.test' });
  expect(email.text).toBe('About: An idea\nApp version and phone: SimpleNap 1.2, Android 16\nEmail: parent@example.test\n\nMessage from the form:\nTwo\nlines\n');
  expect(email).not.toHaveProperty('html');
});

it('leaves out Reply-To when no address is given', async () => {
  const email = sentTo((await ask(request({}))).post);
  expect(email).not.toHaveProperty('reply_to');
  expect(email.text).toBe('About: A problem\nApp version and phone: not given\nEmail: not given\n\nMessage from the form:\nIt stopped.\n');
});

it.each(['a@b.test\r\nBcc: c@d.test', 'a@b.test\nx', 'not an address', 'a@b', 'a@@b.test', 'a@b.test,c@d.test'])('refuses the address %j', async (email) => {
  const { response, body, post } = await ask(request({ email }));
  expect(response.status).toBe(422);
  expect(body).toBe('{"state":"email"}');
  expect(post).not.toHaveBeenCalled();
});

it('puts line breaks from the phone field on one line, and cuts it to 120 characters', async () => {
  const { text } = sentTo((await ask(request({ phone: `Pixel\r\nBcc: x ${'y'.repeat(200)}` }))).post);
  const line = text.match(/phone: (.*)\n/)[1];
  expect(line).toMatch(/^Pixel Bcc: x y+$/);
  expect(line).toHaveLength(120);
});

it.each([['', 'missing'], [' \n ', 'missing'], ['x'.repeat(4001), 'long']])('refuses a message that is missing or too long', async (message, state) => {
  const { response, body, post } = await ask(request({ message }));
  expect(response.status).toBe(422);
  expect(JSON.parse(body).state).toBe(state);
  expect(post).not.toHaveBeenCalled();
});

it('accepts 4,000 characters of any language, with line breaks counted once', async () => {
  expect((await ask(request({ message: '眠'.repeat(4000) }))).response.status).toBe(200);
  expect((await ask(request({ message: 'a\r\n'.repeat(2000) }))).response.status).toBe(200);
});

it('refuses more than 16 KB, with or without a declared length', async () => {
  expect((await ask(request({ message: 'x'.repeat(17_000) }))).response.status).toBe(413);
  expect((await ask(request({}, { headers: { 'Content-Length': '99999' } }))).response.status).toBe(413);
});

it('stops reading soon after 16 KB', async () => {
  let pulls = 0;
  const endless = new ReadableStream<Uint8Array>({ pull: (controller) => { pulls += 1; controller.enqueue(new Uint8Array(1024)); } });
  const req = new Request('https://site.test/api/feedback', { method: 'POST', body: endless, duplex: 'half', headers: { Origin: 'https://site.test', 'Content-Type': 'multipart/form-data; boundary=x' } } as RequestInit);
  expect((await ask(req)).response.status).toBe(413);
  expect(pulls).toBeLessThan(20);
});

it.each([
  { Origin: 'https://other.test' }, { Origin: 'null' }, { Origin: '' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' },
])('refuses another site: %j', async (headers) => {
  const { response, post } = await ask(request({}, { headers: headers as Record<string, string> }));
  expect(response.status).toBe(403);
  expect(post).not.toHaveBeenCalled();
});

it('refuses a filled hidden field without claiming to have sent it', async () => {
  const { body, post } = await ask(request({ more: 'spam' }));
  expect(body).toBe('{"state":"failed"}');
  expect(post).not.toHaveBeenCalled();
});

it('never says "sent" when the email service refuses, fails or has no settings', async () => {
  const refuses = vi.fn<typeof fetch>(async () => Response.json({ message: `can't send to ${settings.FEEDBACK_TO}` }, { status: 403 }));
  const breaks = vi.fn<typeof fetch>(async () => { throw new Error(settings.FEEDBACK_TO); });
  for (const { response, body } of [await ask(request({}), refuses), await ask(request({}), breaks), await ask(request({}), accepted(), {})]) {
    expect(response.status).toBe(502);
    expect(body).toBe('{"state":"failed"}');
  }
});

it('keeps private things out of logs and answers', async () => {
  const refuses = vi.fn<typeof fetch>(async () => new Response(settings.FEEDBACK_TO, { status: 500 }));
  const { body } = await ask(request({ message: 'private words', email: 'parent@example.test' }), refuses);
  const logged = JSON.stringify(log.mock.calls);
  expect(log).toHaveBeenCalled();
  for (const secret of ['private words', 'parent@example.test', ...Object.values(settings)]) expect(logged).not.toContain(secret);
  for (const secret of Object.values(settings)) expect(body).not.toContain(secret);
});

it('gives a repeated message the same key, so it arrives once', async () => {
  const post = accepted();
  await ask(request({}), post);
  await ask(request({}), post);
  await ask(request({ message: 'Another' }), post);
  const keys = post.mock.calls.map((call) => new Headers(call[1]!.headers).get('Idempotency-Key'));
  expect(keys[0]).toBe(keys[1]);
  expect(keys[0]).not.toBe(keys[2]);
});

it('answers with a page when there is no JavaScript, and keeps what was typed', async () => {
  const typed = { kind: 'idea', message: '</textarea><script>alert(1)</script> $& <!-- part:header -->', phone: '"><b>x' };
  const { response, body } = await ask(request(typed, { json: false }), accepted(), {});
  expect(response.headers.get('content-type')).toContain('text/html');
  expect(body).toContain('&#60;/textarea&#62;&#60;script&#62;alert(1)&#60;/script&#62; $&#38; &#60;!-- part:header --&#62;');
  expect(body).toContain('value="&#34;&#62;&#60;b&#62;x"');
  expect(body).toContain('value="idea" checked');
  expect(body).toMatch(/id="failed" role="alert" tabindex="-1" autofocus/);
  expect(body).not.toContain('<script>');
  expect(body).toMatch(/id="sent" hidden/);
  const sent = (await ask(request({}, { json: false }))).body;
  expect(sent).toMatch(/id="write" hidden/);
  expect(sent).toMatch(/id="sent">/);
});

it('sends other visitors to the form, and survives nonsense', async () => {
  const get = await handleFeedback(new Request('https://site.test/api/feedback'), settings);
  expect([get.status, get.headers.get('location')]).toEqual([303, '/simplenap/feedback']);
  expect((await handleFeedback(new Request('https://site.test/api/feedback', { method: 'PUT' }), settings)).status).toBe(405);
  const nonsense = new Request('https://site.test/api/feedback', { method: 'POST', body: '{}', headers: { Origin: 'https://site.test', 'Content-Type': 'application/json' } });
  expect((await ask(nonsense)).response.status).toBe(400);
});

it('sends nothing and never says "sent" while the form is closed', async () => {
  for (const json of [true, false]) {
    const { response, body, post } = await ask(request({}, { json }), accepted(), settings, false);
    expect(response.status).toBe(503);
    expect(post).not.toHaveBeenCalled();
    expect(body).not.toMatch(/"sent"|Feedback sent/);
    expect(body).toContain(json ? '{"state":"failed"}' : 'Feedback opens soon');
    expect(body).not.toContain('<form');
  }
});

it('checks addresses only for a sensible format', () => {
  for (const good of ['a@b.co', 'first.last+tag@sub.example.co.uk', "o'neil@example.test"]) expect(isEmail(good), good).toBe(true);
  for (const bad of ['a@b..com', 'a..b@c.com', '.a@b.com', 'a.@b.com', 'a@.b.com', 'a@b.com.', 'a@b', '@b.com', 'a@', '..@b.com']) expect(isEmail(bad), bad).toBe(false);
  expect(check({ message: 'x', email: '' })).toBeNull();
});
