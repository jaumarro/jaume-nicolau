import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://jaumenicolau.dev',
  // Lets the dev server answer through an ngrok tunnel, for checking on a phone.
  vite: { server: { allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app'] } },
});
