import { defineConfig } from 'vite';

export default defineConfig({
  build: { chunkSizeWarningLimit: 700 }, // three.js, which loads after the word is on screen
  plugins: [{
    name: 'first-paint',
    // The build drops this attribute. Without it, a night visitor could see a flash of the daytime sky.
    transformIndexHtml: { order: 'post', handler: (html) => html.replace(/<script type="module"(?! blocking)/, '<script type="module" blocking="render"') },
  }],
});
