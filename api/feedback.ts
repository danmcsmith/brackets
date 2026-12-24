// Emails one message from the feedback form to the owner. It keeps nothing, and logs no message text or addresses.
import { type State, type Values, KINDS, PHONE_MAX, check, closedMarkup, formMarkup } from '../src/simplenap/form.js';
import { FEEDBACK_OPEN, fillParts } from '../src/simplenap/parts.js';

const PAGE = '/simplenap/feedback';
const MAX_BYTES = 16 * 1024;

type Settings = { RESEND_API_KEY?: string; FEEDBACK_TO?: string; FEEDBACK_FROM?: string };

const answer = (request: Request, status: number, state: State | 'closed', values?: Values): Response => {
  const headers = { 'Cache-Control': 'no-store', Vary: 'Accept' };
  const closed = state === 'closed';
  if (request.headers.get('accept')?.includes('application/json')) return Response.json({ state: closed ? 'failed' : state }, { status, headers });
  // The form was sent without JavaScript, so the answer is a page.
  const title = closed ? 'Feedback opens soon: SimpleNap' : state === 'sent' ? 'Feedback sent: SimpleNap' : 'Not sent: feedback about SimpleNap';
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>${title}</title>
    <link rel="icon" href="/simplenap/icon.svg" type="image/svg+xml" />
    <link rel="stylesheet" href="/simplenap/site.css" />
  </head>
  <body>
    <!-- part:header -->
    <main id="main" class="sheet">
      <!-- form -->
    </main>
    <!-- part:footer -->
  </body>
</html>`;
  // The typed text goes in last, and through a function, so nothing in it is read as a part or a pattern.
  const page = fillParts(html, PAGE, { feedbackOpen: !closed }).replace('<!-- form -->', () => (closed ? closedMarkup : formMarkup(state, values)));
  return new Response(page, { status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
};

const fromThisSite = (request: Request): boolean => {
  const { headers } = request;
  const site = headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? new URL(request.url).host;
  try {
    return new URL(headers.get('origin') ?? '').host === host;
  } catch {
    return false;
  }
};

/** The form's fields, or null if the request is too big or isn't a form. */
const readForm = async (request: Request): Promise<FormData | 'big' | null> => {
  if (Number(request.headers.get('content-length')) > MAX_BYTES) return 'big';
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    const reader = request.body?.getReader();
    for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
      size += part.value.byteLength;
      // Stop reading, but don't cancel: Node 26 may still be adding to the body, and that would then fail outside this function.
      if (size > MAX_BYTES) return 'big';
      chunks.push(part.value);
    }
    return await new Response(new Blob(chunks), { headers: { 'Content-Type': request.headers.get('content-type') ?? '' } }).formData();
  } catch {
    return null;
  }
};

const sha256 = async (text: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), (b) => b.toString(16).padStart(2, '0')).join('');

const sendEmail = async ({ kind, message, email, phone }: Values, settings: Settings, post: typeof fetch): Promise<boolean> => {
  const { RESEND_API_KEY: key, FEEDBACK_TO: to, FEEDBACK_FROM: from } = settings;
  if (!key || !to || !from) {
    console.error('feedback: a setting is missing');
    return false;
  }
  const body = JSON.stringify({
    from,
    to: [to],
    subject: `SimpleNap feedback: ${KINDS[kind]}`,
    text: `About: ${KINDS[kind]}\nApp version and phone: ${phone || 'not given'}\nEmail: ${email || 'not given'}\n\nMessage from the form:\n${message}\n`,
    ...(email && { reply_to: email }),
  });
  try {
    const response = await post('https://api.resend.com/emails', {
      method: 'POST',
      // The same message sent twice, by a double tap or a retry, arrives once.
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': await sha256(body) },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`feedback: the email service answered ${response.status}`);
    return response.ok;
  } catch {
    console.error('feedback: the email service could not be reached');
    return false;
  }
};

export const handleFeedback = async (request: Request, settings: Settings, post: typeof fetch = fetch, open = FEEDBACK_OPEN): Promise<Response> => {
  if (request.method === 'GET' || request.method === 'HEAD') return new Response(null, { status: 303, headers: { Location: PAGE } });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD, POST' } });
  if (!open) return answer(request, 503, 'closed');
  if (!fromThisSite(request)) return answer(request, 403, 'failed');

  const form = await readForm(request);
  if (form === 'big') return answer(request, 413, 'long');
  if (!form) return answer(request, 400, 'failed');

  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === 'string' ? value.replace(/\r\n?/g, '\n') : '';
  };
  const kind = text('kind');
  const values: Values = {
    kind: Object.hasOwn(KINDS, kind) ? (kind as Values['kind']) : 'other',
    // Control characters have no place in a plain-text email. Tabs and line breaks do.
    message: text('message').replace(/[\0-\x08\x0b-\x1f\x7f]/g, ''),
    email: text('email').trim(),
    phone: text('phone').replace(/[\0-\x1f\x7f\s]+/g, ' ').trim().slice(0, PHONE_MAX),
  };
  // People can't see this field, so only a program fills it in.
  if (text('more')) return answer(request, 400, 'failed', values);

  const problem = check(values);
  if (problem) return answer(request, 422, problem, values);
  return (await sendEmail({ ...values, message: values.message.trim() }, settings, post))
    ? answer(request, 200, 'sent')
    : answer(request, 502, 'failed', values);
};

export default { fetch: (request: Request) => handleFeedback(request, process.env) };
