import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4178';
export default defineConfig({
  testDir: 'tests/browser',
  use: { baseURL, channel: process.env.BRIDGE_BROWSER, serviceWorkers: 'block' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4178 --strictPort',
    url: baseURL,
    env: { ANTHROPIC_API_KEY: '' },
  },
});
