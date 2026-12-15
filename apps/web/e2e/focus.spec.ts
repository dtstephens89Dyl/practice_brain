import { expect, test, type Page } from '@playwright/test';

// A long exercise written for this test (not from any published tab): 48 bars.
const LONG_SCORE = `\\title "Focus score test" ${Array.from({ length: 48 }, (_, i) =>
  i % 2 === 0 ? '5.3 7.3 8.3 5.2' : '7.2 8.2 5.1 7.1',
).join(' | ')}`;

// A long chart written for this test (not from any published song): 8 verses.
const CHORDS = ['G', 'C', 'Em', 'D'];
const LONG_CHART = [
  '{title: Focus chart test}',
  ...Array.from({ length: 8 }, (_, v) => [
    `{start_of_verse: Verse ${v + 1}}`,
    ...Array.from(
      { length: 4 },
      (_, l) => `[${CHORDS[l % 4]}]Line ${l + 1} of verse ${v + 1} [${CHORDS[(l + 1) % 4]}]goes here`,
    ),
    '{end_of_verse}',
  ]).flat(),
].join('\n');

/** Where the four zones sit, to check Focus gives them back unchanged. */
function zones(page: Page) {
  return page.evaluate(() =>
    ['.session__top', '.session__sheet', '.session__readouts', '.session__actions'].map((s) => {
      const r = (document.querySelector(s) as HTMLElement).getBoundingClientRect();
      return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)];
    }),
  );
}

