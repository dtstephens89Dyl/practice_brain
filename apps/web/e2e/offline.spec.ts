import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test('manifest and service worker are registered', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifest = (await (await page.request.get(href ?? '')).json()) as {
    name: string;
    display: string;
    icons: { sizes: string }[];
  };
  expect(manifest.name).toBe('Practice Brain');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((i) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
  const scope = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return registration.scope;
  });
  expect(scope).toMatch(/\/$/);
});

test('app loads and lists items while offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addItems(page, [{ name: 'A Dorian, position 5', tempo: 112, target: 132 }]);
  // Wait for the save to land in IndexedDB before reloading, or the reload can cut it off.
  await expect(page.getByText('A Dorian, position 5')).toBeVisible();
  // The first visit installs the worker; a reload puts the page under its control.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Brain' })).toBeVisible();
  await page.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByText('A Dorian, position 5')).toBeVisible();
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start session' })).toBeEnabled();
  await context.setOffline(false);
});
