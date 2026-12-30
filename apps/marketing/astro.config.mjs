// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
  fonts: [
    { provider: fontProviders.google(), name: 'Mona Sans', cssVariable: '--font-mona', weights: ['400 700'], styles: ['normal'], options: { experimental: { variableAxis: { wdth: [{ min: 75, max: 125 }] } } } },
  ],
  vite: {
    plugins: [tailwindcss()]
  }
});
