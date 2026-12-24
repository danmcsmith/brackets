// The parts of the SimpleNap pages that repeat, or that change at launch.

/** The app's address on Google Play. Empty until release: the pages then say "Coming soon to Google Play". */
export const PLAY_URL: string = '';

/** Whether the feedback form takes messages. Closed until email is set up: see design/simplenap/README.md. */
export const FEEDBACK_OPEN: boolean = false;

/** Google's official badge, unaltered. The build stops if PLAY_URL is set and this file is missing. */
export const BADGE = '/simplenap/google-play-badge.svg';

const badge = (url: string) => `<a class="badge" href="${url}"><img src="${BADGE}" alt="Get it on Google Play" /></a>`;

const link = (href: string, label: string, page: string) =>
  `<a href="${href}"${href === page ? ' aria-current="page"' : ''}>${label}</a>`;

const hills = `<svg class="hills" viewBox="0 0 1440 210" preserveAspectRatio="none" aria-hidden="true"><path fill="#232C42" d="M0 70C240 0 507 0 747 53C960 97 1200 35 1440 18V210H0Z"/><path fill="#171D2C" d="M0 128C320 58 613 75 880 128C1093 163 1280 110 1440 92V210H0Z"/><path fill="#0E0E0E" d="M0 186C373 132 933 168 1440 150V210H0Z"/></svg>`;

const header = (page: string, open: boolean) => `<header class="top wrap">
      <a class="brand" href="/simplenap"${page === '/simplenap' ? ' aria-current="page"' : ''}><img src="/simplenap/icon.svg" alt="" width="36" height="36" />SimpleNap</a>
      <nav aria-label="Main">${link('/simplenap/privacy', 'Privacy', page)}${open ? link('/simplenap/feedback', 'Feedback', page) : ''}</nav>
    </header>`;

const footer = (page: string, open: boolean) => `<footer class="wrap">
      <div class="foot">
        <p>SimpleNap is made by <a href="/">Brackets</a> in Portland, Oregon.</p>
        <nav aria-label="Footer">${link('/simplenap/privacy', 'Privacy policy', page)}${open ? link('/simplenap/feedback', 'Feedback', page) : ''}</nav>
      </div>
      <p class="small">SimpleNap is not a medical device and does not diagnose, treat, cure, or prevent any medical condition. Its plans and typical ranges are estimates. Talk to a pediatrician or another healthcare professional for medical advice, and always follow safe-sleep guidance.</p>
    </footer>`;

/** The addresses that search engines should know. */
export const sitemap = (open = FEEDBACK_OPEN): string => {
  const pages = ['/', '/simplenap', ...(open ? ['/simplenap/feedback'] : []), '/simplenap/privacy'];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>https://brackets.name${page}</loc></url>`).join('\n')}
</urlset>
`;
};

type Options = { playUrl?: string; feedbackOpen?: boolean; more?: Record<string, string> };

/** Fills in the <!-- part:… --> comments of one page. `page` is its address, such as /simplenap. */
export const fillParts = (html: string, page: string, { playUrl = PLAY_URL, feedbackOpen = FEEDBACK_OPEN, more = {} }: Options = {}): string => {
  const parts: Record<string, string> = {
    ...more,
    header: header(page, feedbackOpen),
    footer: footer(page, feedbackOpen),
    hills,
    play: playUrl ? badge(playUrl) : '<p class="soon">Coming soon to Google Play</p>',
    closing: playUrl ? badge(playUrl) : '<h2>Coming soon to Google Play</h2>',
  };
  return html.replace(/<!-- part:(\w+) -->/g, (_, name: string) => {
    if (!(name in parts)) throw new Error(`No such part: ${name}`);
    return parts[name];
  });
};
