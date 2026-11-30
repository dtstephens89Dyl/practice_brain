import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test('export, clear, import restores the library', async ({ page: first, browser }, info) => {
  let page = first;
  await page.goto('/');
  await addItems(page, [{ name: 'Backup test scale', tempo: 90, target: 120 }]);
  await expect(page.getByRole('button', { name: 'Backup test scale' })).toBeVisible();

  await page.getByRole('button', { name: 'Home' }).click();
  await expect(page.getByText('Never exported')).toBeVisible();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^practice-brain-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();
  await expect(page.getByText(/^Last exported \d+ \w{3}$/)).toBeVisible();

  // A fresh browser profile: as if the browser data were cleared, or on a new laptop.
  const fresh = await browser.newContext({ baseURL: info.project.use.baseURL });
  page = await fresh.newPage();
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByRole('button', { name: 'Backup test scale' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Home' }).click();
  await page.getByLabel('Import backup').setInputFiles(file);
  await expect(page.getByText('This backup holds 1 item, 0 sessions, 0 score files.')).toBeVisible();
  await page.getByRole('button', { name: 'Replace my data' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Replace my data' }).click();

  await page.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByRole('button', { name: 'Backup test scale' })).toBeVisible();
});
