import { expect, test } from '@playwright/test';

// Twelve one-note bars, written for this test.
const TUNE = Array.from({ length: 12 }, (_, i) => `${i % 5}.${6 - (i % 3)}.1`).join(' | ');

test('dragging across bars on the score makes a spot', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill('Practice tune');
  await page.getByLabel('Tempo (bpm)', { exact: true }).fill('100');
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('alphaTex').fill(TUNE);
  await page.getByRole('button', { name: 'Save' }).click();

  await page.getByRole('button', { name: 'Practice tune' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByRole('button', { name: 'Make a spot' }).click();
  const surface = page.getByRole('img', { name: 'Score preview' });
  await expect(surface.locator('svg').first()).toBeVisible();

  // Drag across the first system, left to right, on the staff.
  const viewport = page.getByTestId('score-viewport');
  await viewport.scrollIntoViewIfNeeded();
  const box = await page.evaluate(() => {
    const svgs = [...document.querySelectorAll('.at-surface svg')].map((s) =>
      s.getBoundingClientRect(),
    );
    // The first drawn system: the tallest of the first few pieces.
    const system = svgs.filter((r) => r.height > 60).sort((a, b) => a.top - b.top)[0];
    return system === undefined
      ? null
      : { x: system.x, y: system.y, w: system.width, h: system.height };
  });
  expect(box).not.toBeNull();
  if (box === null) return;
  const y = box.y + box.h * 0.6;
  await page.mouse.move(box.x + box.w * 0.62, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.w * 0.4, y, { steps: 5 });
  await page.mouse.move(box.x + box.w * 0.2, y, { steps: 5 });
  await page.mouse.up();

  const start = Number(await page.getByLabel('Start bar').inputValue());
  const end = Number(await page.getByLabel('End bar').inputValue());
  expect(start).toBeGreaterThanOrEqual(1);
  expect(end).toBeGreaterThan(start);

  await page.getByRole('button', { name: 'Save spot' }).click();
  const spot = page.getByRole('button', { name: `Practice tune · bars ${start}–${end}` });
  await expect(spot).toBeVisible();
  await expect(spot.locator('xpath=ancestor::li')).toHaveClass(/library__row--spot/);
});
