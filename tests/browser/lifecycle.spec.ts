import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { DEMO_STATE } from '../../src/data/demoScenario';

test('discussion resolution survives reload and an edit removes it', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((state) => localStorage.setItem('bridge.state', JSON.stringify(state)), {
    ...DEMO_STATE,
    demoMode: false,
  });
  await page.goto('/cpt-prep');
  const row = page.locator('.guided-question').first();
  await row.locator('textarea').fill('Synthetic example');
  await row.getByText('Need help?').click();
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('checkbox')).toBeFocused();
  const axe = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Mark discussion resolved' }).click();
  await expect(row.getByText('Discussion resolved')).toBeVisible();
  await page.reload();
  await expect(row.getByText('Discussion resolved')).toBeVisible();
  await row.locator('textarea').fill('not sure');
  await expect(row.getByText('Uncertain')).toBeVisible();
  await expect(row.getByText('Discussion resolved')).toHaveCount(0);
});

test('a stale tab cannot overwrite newer progress and a clear ends its demo', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await page.evaluate((state) => localStorage.setItem('bridge.state', JSON.stringify(state)), {
    ...DEMO_STATE,
    demoMode: false,
  });
  await page.goto('/cpt-prep');
  await expect(page.locator('textarea').first()).toBeVisible();
  const stale = await context.newPage();
  await stale.goto('/cpt-prep');
  await expect(stale.locator('textarea').first()).toBeVisible();
  await page.locator('textarea').first().fill('Fresh synthetic progress');
  await stale.locator('textarea').first().fill('Stale synthetic progress');
  await expect(stale.getByRole('alert')).toContainText('another tab');
  await page.reload();
  await expect(page.locator('textarea').first()).toHaveValue('Fresh synthetic progress');
  await stale.goto('/');
  await stale.getByText('Try the demo').click();
  await expect(stale.getByText('Exit demo')).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByText('Clear my data').click();
  await expect(stale.getByText('Exit demo')).toHaveCount(0);
  expect(await stale.evaluate(() => localStorage.getItem('bridge.state'))).toBeNull();
});
