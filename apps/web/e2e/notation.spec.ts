import { expect, test } from '@playwright/test';

// A short lick written for this test (not from any published tab).
const LICK = '\\title "Test lick" 5.3 7.3 8.3 5.2 | 7.2 8.2 5.1 7.1';

test('typed alphaTex renders notation and tab', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Test lick');
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('alphaTex').fill(LICK);

  const preview = page.getByRole('img', { name: 'Score preview' });
  // alphaTab draws SVG: a standard staff (5 lines) above a guitar tab staff (6 lines).
  await expect(preview.locator('svg').first()).toBeVisible({ timeout: 15_000 });
  await expect(preview).toContainText('Test lick');
  await expect(page.locator('.score__error')).toHaveCount(0);

  // Invalid text shows the error in words, and the item still saves with it.
  await page.getByLabel('alphaTex').fill('\\title "Broken" 5.3 (((');
  await expect(page.locator('.score__error')).toContainText(/^Line 1: /, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Test lick')).toBeVisible();
});

test('the session score toggle opens the score without moving the zones', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Test lick');
  await page.locator('label', { hasText: 'Known' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('alphaTex').fill(LICK);
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: 'Start session' }).click();
  const zones = async () =>
    Promise.all(
      ['.session__top', '.session__sheet', '.session__readouts', '.session__actions'].map((z) =>
        page.locator(z).boundingBox(),
      ),
    );
  const before = await zones();
  await page.getByRole('button', { name: 'Score' }).click();
  await expect(
    page.getByRole('img', { name: 'Score for Test lick' }).locator('svg').first(),
  ).toBeVisible({ timeout: 15_000 });
  expect(await zones()).toEqual(before);
});
