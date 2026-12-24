import { existsSync, readFileSync } from 'node:fs';
import { marked } from 'marked';
import { defineConfig } from 'vite';
import { feedbackParts } from './src/simplenap/form.ts';
import { BADGE, FEEDBACK_OPEN, PLAY_URL, fillParts, sitemap } from './src/simplenap/parts.ts';
import { allowsNotes, findNote } from './src/simplenap/policy.ts';

const policy = () => readFileSync('src/simplenap/privacy.md', 'utf8');

export default defineConfig(({ command, mode }) => ({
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
      const note = findNote(policy());
      if (note && !allowsNotes({ command, mode, vercel: process.env.VERCEL_ENV })) {
        this.error(`src/simplenap/privacy.md still has a note to fill in: ${note}. To test without publishing, use npm run build:draft`);
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { path }) => path.startsWith('/simplenap')
        ? fillParts(html, path.replace(/(\/index)?\.html$/, ''), { more: { ...feedbackParts(FEEDBACK_OPEN), privacy: marked.parse(policy(), { async: false }) } })
        : html,
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
    },
  }],
}));
