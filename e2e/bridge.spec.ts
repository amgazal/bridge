import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = [
  '/', '/journeys', '/journeys/opt', '/journeys/campus-job', '/profile', '/internship', '/dashboard',
  '/pathway', '/offer-letter', '/cpt-prep', '/summary', '/privacy', '/no-such-page',
];
const API = '**/api/analyze-offer-letter';

async function startDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Northwind');
}

test('every page works under the live security policy and meets WCAG AAA contrast', async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await startDemo(page);
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'wcag2aaa', 'best-practice'])
      .analyze();
    expect(violations.map((item) => `${path}: ${item.id}`)).toEqual([]);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
    // 320 px is a 1280 px window zoomed to 400% (WCAG 1.4.10).
    const size = page.viewportSize()!;
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} at 320`).toBeLessThanOrEqual(320);
    await page.setViewportSize(size);
  }
  expect(problems).toEqual([]);
});

test('a student can go from an empty form to an approved request', async ({ page }) => {
  await page.route(API, (route) => route.fulfill({ status: 503, json: { ok: false, code: 'not-configured', message: '' } }));
  await page.goto('/journeys');
  await page.getByRole('link', { name: /I received an internship offer/ }).click();

  // Errors appear together and focus goes to the first one.
  await page.getByRole('button', { name: 'Continue to internship' }).click();
  await expect(page.getByLabel('Degree level')).toBeFocused();
  await page.getByLabel('Degree level').selectOption('bachelors');
  await page.getByLabel('Major or field of study').fill('Information Science');
  await page.getByLabel('Academic year').selectOption('junior');
  await page.getByLabel('Full-time semesters completed').fill('4');
  const year = new Date().getFullYear() + 1;
  await page.getByLabel('Expected graduation date').fill(`${year + 1}-05-20`);
  await page.getByRole('button', { name: 'Continue to internship' }).click();

  await page.getByLabel('Employer', { exact: true }).fill('Contoso Labs');
  await page.getByLabel('Role', { exact: true }).fill('Software Intern');
  await page.getByLabel('Street address').fill('1 Main Street');
  await page.getByLabel('City').fill('Boston');
  await page.getByLabel('State').selectOption('MA');
  await page.getByLabel('ZIP code').fill('02210');
  await page.getByLabel('Internship start date').fill(`${year}-06-10`);
  await page.getByLabel('Internship end date').fill(`${year}-08-12`);
  await page.getByLabel('Hours per week').fill('40');
  await page.getByLabel('Short role description').fill('Build internal tools for the platform team.');
  await page.getByLabel('Yes, I have it in writing').check();
  await page.getByRole('button', { name: 'See my pathway' }).click();

  await page.getByRole('link', { name: 'Check offer letter' }).first().click();
  await page.getByRole('textbox', { name: 'Your offer letter' }).fill(
    `Contoso Labs LLC\nhr@contoso.test\nYou will intern from June 10, ${year} to August 12, ${year}.`,
  );
  await page.getByLabel('Let Claude read it').check();
  await page.getByRole('button', { name: 'Check my letter' }).click();
  await expect(page.getByText('AI analysis is not configured')).toBeVisible();
  await expect(page.locator('.email-draft__body')).toContainText('The number of hours');

  await page.goto('/cpt-prep#submit');
  await expect(page.getByText(/Send it by/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to calendar' }).click();
  expect((await download).suggestedFilename()).toBe('cpt-dates.ics');

  await page.getByLabel('All three signatures are on it').check();
  await page.getByLabel('I’ve sent it and I’m waiting').check();
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Wait for your CPT I-20 before you start work' })).toBeVisible();
  await page.goto('/cpt-prep');
  await page.getByLabel('I have my new CPT I-20').check();
  await page.goto('/pathway');
  await expect(page.getByRole('heading', { name: 'Check your new I-20 before your first day' })).toBeVisible();
});

test('the letter only leaves the browser when the student allows it, without ID numbers', async ({ page }) => {
  const sent: string[] = [];
  await page.route(API, (route) => {
    sent.push(route.request().postData() ?? '');
    return route.fulfill({ status: 429, body: 'Too many requests' });
  });
  await startDemo(page);
  await page.goto('/offer-letter');
  const letter = 'Contoso Labs LLC. SSN 123-45-6789. You will work 40 hours per week from June 7, 2027.';
  await page.getByRole('textbox', { name: 'Your offer letter' }).fill(letter);

  await expect(page.getByLabel('Let Claude read it')).not.toBeChecked();
  await page.getByRole('button', { name: 'Check my letter' }).click();
  await expect(page.getByText('Checked in your browser')).toBeVisible();
  expect(sent).toEqual([]);

  await page.getByLabel('Let Claude read it').check();
  await page.getByRole('button', { name: 'Check my letter' }).click();
  await expect(page.getByText('The AI service is busy right now.')).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toContain('123-45-6789');

  await page.getByRole('textbox', { name: 'Your offer letter' }).fill(`${letter} More.`);
  await expect(page.getByText(/changed the letter since this check/)).toBeVisible();
});

test('the demo gives a student their own work back, and clearing removes everything', async ({ page }) => {
  await page.goto('/profile');
  await page.getByLabel('Degree level').selectOption('masters');
  await page.getByLabel('Major or field of study').fill('Hydrology');
  await page.getByLabel('Academic year').selectOption('masters-1');
  await page.getByLabel('Full-time semesters completed').fill('2');
  await page.getByLabel('Expected graduation date').fill('2028-05-20');
  await page.getByRole('button', { name: 'Continue to internship' }).click();

  await startDemo(page);
  await page.getByRole('button', { name: 'Leave demo' }).click();
  await page.goto('/profile');
  await expect(page.getByLabel('Major or field of study')).toHaveValue('Hydrology');

  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Clear my data' }).click();
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(stored).not.toContain('Hydrology');
});

test('a new student starts with nothing checked', async ({ page }) => {
  await startDemo(page);
  await expect(page.getByRole('heading', { name: 'Check your offer letter' })).toBeVisible();
  await expect(page.getByText('Nothing right now.')).toBeVisible();
  await page.goto('/offer-letter');
  await expect(page.getByText('No letter checked yet')).toBeVisible();
});

test('the calculators answer the question they ask', async ({ page }) => {
  await page.goto('/journeys/campus-job');
  await page.getByLabel('Hours per week').fill('12');
  await page.getByRole('button', { name: 'Add another job' }).click();
  await page.getByLabel('Job 2, hours per week').fill('12');
  await expect(page.getByText('24 hours a week is 4 over the limit.')).toBeVisible();

  await page.goto('/journeys/opt');
  await page.getByLabel('Program end date on your I-20').fill('2040-05-20');
  await expect(page.getByText('February 20, 2040', { exact: true })).toBeVisible();
  await expect(page.getByText('July 19, 2040', { exact: true })).toBeVisible();
});

test('help opens, keeps the keyboard inside, and gives focus back', async ({ page }) => {
  await startDemo(page);
  await page.goto('/cpt-prep');
  const help = page.getByRole('button', { name: /Need help\? How does this internship/ });
  await help.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await page.getByLabel('Flag this to raise with my adviser').check();
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(help).toBeFocused();
  await page.goto('/summary');
  await expect(page.getByText('I flagged this one to talk about.')).toBeVisible();
});
