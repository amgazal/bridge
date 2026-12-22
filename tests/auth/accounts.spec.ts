import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readCode } from '../local/mail';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function signup(page: Page) {
  const email = crypto.randomUUID() + '@example.test';
  const password = crypto.randomUUID();
  await page.goto('/account');
  await button(page, 'Create account').click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await button(page, 'Create account').click();
  await page.getByLabel('Code from your email').fill(await readCode(email, 'Confirm'));
  await button(page, 'Verify email').click();
  await expect(page.getByText('Signed in as ' + email)).toBeVisible();
  return { email, password };
}
async function logout(page: Page) {
  await page.goto('/account');
  await button(page, 'Sign out').click();
  await expect(button(page, 'Sign in')).toBeVisible();
}
async function login(page: Page, email: string, password: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel(/Password/).fill(password);
  await button(page, 'Sign in').click();
}
async function profile(page: Page, major: string) {
  await page.goto('/profile');
  await page.locator('select').nth(1).selectOption('bachelors');
  await page.locator('select').nth(2).selectOption('junior');
  await page.locator('input').nth(1).fill(major);
  await page.locator('input').nth(2).fill('4');
  await page.locator('input[type=date]').fill('2028-05-20');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/internship$/);
}
test('guest, two accounts, restoration, failed login and clear remain separate', async ({
  page,
}) => {
  await profile(page, 'Guest fixture');
  const guest = () => page.evaluate(() => localStorage.getItem('bridge.state'));
  const before = await guest();
  const { email, password } = await signup(page);
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('');
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/bridge_write') && r.request().method() === 'POST' && r.ok(),
  );
  await profile(page, 'Account fixture');
  await saved;
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('Account fixture');
  await logout(page);
  await login(page, email, crypto.randomUUID());
  await expect(page.getByText(/Unable to continue/)).toBeVisible();
  await signup(page);
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('');
  await logout(page);
  await login(page, email, password);
  await expect(button(page, 'Sign out')).toBeVisible();
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('Account fixture');
  page.once('dialog', (d) => d.accept());
  const cleared = page.waitForResponse(
    (r) => r.url().endsWith('/bridge_write') && r.request().method() === 'POST' && r.ok(),
  );
  await button(page, 'Clear my data').click();
  await cleared;
  await page.reload();
  await expect(page.locator('input').nth(1)).toHaveValue('');
  await logout(page);
  expect(await guest()).toBe(before);
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('Guest fixture');
});
test('recovery grant stays outside the app and new password works', async ({ page }) => {
  const { email } = await signup(page);
  await logout(page);
  await button(page, 'Request reset code').click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await button(page, 'Request reset code').click();
  await page.getByLabel('Code from your email').fill(await readCode(email, 'Reset'));
  const password = crypto.randomUUID();
  await page.getByLabel(/New password/).fill(password);
  await button(page, 'Reset password').click();
  await expect(page.getByText(/Password updated/)).toBeVisible();
  await login(page, email, password);
  await expect(button(page, 'Sign out')).toBeVisible();
});
test('accessible login and fail closed when verified session becomes unavailable', async ({
  page,
}) => {
  await page.goto('/account');
  await expect(button(page, 'Sign in')).toBeVisible();
  expect(
    (
      await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  await signup(page);
  await page.route('**/rest/v1/rpc/bridge_active', (route) => route.fulfill({ json: false }));
  await page.reload();
  await expect(page.getByText('Session unavailable')).toBeVisible();
  await expect(page.getByText(/Signed in as/)).toHaveCount(0);
});

test('a delayed account write cannot cross a sign-out in another tab', async ({
  page,
  context,
}) => {
  await signup(page);
  const control = await context.newPage();
  await control.goto('/account');
  await expect(button(control, 'Sign out')).toBeVisible();
  let release!: () => void;
  const paused = new Promise<void>((resolve) => {
    release = resolve;
  });
  let observed!: () => void;
  const started = new Promise<void>((resolve) => {
    observed = resolve;
  });
  await page.route('**/rest/v1/rpc/bridge_write', async (route) => {
    observed();
    await paused;
    await route.continue().catch(() => {});
  });
  await profile(page, 'Previous account');
  await started;
  await button(control, 'Sign out').click();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  const second = await signup(control);
  await expect(page.getByRole('link', { name: 'Account' })).toBeVisible();
  release();
  await page.goto('/account');
  await expect(page.getByText('Signed in as ' + second.email)).toBeVisible();
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('');
});

test('access deadline hides progress when automatic refresh is unavailable', async ({ page }) => {
  await page.clock.install();
  await signup(page);
  await page.route('**/auth/v1/token*', (route) => route.abort());
  await page.clock.fastForward(3700000);
  await expect(page.getByText('Session unavailable')).toBeVisible();
  await expect(page.getByText(/Signed in as/)).toHaveCount(0);
});

test('signed-in demo is transient and document writes omit text and evidence', async ({ page }) => {
  await signup(page);
  let writes = 0;
  let leaked = false;
  page.on('request', (req) => {
    if (req.url().endsWith('/bridge_write') && req.method() === 'POST') {
      writes++;
      if (
        /synthetic confidential|Daniel Okafor|Amara|evidence|offerLetter"/.test(
          req.postData() ?? '',
        )
      )
        leaked = true;
    }
  });
  await page.goto('/');
  await page.getByText('Try the demo').click();
  await page.locator('a.workflow-card').first().click();
  await expect(page.locator('input').nth(1)).toHaveValue('Information Science');
  await page.getByText('Exit demo').click();
  await expect(page.locator('input').nth(1)).toHaveValue('');
  expect(writes).toBe(0);
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/bridge_write') && r.request().method() === 'POST' && r.ok(),
  );
  await profile(page, 'Personal fixture');
  await saved;
  await page.goto('/offer-letter');
  const { DEMO_OFFER_LETTER } = await import('../../src/data/demoOfferLetter');
  await page.locator('textarea').fill(DEMO_OFFER_LETTER + ' synthetic confidential');
  const checked = page.waitForResponse(
    (r) =>
      r.url().endsWith('/bridge_write') &&
      r.ok() &&
      !!r.request().postData()?.includes('"statuses"'),
  );
  await button(page, 'Check locally').click();
  await checked;
  expect(leaked).toBe(false);
  await page.reload();
  await expect(page.locator('textarea')).toHaveValue('');
  await expect(page.locator('.score__value')).toContainText('86');
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toBeNull();
});
