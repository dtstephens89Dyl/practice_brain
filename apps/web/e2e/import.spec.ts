import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Both files were written for the tests (see e2e/fixtures).
const GP = fileURLToPath(new URL('./fixtures/test-exercise.gp', import.meta.url));
const XML = fileURLToPath(new URL('./fixtures/test-scale.musicxml', import.meta.url));

test('import two score files and see both in the library', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByLabel('Import scores').setInputFiles([GP, XML]);

  await expect(page.getByRole('status')).toHaveText('Imported 2 songs.', { timeout: 20_000 });
  const list = page.getByRole('list', { name: 'Library items' });
  await expect(list.getByRole('button', { name: 'Test exercise' })).toBeVisible();
  await expect(list.getByRole('button', { name: 'Test scale' })).toBeVisible();
  await expect(list.getByText('Song')).toHaveCount(2);

  // The file is attached: it renders from storage.
  await list.getByRole('button', { name: 'Test scale' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  await expect(page.getByText('test-scale.musicxml')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Score preview' }).locator('svg').first()).toBeVisible(
    { timeout: 15_000 },
  );
});
