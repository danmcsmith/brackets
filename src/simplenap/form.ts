// The feedback form: its rules and its markup. The page, its script and the function all use this file.

export const KINDS = { problem: 'A problem', idea: 'An idea', other: 'Something else' } as const;
export type Kind = keyof typeof KINDS;

export const MESSAGE_MAX = 4000;
export const PHONE_MAX = 120;

/** What the form is showing. `sent` is only ever used after the email service has accepted the message. */
export type State = 'ready' | 'missing' | 'long' | 'email' | 'failed' | 'sent';
export type Values = { kind: Kind; message: string; email: string; phone: string };

// Each side of the @ is one or more pieces with single dots between them, and the second side has at least one dot.
const PIECE = '[^\\s@<>()[\\]\\\\,;:".]+';
const EMAIL = new RegExp(`^${PIECE}(\\.${PIECE})*@${PIECE}(\\.${PIECE})+$`);

export const isEmail = (text: string) => text.length <= 254 && EMAIL.test(text);

/** The first thing wrong with a message, if there is one. */
export const check = ({ message, email }: Pick<Values, 'message' | 'email'>): 'missing' | 'long' | 'email' | null => {
  if (!message.trim()) return 'missing';
  if (message.length > MESSAGE_MAX) return 'long';
  return email && !isEmail(email) ? 'email' : null;
};

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const EMPTY: Values = { kind: 'problem', message: '', email: '', phone: '' };

/** Everything inside <main>. Each state's text is always there, hidden, so that the script only has to show it. */
export const formMarkup = (state: State = 'ready', values: Values = EMPTY): string => {
  const sent = state === 'sent';
  const show = (...states: State[]) => (states.includes(state) ? '' : ' hidden');
  const focus = (...states: State[]) => (states.includes(state) ? ' autofocus' : '');
  const invalid = (...states: State[]) => (states.includes(state) ? ' aria-invalid="true"' : '');
  const kinds = (Object.keys(KINDS) as Kind[]).map((kind) =>
    `<label class="option"><input type="radio" name="kind" value="${kind}"${kind === values.kind ? ' checked' : ''} />${KINDS[kind]}</label>`).join('');

  return `<div id="sent"${show('sent')}>
        <h1 tabindex="-1"${focus('sent')}>Feedback sent</h1>
        <p>Thank you. If you left an email address, we may write back with a question.</p>
        <p class="back"><a href="/simplenap">Back to SimpleNap</a></p>
      </div>
      <div id="write"${sent ? ' hidden' : ''}>
        <h1>Send feedback</h1>
        <p>Report a problem or suggest something. Every message goes to the person who makes SimpleNap.</p>
        <form id="form" action="/api/feedback" method="post" enctype="multipart/form-data" novalidate>
          <p class="banner" id="failed" role="alert" tabindex="-1"${show('failed')}${focus('failed')}><b>Your message wasn’t sent.</b> <span>Something went wrong on our side. Your text is still here, so please try again in a minute.</span></p>
          <fieldset><legend>What is it about?</legend><div class="options">${kinds}</div></fieldset>
          <div>
            <label for="message">Your message</label>
            <p class="hint" id="message-hint">For a problem, say what you did and what happened. Please leave out your baby’s name and health details.</p>
            <textarea id="message" name="message" required maxlength="${MESSAGE_MAX}" aria-describedby="message-hint missing long"${invalid('missing', 'long')}${focus('missing', 'long')}>
${escape(values.message)}</textarea>
            <p class="error" id="missing"${show('missing')}>Write a message before you send.</p>
            <p class="error" id="long"${show('long')}>Shorten your message to 4,000 characters or fewer.</p>
          </div>
          <div>
            <label for="email">Your email <span>(optional)</span></label>
            <p class="hint" id="email-hint">Only used to reply to you.</p>
            <input id="email" name="email" type="email" autocomplete="email" maxlength="254" value="${escape(values.email)}" aria-describedby="email-hint email-error"${invalid('email')}${focus('email')} />
            <p class="error" id="email-error"${show('email')}>Check your email address, or leave it empty.</p>
          </div>
          <div>
            <label for="phone">App version and phone <span>(optional)</span></label>
            <p class="hint" id="phone-hint">Filled in for you when you come from the app.</p>
            <input id="phone" name="phone" type="text" autocomplete="off" maxlength="${PHONE_MAX}" value="${escape(values.phone)}" aria-describedby="phone-hint" />
          </div>
          <div class="trap" aria-hidden="true"><label for="more">Leave this empty</label><input id="more" name="more" type="text" tabindex="-1" autocomplete="off" /></div>
          <button class="button" type="submit">Send feedback</button>
          <p class="small">Your message is emailed to us and used only to answer you and improve SimpleNap. <a href="/simplenap/privacy">Privacy policy</a></p>
        </form>
      </div>`;
};

/** What the page shows while the form is closed. */
export const closedMarkup = `<h1>Feedback opens soon</h1>
      <p>The form isn’t ready yet. Please check back.</p>
      <p class="back"><a href="/simplenap">Back to SimpleNap</a></p>`;

/** The parts of the feedback page that depend on whether the form is open. */
export const feedbackParts = (open: boolean): Record<string, string> => open
  ? {
      form: formMarkup(),
      feedbackTitle: 'Send feedback about SimpleNap',
      feedbackAbout: 'Report a problem with SimpleNap or suggest something. Every message goes to the person who makes the app.',
      feedbackHead: '<script type="module" src="/src/simplenap/feedback.ts"></script>',
    }
  : {
      form: closedMarkup,
      feedbackTitle: 'Feedback opens soon: SimpleNap',
      feedbackAbout: 'The form isn’t ready yet. Please check back.',
      feedbackHead: '<meta name="robots" content="noindex" />',
    };
