import { expect, test } from '@playwright/test';
import { addItems } from './helpers';

test('complete a 15 minute session using only the keyboard', async ({ page }) => {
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

  const session = page.locator('.session');
  await expect(session).toHaveAttribute('data-phase', 'ready');
  // From here on, keys only. Blur so no button holds focus.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  // Item 1: Space to start, let time run out, 1 = Nailed it, wait out Logging.
  await page.keyboard.press('Space');
  await expect(session).toHaveAttribute('data-phase', 'playing');
  await page.clock.fastForward('05:00');
  await expect(session).toHaveAttribute('data-phase', 'time-up');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('1');
  await expect(session).toHaveAttribute('data-phase', 'logging');
  await page.clock.fastForward(4000);
  await expect(session).toHaveAttribute('data-phase', 'up-next');
  await page.keyboard.press('Space');

  // Item 2: the pedal. Page Down starts, Page Down logs Done and moves on.
  await expect(page.getByText('Item 2 of 3')).toBeVisible();
  await page.keyboard.press('PageDown');
  await page.clock.fastForward('02:00');
  await page.keyboard.press('PageUp');
  await expect(session).toHaveAttribute('data-phase', 'paused');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageDown');
  await expect(session).toHaveAttribute('data-phase', 'up-next');
  await page.keyboard.press('PageDown');

  // Item 3: 3 = Struggled.
  await expect(page.getByText('Item 3 of 3')).toBeVisible();
  await page.keyboard.press('Space');
  await page.keyboard.press('3');
  await page.clock.fastForward(4000);
  await expect(session).toHaveAttribute('data-phase', 'wrap-up');
});
