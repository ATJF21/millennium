// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { unified } from '@astrojs/markdown-remark';

// Color-coded math: \gold{…}, \blue{…} etc. map to CSS classes so the palette
// lives in one place (src/styles/tokens.css).
const colors = ['blue', 'teal', 'gold', 'brown', 'rose', 'muted'];
const macros = Object.fromEntries(colors.map((c) => [`\\${c}`, `\\htmlClass{c-${c}}{#1}`]));

export default defineConfig({
  site: 'https://atjf21.github.io',
  base: '/millennium',
  integrations: [react(), mdx()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkMath],
      rehypePlugins: [
      [
        rehypeKatex,
        {
          macros,
          strict: 'ignore',
          trust: (/** @type {{command: string}} */ ctx) => ctx.command === '\\htmlClass',
        },
      ],
      ],
    }),
  },
});
