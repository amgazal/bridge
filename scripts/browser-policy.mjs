import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: process.env.BRIDGE_BROWSER });
try {
  for (const folder of ['dist', 'dist-staging']) {
    const headers = Object.fromEntries(
      readFileSync(folder + '/_headers', 'utf8')
        .trim()
        .split('\n')
        .slice(1)
        .map((line) => {
          const separator = line.indexOf(':');
          return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
        }),
    );
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    const origin = 'https://synthetic-bridge.invalid';
    let external = 0;
    let errors = 0;
    page.on('pageerror', () => errors++);
    await page.addInitScript(() => {
      window.violations = [];
      document.addEventListener('securitypolicyviolation', (e) =>
        window.violations.push([e.violatedDirective, e.blockedURI.slice(0, 60), e.lineNumber]),
      );
    });
    // Intercept every request before DNS. Never submit an account or contact a project.
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) {
        external++;
        return route.abort();
      }
      const file = /^\/(assets\/[\w.-]+|favicon\.svg)$/.test(url.pathname)
        ? url.pathname
        : '/index.html';
      return route.fulfill({ headers, path: folder + file });
    });
    const staging = folder === 'dist-staging';
    await page.goto(origin + (staging ? '/account' : '/'));
    await page.locator('h1').first().waitFor({ timeout: 10000 });
    if (staging) {
      await page.getByText(/saved to the staging server/).waitFor({ timeout: 3000 });
      assert.equal(await page.getByRole('heading', { name: 'Sign in' }).count(), 1);
    }
    assert.deepEqual(await page.evaluate(() => window.violations), []);
    assert.equal(errors, 0);
    assert.equal(external, 0);
    console.log(folder + ' static shell rendered with generated headers and no external requests');
    await context.close();
  }
} finally {
  await browser.close();
}
