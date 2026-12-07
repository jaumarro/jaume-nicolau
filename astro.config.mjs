import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// Vercel sets this to the production domain; local builds fall back to the same one.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'jaumenicolau.dev';

export default defineConfig({
  site: `https://${productionHost}`,
  // The stylesheet is ~2KB; inlining it saves a render-blocking request.
  build: { inlineStylesheets: 'always' },
  // Lets the dev server answer through an ngrok tunnel, for checking on a phone.
  vite: { server: { allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app'] } },
  output: 'server',
  adapter: vercel({
    webAnalytics: { enabled: true },
  }),
});
