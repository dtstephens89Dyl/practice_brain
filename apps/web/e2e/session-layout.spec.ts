import { expect, test } from '@playwright/test';
import { SAMPLE_ITEMS, addItems } from './helpers';

for (const [width, height, timerPx] of [
  [1440, 900, 128],
  [1024, 768, 96],
] as const) {
  test(`session screen has no scroll at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await addItems(page, SAMPLE_ITEMS);
    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start session' }).click();
    await expect(page.getByRole('button', { name: 'Start item' })).toBeVisible();

    const check = async () => {
      const m = await page.evaluate(() => {
        const doc = document.documentElement;
        const box = (sel: string) =>
          (document.querySelector(sel) as HTMLElement).getBoundingClientRect();
        const sheet = document.querySelector('.session__sheet') as HTMLElement;
        // Everything visible on the session screen sits inside the window.
        const outside = [...document.querySelectorAll('.session *')]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(
            ({ r }) =>
              r.width > 0 &&
              (r.bottom > window.innerHeight + 1 ||
                r.right > window.innerWidth + 1 ||
                r.top < 0 ||
                r.left < 0),
          )
          .map(({ el }) => el.className);
        return {
          pageScrolls: doc.scrollHeight > window.innerHeight || doc.scrollWidth > window.innerWidth,
          sheetFits: sheet.scrollHeight <= sheet.clientHeight + 1,
          outside,
          // The readouts end above the action bar.
          readoutsClear: box('.session__readouts').bottom <= box('.session__actions').top,
          timer: parseFloat(
            getComputedStyle(document.querySelector('.timer') as HTMLElement).fontSize,
          ),
        };
      });
      expect(m).toEqual({
        pageScrolls: false,
        sheetFits: true,
        outside: [],
        readoutsClear: true,
        timer: timerPx,
      });
    };

    await check();
    await page.getByRole('button', { name: 'Start item' }).click();
    await expect(page.getByRole('button', { name: 'Nailed it' })).toBeVisible();
    await check();
    const keys = await page.locator('.action--log').evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { w: r.width, h: r.height };
      }),
    );
    for (const k of keys) {
      expect(k.w).toBeGreaterThanOrEqual(160);
      expect(k.h).toBeGreaterThanOrEqual(96);
    }
  });
}
