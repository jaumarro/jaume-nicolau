import { defineConfig } from 'astro/config';

// Vercel sets this to the custom domain once one is added, and to the vercel.app URL until then.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'jaume-nicolau.vercel.app';

export default defineConfig({
  site: `https://${productionHost}`,
  // Lets the dev server answer through an ngrok tunnel, for checking on a phone.
  vite: { server: { allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app'] } },
});
