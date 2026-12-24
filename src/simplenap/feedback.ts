import { type State, check } from './form';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $<HTMLFormElement>('form');
const message = $<HTMLTextAreaElement>('message');
const email = $<HTMLInputElement>('email');
const phone = $<HTMLInputElement>('phone');
const failed = $('failed');
const button = form.querySelector('button')!;
const reason = failed.querySelector('span')!;
const usualReason = reason.textContent;

// The app opens /simplenap/feedback?app=1.2.0&android=16. Anything that doesn't look like a version is ignored.
const query = new URLSearchParams(location.search);
const version = (name: string) => query.get(name)?.match(/^[A-Za-z0-9.-]{1,20}$/)?.[0];
const app = version('app');
const android = version('android');
if (!phone.value) phone.value = [app && `SimpleNap ${app}`, android && `Android ${android}`].filter(Boolean).join(', ');

// The browser would cut a long paste short without saying so. The script says so instead.
message.removeAttribute('maxlength');

const show = (state: State, why = usualReason) => {
  reason.textContent = why;
  failed.hidden = state !== 'failed';
  $('missing').hidden = state !== 'missing';
  $('long').hidden = state !== 'long';
  $('email-error').hidden = state !== 'email';
  message.toggleAttribute('aria-invalid', false);
  email.toggleAttribute('aria-invalid', false);
  if (state === 'missing' || state === 'long') message.setAttribute('aria-invalid', 'true');
  if (state === 'email') email.setAttribute('aria-invalid', 'true');

  if (state === 'sent') {
    $('write').hidden = true;
    $('sent').hidden = false;
    document.title = 'Feedback sent: SimpleNap';
    scrollTo(0, 0);
    $('sent').querySelector('h1')!.focus();
  } else if (state === 'failed') failed.focus();
  else if (state === 'email') email.focus();
  else if (state !== 'ready') message.focus();
};

let sending = false;
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (sending) return;
  const problem = check({ message: message.value, email: email.value.trim() });
  if (problem) return show(problem);

  sending = true;
  show('ready');
  const body = new FormData(form);
  button.disabled = true;
  button.textContent = 'Sending…';
  let state: State = 'failed';
  let why = usualReason;
  try {
    const response = await fetch(form.action, { method: 'POST', body, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
    if (response.status === 429) why = 'Too many messages came from your connection. Your text is still here, so please try again in 10 minutes.';
    else state = ((await response.json()) as { state: State }).state;
  } catch {
    // Offline, too slow, or not an answer from the function: the message may not have been sent.
  }
  sending = false;
  button.disabled = false;
  button.textContent = 'Send feedback';
  show(state, why);
});
