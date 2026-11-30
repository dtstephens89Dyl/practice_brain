import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test("progress tab shows an item's clean tempo after a nailed entry", async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T09:00:00') });
  await page.goto('/');
  await addItems(page, [{ name: 'A Dorian, position 5', tempo: 112, target: 132 }]);

  await page.getByRole('button', { name: 'Progress', exact: true }).click();
  const row = page.getByRole('row', { name: /A Dorian, position 5/ });
  // Nothing Nailed yet: no top tempo, and % of goal uses the working tempo.
  await expect(row.getByRole('cell')).toHaveText(['◐ Learning', '112', '—', '132', '85%', '']);

  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: '15 min' }).click();
  await page.getByRole('button', { name: 'Start session' }).click();
  await page.getByRole('button', { name: 'Start item' }).click();
  await page.getByRole('button', { name: 'Clean +4' }).click();
  await page.getByRole('button', { name: 'Clean +4' }).click();
  await page.clock.fastForward('05:00');
  await page.getByRole('button', { name: 'Nailed it' }).click();
  await page.clock.fastForward(4000);
  await expect(page.locator('.session')).toHaveAttribute('data-phase', 'wrap-up');
  await page.getByRole('button', { name: 'Save and finish' }).click();

  await page.getByRole('button', { name: 'Progress', exact: true }).click();
  await expect(page.getByText('Learning items at 91% of goal')).toBeVisible();
  await expect(row.getByRole('cell').nth(2)).toHaveText('120');
  await expect(row.getByRole('cell').nth(4)).toHaveText('91%');
});