/** Focus's layout: the sheet's area, the bar, and whether anything spills. */
function measureFocus(page: Page, area: string) {
  return page.evaluate((selector) => {
    const doc = document.documentElement;
    const el = document.querySelector(selector) as HTMLElement;
    const box = el.getBoundingClientRect();
    const bar = document.querySelector('.session__actions') as HTMLElement;
    const barBox = bar.getBoundingClientRect();
    const keys = [...bar.querySelectorAll('button')].filter((b) => b.offsetParent !== null);
    const drawn = [...el.querySelectorAll('svg, .chart__line')].map((s) => s.getBoundingClientRect());
    // A chart's columns: where its lines start, on the page in view.
    const lefts = new Set(
      [...el.querySelectorAll('.chart__line')]
        .map((l) => l.getBoundingClientRect())
        .filter((r) => r.left >= box.left - 1 && r.left < box.right)
        .map((r) => Math.round(r.left)),
    );
    return {
      focus: document.querySelector('.session--focus') !== null,
      pageScrolls: doc.scrollHeight > window.innerHeight || doc.scrollWidth > window.innerWidth,
      // The sheet runs the full window width (less a 16 px margin each side).
      fullWidth: box.width >= window.innerWidth - 40,
      // Nothing drawn is cut off on the right (a chart's later pages sit wholly past it).
      cutOff: drawn.some((r) => r.left < box.right - 1 && r.right > box.right + 1),
      // The sheet runs down to the slim bar.
      reachesBar: Math.abs(box.bottom - barBox.top) < 2,
      barHeight: barBox.height,
      barBottom: barBox.bottom,
      barFits: bar.scrollWidth <= bar.clientWidth + 1,
      keysTall: keys.every((k) => k.getBoundingClientRect().height >= 56),
      columns: lefts.size,
      minFont: Math.min(
        ...[...bar.querySelectorAll('*')]
          .filter((n) => (n as HTMLElement).offsetParent !== null && n.childElementCount === 0)
          .filter((n) => (n.textContent ?? '').trim() !== '')
          .map((n) => parseFloat(getComputedStyle(n).fontSize)),
      ),
    };
  }, area);
}

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
] as const) {
  test(`focus fills the window with the score and gives the four zones back at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Name').fill('Focus score test');
    await page.locator('label', { hasText: 'Known' }).click();
    await page.getByLabel('Tempo (bpm)', { exact: true }).fill('120');
    await page.getByRole('tab', { name: 'Score' }).click();
    await page.getByLabel('alphaTex').fill(LONG_SCORE);
    await page.getByRole('button', { name: 'Save' }).click();

    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start session' }).click();
    await page.getByRole('button', { name: 'Score' }).click();
    const score = page.getByRole('img', { name: 'Score for Focus score test' });
    await expect.poll(() => score.locator('svg').count(), { timeout: 15_000 }).toBeGreaterThan(2);
    const before = await zones(page);

    await page.keyboard.press('f');
    await expect(page.getByRole('button', { name: 'Exit focus' })).toBeVisible();
    await page.keyboard.press(' '); // Start the item: the log keys show in the bar.
    await expect(page.getByRole('button', { name: 'Nailed it' })).toBeVisible();
    // alphaTab redraws to the new width.
    await expect
      .poll(async () => (await measureFocus(page, '.session__score .score__viewport')).cutOff, {
        timeout: 15_000,
      })
      .toBe(false);
    const inFocus = await measureFocus(page, '.session__score .score__viewport');
    expect(inFocus).toMatchObject({
      focus: true,
      pageScrolls: false,
      fullWidth: true,
      cutOff: false,
      reachesBar: true,
      barFits: true,
      keysTall: true,
      barBottom: height,
    });
    expect(inFocus.barHeight).toBeLessThan(96);
    expect(inFocus.minFont).toBeGreaterThanOrEqual(22);

    // ↓ scrolls the score inside the Focus area; the page never moves.
    await page.keyboard.press('ArrowDown');
    await expect
      .poll(() =>
        page.evaluate(
          () => (document.querySelector('.session__score .score__viewport') as HTMLElement).scrollTop,
        ),
      )
      .toBeGreaterThan(0);

    await page.getByRole('button', { name: 'Exit focus' }).click();
    await expect(page.getByRole('button', { name: 'Exit focus' })).toBeHidden();
    await expect(page.locator('.session--focus')).toHaveCount(0);
    expect(await zones(page)).toEqual(before);
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight > window.innerHeight ||
          document.documentElement.scrollWidth > window.innerWidth,
      ),
    ).toBe(false);
  });

  test(`focus fills the window with a chord chart and gives the four zones back at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.getByRole('button', { name: 'Library' }).click();
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Name').fill('Focus chart test');
    await page.getByLabel('Type').selectOption({ label: 'Song' });
    await page.locator('label', { hasText: 'Known' }).click();
    await page.locator('label', { hasText: 'Major' }).click();
    await page.getByLabel('Tempo (bpm)', { exact: true }).fill('120');
    await page.getByRole('tab', { name: 'Chart' }).click();
    await page.getByLabel('Chord chart').fill(LONG_CHART);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: 'Focus chart test' })).toBeVisible();

    await page.getByRole('button', { name: 'Practice', exact: true }).click();
    await page.getByRole('button', { name: 'Start session' }).click();
    await expect(page.getByRole('region', { name: 'Chart for Focus chart test' })).toBeVisible();
    const before = await zones(page);

    await page.getByRole('button', { name: 'Focus', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Exit focus' })).toBeVisible();
    await page.keyboard.press(' ');
    await expect(page.getByRole('button', { name: 'Nailed it' })).toBeVisible();
    const inFocus = await measureFocus(page, '.session__score .chart__viewport');
    expect(inFocus).toMatchObject({
      focus: true,
      pageScrolls: false,
      fullWidth: true,
      cutOff: false,
      reachesBar: true,
      barFits: true,
      keysTall: true,
      barBottom: height,
    });
    expect(inFocus.barHeight).toBeLessThan(96);
    expect(inFocus.minFont).toBeGreaterThanOrEqual(22);
    // Two columns on a wide window, one on a laptop.
    expect(inFocus.columns).toBe(width >= 1440 ? 2 : 1);
    // ↓ turns a page, shown in the bar.
    await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible();

    await page.keyboard.press('f');
    await expect(page.locator('.session--focus')).toHaveCount(0);
    expect(await zones(page)).toEqual(before);
  });
}
