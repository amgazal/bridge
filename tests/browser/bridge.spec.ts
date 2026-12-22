import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { DEMO_OFFER_LETTER as letter } from '../../src/data/demoOfferLetter';

const personal = {
  ...DEMO_STATE,
  demoMode: false,
  profile: { ...DEMO_STATE.profile, major: 'Example Studies' },
};
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('bridge.state'));
async function seed(page: Page, path: string) {
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('bridge.state', JSON.stringify(s)), personal);
  await page.goto(path);
  await expect(page.locator('h1')).toBeVisible();
}
async function clear(page: Page) {
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByText('Clear my data').click();
  await expect(page).toHaveURL(/profile$/);
}

test('onboarding, pathway, worksheet autosave and dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/profile$/);
  await page.locator('button[type=submit]').click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await page.locator('select').nth(1).selectOption('bachelors');
  await page.locator('select').nth(2).selectOption('junior');
  await page.locator('input').nth(1).fill('Example Studies');
  await page.locator('input').nth(2).fill('4');
  await page.locator('input[type=date]').fill('2028-05-20');
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/internship$/);
  const i = personal.cpt.internship;
  for (const [label, value] of Object.entries({
    Employer: i.employer,
    Role: i.role,
    'Street address': i.addressStreet,
    City: i.addressCity,
    'ZIP code': i.addressZip,
    'Internship start date': i.startDate,
    'Internship end date': i.endDate,
    'Hours per week': i.hoursPerWeek,
  }))
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.locator('select').selectOption('MA');
  await page.locator('textarea').fill(i.roleDescription);
  await page.getByRole('radio').first().check();
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/pathway$/);
  await page.getByText('I have read this').click();
  await page.goto('/cpt-prep');
  await page.locator('textarea').first().fill('Synthetic study plan');
  await page.reload();
  await expect(page.locator('textarea').first()).toHaveValue('Synthetic study plan');
  await page.goto('/dashboard');
  await expect(page.locator('h1')).toContainText('Example Studies');
  await expect(page.locator('.next-action__title')).toHaveText('Check your offer letter');
  await expect(page.getByText('2 of 4 stages you control')).toBeVisible();
});
test('demo and previews preserve the personal journey', async ({ page }) => {
  await seed(page, '/');
  const before = await stored(page);
  await page.getByText('Try the demo').click();
  await page.locator('a.workflow-card').first().click();
  await expect(page.locator('input').nth(1)).toHaveValue('Information Science');
  await page.getByText('Exit demo').click();
  await expect(page.locator('input').nth(1)).toHaveValue('Example Studies');
  expect(await stored(page)).toBe(before);
  for (const id of ['campus-job', 'opt']) {
    await page.goto('/journeys');
    await page.locator('a[href="/journeys/' + id + '"]').click();
    await expect(page.getByText('This journey is a preview', { exact: true })).toBeVisible();
    await page.goto('/dashboard');
    await expect(page.locator('.journey-summary__title')).toContainText('internship offer');
  }
});
test('sample stays local, edits invalidate it, saved results exclude excerpts', async ({
  page,
}) => {
  let requests = 0;
  await page.route('**/api/**', (route) => {
    requests++;
    return route.abort();
  });
  await seed(page, '/offer-letter');
  await page.getByText('Try demo offer letter').first().click();
  await expect(page.locator('.score__value')).toContainText('86');
  await expect(page.locator('[data-status=missing]')).toContainText(/address/i);
  await page.locator('textarea').fill(letter + ' synthetic confidential');
  await expect(page.locator('.readiness')).toHaveCount(0);
  await page.getByRole('button', { name: 'Check locally' }).click();
  await expect(page.locator('.analysis-source')).toContainText('local');
  expect(requests).toBe(0);
  expect(await stored(page)).not.toMatch(/synthetic confidential|Daniel Okafor|Amara|evidence/);
  await page.reload();
  await expect(page.locator('textarea')).toHaveValue('');
  await expect(page.locator('.score__value')).toContainText('86');
  await page.goto('/internship');
  await page.getByLabel('Employer', { exact: true }).fill('Another example');
  await page.locator('button[type=submit]').click();
  await expect(page.locator('h1')).toContainText('internship offer');
  await page.goto('/offer-letter');
  await expect(page.locator('.readiness')).toHaveCount(0);
});
test('clear removes personal and legacy data during a delayed AI request', async ({ page }) => {
  await seed(page, '/offer-letter');
  await page.evaluate(() => {
    localStorage.setItem('bridge.state.v2', '{}');
    localStorage.setItem('other.app', 'untouched');
  });
  let release!: () => void;
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/**', async (route) => {
    await delay;
    await route.fulfill({ status: 503, json: { ok: false, code: 'not-configured' } });
  });
  await page.locator('textarea').fill(letter);
  const started = page.waitForRequest('**/api/**');
  await page.getByRole('button', { name: 'Send to Claude' }).click();
  expect((await started).postDataJSON()).toEqual({ letterText: letter });
  await clear(page);
  release();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/profile$/);
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual({ 'other.app': 'untouched' });
});
test('drawer contains keyboard focus and restores it', async ({ page }) => {
  await seed(page, '/cpt-prep');
  const trigger = page.locator('.guided-question__help').first();
  await trigger.click();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('dialog').getByText('Close', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Close help')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});
test('accessible mobile workflows and demo banner', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 });
  await seed(page, '/');
  await page.getByText('Try the demo').click();
  await expect(page.getByText('Exit demo')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  for (const path of [
    '/',
    '/journeys',
    '/profile',
    '/internship',
    '/pathway',
    '/dashboard',
    '/offer-letter',
    '/cpt-prep',
    '/journeys/opt',
    '/journeys/campus-job',
  ]) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    if (path === '/offer-letter') await page.getByText('Try demo offer letter').first().click();

    const results = await new AxeBuilder({ page }).analyze();
    expect
      .soft(
        results.violations.map((v) => [v.id, v.nodes[0].target[0]]),
        path,
      )
      .toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  }
});

test('unsupported profiles cannot reach personalized actions', async ({ page }) => {
  await seed(page, '/profile');
  await page.locator('select').first().selectOption('J-1');
  await expect(page.getByRole('alert')).toContainText('Cornell F-1');
  await expect(page.locator('button[type=submit]')).toBeDisabled();
  await page.evaluate((s) => localStorage.setItem('bridge.state', JSON.stringify(s)), {
    ...personal,
    profile: { ...personal.profile, university: 'Example College' },
  });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/profile$/);
  await expect(page.getByRole('alert')).toContainText('Cornell F-1');
});

test('missing credentials fall back locally after explicit consent', async ({ page }) => {
  await seed(page, '/offer-letter');
  await page.locator('textarea').fill(letter);
  const response = page.waitForResponse('**/api/analyze-offer-letter');
  await page.getByRole('button', { name: 'Send to Claude' }).click();
  expect((await response).status()).toBe(503);
  await expect(page.locator('.readiness__fallback')).toContainText('not configured');
  await expect(page.locator('.score__value')).toContainText('86');
});

