import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { DEMO_OFFER_LETTER } from '../../src/data/demoOfferLetter';

async function returning(page: Page, path: string) {
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('bridge.state', JSON.stringify(s)), {
    ...DEMO_STATE,
    demoMode: false,
  });
  await page.goto(path);
  await expect(page.locator('main h1')).toBeVisible();
}
for (const width of [320, 390, 768, 1440]) {
  test('essential workflows reflow at ' + width, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await returning(page, '/');
    for (const path of [
      '/',
      '/journeys',
      '/journeys/opt',
      '/profile',
      '/internship',
      '/pathway',
      '/dashboard',
      '/offer-letter',
      '/cpt-prep',
    ]) {
      if (path !== '/') await page.goto(path);
      await expect(page.locator('main h1')).toBeVisible();
      if (path === '/offer-letter') await page.getByText('Try demo offer letter').first().click();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        path,
      ).toBe(true);
      const nav = page.getByRole('navigation', { name: 'Main', exact: true });
      if (await nav.count()) {
        expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth), path).toBe(true);
        expect(
          await nav.locator('a').evaluateAll((links) =>
            links.every((link) => {
              const rect = link.getBoundingClientRect();
              return (
                rect.left >= 0 &&
                rect.right <= innerWidth &&
                rect.height >= 32 &&
                link.scrollWidth <= link.clientWidth + 1
              );
            }),
          ),
          path,
        ).toBe(true);
      }
    }
  });
}
test('keyboard skip, resume and preview return maintain context', async ({ page }) => {
  await returning(page, '/');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await skip.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('link', { name: 'Resume journey' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveTitle('Dashboard · Bridge');
  await expect(page.getByRole('main')).toBeFocused();
  await page.goto('/journeys/opt');
  await page.getByRole('link', { name: 'Return to dashboard' }).click();
  await expect(page.locator('.next-action__title')).toHaveText('Check your offer letter');
});
test('validation identifies and focuses the first problem', async ({ page }) => {
  await page.goto('/profile');
  await page.locator('button[type=submit]').click();
  const first = page.locator('[aria-invalid=true]').first();
  await expect(first).toBeFocused();
  await expect(first).toBeInViewport();
  expect(
    await first.evaluate((el) =>
      el
        .getAttribute('aria-describedby')
        ?.split(' ')
        .some((id) => document.getElementById(id)?.getAttribute('role') === 'alert'),
    ),
  ).toBe(true);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations.map((v) => v.id),
  ).toEqual([]);
});
test('reduced motion and adviser follow-up via keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await returning(page, '/cpt-prep');
  const trigger = page.locator('.guided-question__help').first();
  await trigger.focus();
  expect(await trigger.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Close help')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('dialog').getByRole('checkbox')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog').getByRole('checkbox')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  const item = page
    .getByRole('navigation', { name: 'Adviser follow-up' })
    .getByRole('link')
    .first();
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.guided-question').first()).toBeFocused();
  expect(
    await page
      .locator('.meter__fill')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration)),
  ).toBeLessThan(0.01);
});
test('fallback is announced and can be reached without losing the draft', async ({ page }) => {
  await returning(page, '/offer-letter');
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 503, json: { ok: false, code: 'not-configured' } }),
  );
  await page.locator('textarea').fill(DEMO_OFFER_LETTER);
  await page.getByRole('button', { name: 'Send to Claude' }).click();
  await expect(page.locator('.analysis-source')).toContainText('Local fallback');
  await expect(page.getByRole('status').filter({ hasText: 'AI unavailable' })).toContainText('86%');
  await page.getByRole('link', { name: 'View findings' }).click();
  await expect(page.locator('#findings')).toBeFocused();
  await expect(page.locator('textarea')).toHaveValue(DEMO_OFFER_LETTER);
});
