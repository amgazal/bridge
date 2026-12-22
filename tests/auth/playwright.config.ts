import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:4179';
export default defineConfig({
  testDir: '.',
  timeout: 45000,
  use: { baseURL, channel: process.env.BRIDGE_BROWSER, serviceWorkers: 'block' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4179 --strictPort',
    url: baseURL,
    cwd: process.cwd(),
  },
});
