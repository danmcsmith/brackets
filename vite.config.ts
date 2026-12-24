import { existsSync } from 'node:fs';
import { defineConfig } from 'vite';
import { BADGE, PLAY_URL, fillParts } from './src/simplenap/parts.ts';

export default defineConfig({
  build: {
    chunkSizeWarningLimit: 700, // three.js, which loads after the word is on screen
    assetsInlineLimit: 0, // the SimpleNap pages' security policy allows no data: addresses
    rollupOptions: { input: ['index.html', 'simplenap/index.html'] },
  },
  plugins: [{
    name: 'first-paint',
    // The build drops this attribute. Without it, a night visitor could see a flash of the daytime sky.
    transformIndexHtml: { order: 'post', handler: (html) => html.replace(/<script type="module"(?! blocking)/, '<script type="module" blocking="render"') },
  }, {
    name: 'simplenap-parts',
    buildStart() {
      if (PLAY_URL && !existsSync(`public${BADGE}`)) this.error(`Add Google's official badge at public${BADGE}`);
    },
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { path }) => path.startsWith('/simplenap') ? fillParts(html, path.replace(/(\/index)?\.html$/, '')) : html,
    },
  }],
});
