import { existsSync, readFileSync } from 'node:fs';
import { marked } from 'marked';
import { defineConfig } from 'vite';
import { formMarkup } from './src/simplenap/form.ts';
import { BADGE, PLAY_URL, fillParts } from './src/simplenap/parts.ts';

/** The policy, as a page. A note in [brackets] waits for the owner, so it may be previewed but never published. */
const privacy = (): string => {
  const text = readFileSync('src/simplenap/privacy.md', 'utf8');
  const note = text.match(/\[[^\]]+\](?!\()/)?.[0];
  if (note && process.env.VERCEL_ENV === 'production') throw new Error(`src/simplenap/privacy.md still has a note to fill in: ${note}`);
  return marked.parse(text, { async: false });
};

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 700, // three.js, which loads after the word is on screen
    assetsInlineLimit: 0, // the SimpleNap pages' security policy allows no data: addresses
    modulePreload: { polyfill: false }, // with two scripts, this would become an extra file for the home page to load
    rollupOptions: {
      input: ['index.html', 'simplenap/index.html', 'simplenap/feedback.html', 'simplenap/privacy.html'],
      output: {
        // api/feedback.ts links to this style sheet too, so its address can't change with its contents.
        assetFileNames: ({ names }) =>
          names.includes('site.css') ? 'simplenap/site.css' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  plugins: [{
    name: 'first-paint',
    // The build drops this attribute. Without it, a night visitor could see a flash of the daytime sky.
    transformIndexHtml: {
      order: 'post',
      handler: (html, { path }) => path === '/index.html' ? html.replace(/<script type="module"(?! blocking)/, '<script type="module" blocking="render"') : html,
    },
  }, {
    name: 'simplenap-parts',
    buildStart() {
      if (PLAY_URL && !existsSync(`public${BADGE}`)) this.error(`Add Google's official badge at public${BADGE}`);
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { path }) => path.startsWith('/simplenap')
        ? fillParts(html, path.replace(/(\/index)?\.html$/, ''), PLAY_URL, { form: formMarkup(), privacy: privacy() })
        : html,
    },
  }],
});
