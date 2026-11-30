import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const FIXTURE = fileURLToPath(new URL('./fixtures/test-exercise.gp', import.meta.url));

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

test('imports a small test Guitar Pro file', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Test exercise');
  await page.getByRole('tab', { name: 'Score' }).click();
  // A two-track exercise written for the tests (see e2e/fixtures/make-fixtures.mjs).
  await page.getByLabel('Attach a file').setInputFiles(FIXTURE);

  const preview = page.getByRole('img', { name: 'Score preview' });
  await expect(preview.locator('svg').first()).toBeVisible({ timeout: 15_000 });
  await expect(preview).toContainText('Test exercise');
  await page.getByLabel('Track').selectOption({ label: 'Rhythm' });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Test exercise' })).toBeVisible();

  // The file is stored: it renders again from storage after a reload.
  await page.reload();
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Test exercise' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  await expect(page.getByText('test-exercise.gp')).toBeVisible();
  await expect(page.getByLabel('Track')).toHaveValue('1', { timeout: 15_000 });
  await expect(page.getByRole('img', { name: 'Score preview' }).locator('svg').first()).toBeVisible(
    { timeout: 15_000 },
  );
});

test('generates a scale and regenerates it in a new key', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Minor pentatonic');
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('Generate a scale').selectOption({ label: 'Minor pentatonic' });

  const preview = page.getByRole('img', { name: 'Score preview' });
  await expect(preview).toContainText('A minor pentatonic', { timeout: 15_000 });
  await page.getByLabel('Key').selectOption('C');
  await expect(preview).toContainText('C minor pentatonic', { timeout: 15_000 });
  await expect(page.locator('.score__error')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Minor pentatonic' })).toBeVisible();
});

test('plays a score at the item tempo with a cursor', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Test lick');
  await page.getByLabel('Tempo (bpm)', { exact: true }).fill('90');
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('alphaTex').fill(LICK);

  await expect(page.getByText('90 bpm')).toBeVisible();
  const play = page.getByRole('button', { name: 'Play' });
  // Enabled once the sound font has loaded.
  await expect(play).toBeEnabled({ timeout: 20_000 });
  await play.click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.at-cursor-beat')).toHaveCount(1);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(errors).toEqual([]);
});
