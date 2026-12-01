import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Four pages of blank staves written for the tests, copy-protected like a
// Finale export (print allowed, copy not). See e2e/fixtures/make-pdf-fixture.py.
const PDF = fileURLToPath(new URL('./fixtures/test-staves.pdf', import.meta.url));
const PAGES = 4;

/** Adds a Known song with the fixture PDF as its score. */
async function addPdfSong(page: Page, name: string) {
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name').fill(name);
  await page.locator('label', { hasText: 'Known' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  await page.getByLabel('Attach a file').setInputFiles(PDF);
  const preview = page.getByRole('img', { name: 'Score preview' });
  await expect(preview.locator('canvas')).toHaveCount(PAGES, {
    timeout: 15_000,
  });
  await expect(page.getByText('PDF: no playback')).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  // Wait for the save to land before moving on.
  await expect(page.getByRole('button', { name })).toBeVisible();
}

/** Dark pixels on a drawn page: the staff lines and title are really there. */
function inkOn(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const canvas = document.querySelector(sel) as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    if (context === null) return 0;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i] ?? 255) < 128 && (data[i + 3] ?? 0) > 128) dark++;
    }
    return dark;
  }, selector);
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
] as const) {
  test(`a multi-page pdf scrolls to its last page without scrolling the page at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await addPdfSong(page, 'Staff test');

    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start session' }).click();
    await page.getByRole('button', { name: 'Score' }).click();
    const score = page.getByRole('img', { name: 'Score for Staff test' });
    await expect(score.locator('canvas')).toHaveCount(PAGES, {
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: 'Play' })).toHaveCount(0);
    expect(await inkOn(page, '.session__score canvas[data-page="1"]')).toBeGreaterThan(1000);

    const measure = () =>
      page.evaluate(() => {
        const doc = document.documentElement;
        const area = document.querySelector('.session__score .score__viewport') as HTMLElement;
        const box = area.getBoundingClientRect();
        const pages = [...area.querySelectorAll('canvas')].map((c) => c.getBoundingClientRect());
        const last = pages[pages.length - 1] as DOMRect;
        const actions = document.querySelector('.session footer') as HTMLElement;
        return {
          pageScrolls: doc.scrollHeight > window.innerHeight || doc.scrollWidth > window.innerWidth,
          scrolls: area.scrollHeight > area.clientHeight,
          wider: pages.some((r) => r.right > box.right + 1),
          // Pages fill the area's width (nothing cut off, nothing left over).
          fitted: pages.every((r) => Math.abs(r.width - area.clientWidth) <= 1),
          lastInView: last.bottom <= box.bottom + 1 && last.bottom > box.top,
          atBottom: area.scrollTop + area.clientHeight >= area.scrollHeight - 1,
          actionsTop: actions.getBoundingClientRect().top,
        };
      });

    const first = await measure();
    expect(first).toMatchObject({
      pageScrolls: false,
      scrolls: true,
      wider: false,
      fitted: true,
      atBottom: false,
    });

    // ↓ scrolls the PDF; keep going until the last page's end is in view.
    for (let i = 0; i < 80 && !(await measure()).atBottom; i++) {
      await page.keyboard.press('ArrowDown');
    }
    const end = await measure();
    expect(end).toMatchObject({
      pageScrolls: false,
      atBottom: true,
      lastInView: true,
      wider: false,
    });
    // The action bar never moved.
    expect(end.actionsTop).toBe(first.actionsTop);
    expect(await inkOn(page, `.session__score canvas[data-page="${PAGES}"]`)).toBeGreaterThan(1000);
  });
}

test('an attached pdf opens offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await addPdfSong(page, 'Offline staves');
  // The first visit installs the worker; a reload puts the page under its control.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Offline staves' }).click();
  await page.getByRole('tab', { name: 'Score' }).click();
  const preview = page.getByRole('img', { name: 'Score preview' });
  await expect(preview.locator('canvas')).toHaveCount(PAGES, {
    timeout: 15_000,
  });
  await expect(page.getByText("That PDF couldn't be opened")).toHaveCount(0);
  expect(await inkOn(page, 'canvas[data-page="1"]')).toBeGreaterThan(1000);
  await context.setOffline(false);
});