test('storage failure is visible and does not interrupt editing', async ({ page }) => {
  await seed(page, '/cpt-prep');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('Quota');
    };
  });
  await page.locator('textarea').first().fill('Synthetic draft');
  await expect(page.getByRole('alert')).toContainText('Browser storage failed');
  await expect(page.locator('textarea').first()).toHaveValue('Synthetic draft');
});

test('sample check cannot replace a personal result', async ({ page }) => {
  await seed(page, '/offer-letter');
  await page
    .locator('textarea')
    .fill(letter.replace('Boston office', 'Boston office, 240 Congress Street, Boston, MA 02210'));
  await page.getByRole('button', { name: 'Check locally' }).click();
  await expect(page.locator('.score__value')).toContainText('100');
  const before = await stored(page);
  await page.getByText('Try demo offer letter').first().click();
  await expect(page.locator('.score__value')).toContainText('86');
  expect(await stored(page)).toBe(before);
  await page.getByRole('button', { name: 'Exit sample' }).click();
  await expect(page.locator('.score__value')).toContainText('100');
});
test('a malformed persisted field recovers without a blank screen', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('bridge.state', JSON.stringify(s)), {
    ...personal,
    profile: { ...personal.profile, major: 42 },
  });
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/profile$/);
  await expect(page.getByLabel('University', { exact: true })).toHaveValue('Cornell University');
});

test('mocked AI quotes stay in memory and the UI ignores unsupported model prose', async ({
  page,
}) => {
  await seed(page, '/offer-letter');
  const requirements = [
    'employer-document',
    'start-date',
    'end-date',
    'hours-per-week',
    'duties',
    'employer-address',
    'signature',
  ].map((id) => ({
    id,
    status: id === 'signature' ? 'present' : 'missing',
    evidence: id === 'signature' ? 'Daniel Okafor' : null,
    explanation: 'unsupported claim',
    actionNeeded: 'unsupported claim',
  }));
  await page.route('**/api/**', (route) =>
    route.fulfill({
      json: {
        ok: true,
        model: 'example',
        analysis: {
          requirements,
          readinessScore: 100,
          summary: 'unsupported claim',
          nextAction: 'unsupported claim',
        },
      },
    }),
  );
  await page.locator('textarea').fill(letter);
  await page.getByRole('button', { name: 'Send to Claude' }).click();
  await expect(page.locator('.score__value')).toContainText('14');
  await expect(page.locator('blockquote')).toContainText('Daniel Okafor');
  await expect(page.locator('body')).not.toContainText('unsupported claim');
  expect(await stored(page)).not.toMatch(/Daniel Okafor|unsupported claim|Dear Amara/);
});

test('cancelling an opted-in request leaves the draft available for local checking', async ({
  page,
}) => {
  await seed(page, '/offer-letter');
  let finish!: () => void;
  const deferred = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route('**/api/analyze-offer-letter', async (route) => {
    await deferred;
    await route.fulfill({ status: 503, body: 'Synthetic failure' });
  });
  await page.locator('textarea').fill(letter);
  const sent = page.waitForRequest('**/api/analyze-offer-letter');
  await page.getByRole('button', { name: 'Send to Claude' }).click();
  await sent;
  await page.getByRole('button', { name: 'Cancel analysis' }).click();
  finish();
  await expect(page.locator('textarea')).toBeEnabled();
  await expect(page.locator('.readiness')).toHaveCount(0);
  await page.getByRole('button', { name: 'Check locally' }).click();
  await expect(page.locator('.analysis-source')).toContainText('local');
  await expect(page.locator('.readiness__fallback')).toHaveCount(0);
  expect(await stored(page)).toContain('"contractVersion":2');
  expect(await stored(page)).not.toMatch(/Daniel Okafor|evidence/);
});
