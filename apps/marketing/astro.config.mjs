// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  fonts: [
    { provider: fontProviders.google(), name: 'Figtree', cssVariable: '--font-figtree', weights: ['400 600'], styles: ['normal'] },
    { provider: fontProviders.google(), name: 'Newsreader', cssVariable: '--font-newsreader', weights: ['400 500'], styles: ['normal', 'italic'] },
    { provider: fontProviders.google(), name: 'IBM Plex Mono', cssVariable: '--font-plex-mono', weights: [400, 500], styles: ['normal'] },
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
