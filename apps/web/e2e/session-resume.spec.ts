import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test('reloading mid-session offers to pick up at the right item', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T09:00:00') });
  await page.goto('/');
  await addItems(page, [
    { name: 'Minor blues lick in A', known: true, tempo: 90 },
    { name: 'A Dorian, position 5', tempo: 112, target: 132 },
    { name: 'Spider exercise', tempo: 80, target: 120 },
  ]);
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: '15 min' }).click();
  await page.getByRole('button', { name: 'Start session' }).click();

  // Play and log the first item, then reload part way into the second.
  const session = page.locator('.session');
  await page.getByRole('button', { name: 'Start item' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.clock.fastForward(4000);
  await page.getByRole('button', { name: 'Next item' }).click();
  const second = await page.locator('.session__name').textContent();
  await page.getByRole('button', { name: 'Start item' }).click();
  await page.clock.fastForward('01:00');
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Pick up at item 2 of 3?' })).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(session).toHaveAttribute('data-phase', 'ready');
  await expect(page.getByText('Item 2 of 3')).toBeVisible();
  await expect(page.locator('.session__name')).toHaveText(second ?? '');
});
