import { expect, test } from '@playwright/test';

// A long exercise written for this test (not from any published tab): 48 bars.
const LONG = `\\title "Long test" ${Array.from({ length: 48 }, (_, i) =>
  i % 2 === 0 ? '5.3 7.3 8.3 5.2' : '7.2 8.2 5.1 7.1',
).join(' | ')}`;

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
] as const) {
  test(`a long score scrolls to its last bar without scrolling the page at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Name').fill('Long test');
    await page.locator('label', { hasText: 'Known' }).click();
    await page.getByRole('tab', { name: 'Score' }).click();
    await page.getByLabel('alphaTex').fill(LONG);
    await page.getByRole('button', { name: 'Save' }).click();

    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start session' }).click();
    await page.getByRole('button', { name: 'Score' }).click();
    const score = page.getByRole('img', { name: 'Score for Long test' });
    await expect(score.locator('svg').first()).toBeVisible({ timeout: 15_000 });
    // Let alphaTab finish drawing every system.
    await expect.poll(() => score.locator('svg').count(), { timeout: 15_000 }).toBeGreaterThan(2);

    const measure = () =>
      page.evaluate(() => {
        const doc = document.documentElement;
        const area = document.querySelector('.session__score .score__viewport') as HTMLElement;
        const box = area.getBoundingClientRect();
        const svgs = [...area.querySelectorAll('svg')].map((s) => s.getBoundingClientRect());
        const last = svgs.reduce((a, b) => (b.bottom > a.bottom ? b : a));
        return {
          pageScrolls: doc.scrollHeight > window.innerHeight || doc.scrollWidth > window.innerWidth,
          scrolls: area.scrollHeight > area.clientHeight,
          wider: svgs.some((r) => r.right > box.right + 1),
          // The end of the last system is inside the score area.
          lastInView: last.bottom <= box.bottom + 1 && last.bottom > box.top,
          atBottom: area.scrollTop + area.clientHeight >= area.scrollHeight - 1,
        };
      });

    const first = await measure();
    expect(first).toMatchObject({
      pageScrolls: false,
      scrolls: true,
      wider: false,
      atBottom: false,
    });

    // ↓ scrolls the score; keep going until the last bar is in view.
    for (let i = 0; i < 60 && !(await measure()).atBottom; i++) {
      await page.keyboard.press('ArrowDown');
    }
    expect(await measure()).toMatchObject({
      pageScrolls: false,
      atBottom: true,
      lastInView: true,
      wider: false,
    });
  });
}
