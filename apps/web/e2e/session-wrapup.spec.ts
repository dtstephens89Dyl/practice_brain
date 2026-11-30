import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test('finishing a session returns home and counts it this week', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T09:00:00') });
  await page.goto('/');
  await expect(page.getByText('0 sessions this week')).toBeVisible();
  await addItems(page, [
    { name: 'Minor blues lick in A', known: true, tempo: 90 },
    { name: 'A Dorian, position 5', tempo: 112, target: 132 },
  ]);
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: '15 min' }).click();
  await page.getByRole('button', { name: 'Start session' }).click();

  const session = page.locator('.session');
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: 'Start item' }).click();
    await page.getByRole('button', { name: 'Tempo up 4' }).click();
    await page.clock.fastForward('05:00');
    await page.getByRole('button', { name: 'Done' }).click();
    await page.clock.fastForward(4000);
    if (i === 0) await page.getByRole('button', { name: 'Next item' }).click();
  }
  await expect(session).toHaveAttribute('data-phase', 'wrap-up');
  await expect(page.getByText('Minutes played')).toBeVisible();
  await expect(page.getByText('A Dorian, position 5 112 → 116 ▲4')).toBeVisible();
  // The wrap-up fits the window like the rest of the session.
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrolls).toBe(false);

  await page.getByRole('button', { name: 'Save and finish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Practice Brain' })).toBeVisible();
  await expect(page.getByText('1 session this week')).toBeVisible();
  await expect(page.getByText(/Pick up at/)).toHaveCount(0);
});
