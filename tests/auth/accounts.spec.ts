import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readCode } from '../local/mail';

async function checkAccessibility(page: Page) {
  await expect(page.locator('main h1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(scan.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
}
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
  await checkAccessibility(page);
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

test('consent, existing account replacement, verified cleanup and sanitized export', async ({
  page,
}) => {
  await profile(page, 'Guest example');
  await signup(page);
  await expect(button(page, 'Import guest progress')).toBeDisabled();
  await profile(page, 'Account example');
  await expect(page.getByText('Saved to account')).toBeVisible();
  await page.goto('/account');
  await expect(page.getByText('This replaces all saved account progress.')).toBeVisible();
  await expect(button(page, 'Import guest progress')).toBeDisabled();
  expect(
    (
      await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  await page.getByLabel(/I approve replacing/).check();
  await button(page, 'Import guest progress').click();
  await expect(button(page, 'Remove guest copy')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toContain(
    'Guest example',
  );
  const downloaded = page.waitForEvent('download');
  await button(page, 'Export saved progress').click();
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(await (await downloaded).path(), 'utf8');
  expect(JSON.parse(file).progress.profile.major).toBe('Guest example');
  expect(file).not.toMatch(
    /Account example|offerLetter"|evidence|access_token|refresh_token|password/,
  );
  page.once('dialog', (d) => d.accept());
  await button(page, 'Remove guest copy').click();
  await expect(page.getByText('Guest copy removed.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toBeNull();
});
test('reauthentication prevents accidental deletion and preserves guest state', async ({
  page,
}) => {
  await profile(page, 'Preserved guest');
  const { password } = await signup(page);
  await button(page, 'Delete account').click();
  await page.setViewportSize({ width: 390, height: 800 });
  await checkAccessibility(page);
  await page.getByLabel('Current password').fill(crypto.randomUUID());
  await page.getByLabel(/I understand/).check();
  await button(page, 'Permanently delete account').click();
  await expect(page.getByText(/Deletion could not/)).toBeVisible();
  await page.getByLabel('Current password').fill(password);
  await page.getByLabel(/I understand/).check();
  await button(page, 'Permanently delete account').click();
  await expect(button(page, 'Sign in')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bridge.auth'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toContain(
    'Preserved guest',
  );
});

test('offline progress recovers on reconnect without a browser progress record', async ({
  page,
  context,
}) => {
  await signup(page);
  await page.goto('/profile');
  await page.locator('select').nth(1).selectOption('bachelors');
  await page.locator('select').nth(2).selectOption('junior');
  await page.locator('input').nth(1).fill('Offline fixture');
  await page.locator('input').nth(2).fill('4');
  await page.locator('input[type=date]').fill('2028-05-20');
  await context.setOffline(true);
  await page.locator('button[type=submit]').click();
  await expect(page.getByText('Pending save')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toBeNull();
  await context.setOffline(false);
  await expect(page.getByText('Saved to account')).toBeVisible();
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('Offline fixture');
});
test('a missing acknowledgment retries with one identifier and preserves the draft', async ({
  page,
}) => {
  await signup(page);
  const requests: string[] = [];
  await page.route('**/rest/v1/rpc/bridge_write', async (route) => {
    requests.push(route.request().postDataJSON().request_id);
    if (requests.length === 1) {
      await route.fetch();
      await route.fulfill({ status: 503, json: { message: 'connection lost' } });
    } else await route.continue();
  });
  await profile(page, 'Retried fixture');
  await expect(page.getByText('Save or load failed')).toBeVisible();
  await button(page, 'Retry').click();
  await expect(page.getByText('Saved to account')).toBeVisible();
  expect(requests).toEqual([requests[0], requests[0]]);
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('Retried fixture');
});
test('tabs announce a concurrent update and support explicit draft recovery', async ({
  page,
  context,
}) => {
  await signup(page);
  await profile(page, 'Original');
  await expect(page.getByText('Saved to account')).toBeVisible();
  const peer = await context.newPage();
  await peer.goto('/profile');
  await expect(peer.locator('input').nth(1)).toHaveValue('Original');
  await profile(page, 'Remote version');
  await expect(peer.getByText(/Another tab changed/)).toBeVisible();
  await peer.locator('input').nth(1).fill('My draft');
  await peer.locator('button[type=submit]').click();
  await expect(peer.getByText(/Conflict with/)).toBeVisible();
  await button(peer, 'Review changes').click();
  await expect(peer.getByText(/This tab · My draft/)).toBeVisible();
  await expect(peer.getByText(/Saved account · Remote version/)).toBeVisible();
  await expect(peer.getByRole('heading', { name: 'Compare progress' })).toBeFocused();
  await expect(peer.locator('.version-review')).toHaveCount(2);
  await peer.setViewportSize({ width: 320, height: 640 });
  await peer.locator('.version-review summary').first().focus();
  await peer.keyboard.press('Enter');
  await peer.keyboard.press('Tab');
  const fields = peer.getByRole('region', { name: 'This tab fields' });
  await expect(fields).toBeFocused();
  await peer.keyboard.press('PageDown');
  await expect.poll(() => fields.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await peer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(
    (
      await new AxeBuilder({ page: peer })
        .include('.sync-status')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  peer.once('dialog', (d) => d.accept());
  await button(peer, 'Replace with this draft').click();
  await expect(peer.getByText('Saved to account')).toBeVisible();
  await page.goto('/profile');
  await expect(page.locator('input').nth(1)).toHaveValue('My draft');
});

test('interrupted import read-back keeps guest data and safely replays after consent', async ({
  page,
}) => {
  await profile(page, 'Original guest');
  await signup(page);
  let first = true;
  const ids: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/bridge_write') && request.method() === 'POST')
      ids.push(request.postDataJSON().request_id);
  });
  await page.route('**/rest/v1/rpc/bridge_load', async (route) => {
    if (first) {
      first = false;
      await route.fulfill({ status: 503, json: { message: 'unavailable' } });
    } else await route.continue();
  });
  await page.getByLabel(/I approve uploading/).check();
  await button(page, 'Import guest progress').click();
  await expect(page.getByText(/could not verify the import/)).toBeVisible();
  await expect(button(page, 'Remove guest copy')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toContain(
    'Original guest',
  );
  await page.getByLabel(/I approve uploading/).check();
  await button(page, 'Import guest progress').click();
  await expect(button(page, 'Remove guest copy')).toBeVisible();
  expect(ids).toEqual([ids[0], ids[0]]);
  // A newer local guest record must survive a click on the old removal control.
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('bridge.state')!);
    data.revision = crypto.randomUUID();
    data.profile.major = 'Newer guest';
    localStorage.setItem('bridge.state', JSON.stringify(data));
  });
  page.once('dialog', (d) => d.accept());
  await button(page, 'Remove guest copy').click();
  await expect(page.getByText(/Could not verify both/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('bridge.state'))).toContain('Newer guest');
});
test('failed hydration blocks writes and retry restores saved progress', async ({ page }) => {
  await signup(page);
  await profile(page, 'Restored example');
  await expect(page.getByText('Saved to account')).toBeVisible();
  await page.route(
    '**/rest/v1/rpc/bridge_load',
    (route) => route.fulfill({ status: 503, json: { message: 'offline' } }),
    { times: 1 },
  );
  await page.goto('/profile');
  await expect(page.getByText('Account progress unavailable')).toBeVisible();
  await expect(page.locator('input')).toHaveCount(0);
  await button(page, 'Retry loading').click();
  await expect(page.locator('input').nth(1)).toHaveValue('Restored example');
});

test('dashboard reminder consent, timezone, edit, withdrawal and cancellation', async ({
  page,
}) => {
  await signup(page);
  await profile(page, 'Synthetic preparation');
  await expect(page.getByText('Saved to account')).toBeVisible();
  await page.goto('/dashboard');
  await button(page, 'Add reminder').click();
  const panel = page.locator('.reminders');
  await expect(panel.getByLabel('Reminder', { exact: true })).toBeFocused();
  await page.setViewportSize({ width: 320, height: 710 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await panel.getByLabel('Reminder', { exact: true }).fill('Synthetic check');
  const future = (hours: number) =>
    new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16);
  await panel.getByLabel('Date and time').fill(future(12));
  await panel.getByLabel('Timezone').selectOption('UTC');
  await expect(button(page, 'Create reminder')).toBeDisabled();
  await panel.getByRole('checkbox').check();
  expect(
    (
      await new AxeBuilder({ page })
        .include('.reminders')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
  await button(page, 'Create reminder').click();
  await expect(panel.getByText('Synthetic check')).toBeVisible();
  await panel.getByRole('button', { name: 'Edit', exact: true }).click();
  await panel.getByLabel('Reminder', { exact: true }).fill('Rescheduled check');
  await panel.getByLabel('Date and time').fill(future(24));
  await button(page, 'Save changes').click();
  await expect(panel.getByText('Rescheduled check')).toBeVisible();
  await page.reload();
  await panel.getByRole('button', { name: 'Edit', exact: true }).click();
  await panel.getByRole('checkbox').uncheck();
  await button(page, 'Save changes').click();
  await expect(panel.getByText('Notifications off')).toBeVisible();
  await panel.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(panel.getByText('Cancelled')).toBeVisible();
  await page.goto('/account');
  const download = page.waitForEvent('download');
  await button(page, 'Export saved progress').click();
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(await (await download).path(), 'utf8');
  expect(JSON.parse(file).reminders).toMatchObject([
    { title: 'Rescheduled check', status: 'cancelled', notification_consent: false },
  ]);
  expect(file).not.toMatch(
    /relay_job|event_id|access_token|refresh_token|password|lease_token|evidence/i,
  );
});
