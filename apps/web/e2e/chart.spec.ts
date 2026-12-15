import { expect, test } from "@playwright/test";

// A long chart written for this test (not from any published song): 8 verses.
const CHORDS = ["G", "C", "Em", "D"];
const LONG = [
  "{title: Long chart test}",
  ...Array.from({ length: 8 }, (_, v) => [
    `{start_of_verse: Verse ${v + 1}}`,
    ...Array.from(
      { length: 4 },
      (_, l) =>
        `[${CHORDS[l % 4]}]Line ${l + 1} of verse ${v + 1} [${CHORDS[(l + 1) % 4]}]goes here`,
    ),
    "{end_of_verse}",
  ]).flat(),
  "{comment: The last line}",
].join("\n");

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
] as const) {
  test(`a long chart pages to its end without scrolling the page at ${width} by ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("button", { name: "Library" }).click();
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Name").fill("Long chart test");
    await page.getByLabel("Type").selectOption({ label: "Song" });
    await page.locator("label", { hasText: "Known" }).click();
    await page.locator("label", { hasText: "Major" }).click();
    await page.getByRole("tab", { name: "Chart" }).click();
    await page.getByLabel("Chord chart").fill(LONG);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("button", { name: "Long chart test" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Practice", exact: true }).click();
    await page.getByRole("button", { name: "Start session" }).click();
    // The chart opens by itself.
    const chart = page.getByRole("region", {
      name: "Chart for Long chart test",
    });
    await expect(chart).toBeVisible();

    const measure = () =>
      page.evaluate(() => {
        const doc = document.documentElement;
        const area = document.querySelector(
          ".session__score .chart__viewport",
        ) as HTMLElement;
        const box = area.getBoundingClientRect();
        const lines = [
          ...area.querySelectorAll(".chart__line, .chart__comment"),
        ].map((l) => l.getBoundingClientRect());
        const visible = (r: DOMRect) =>
          r.left >= box.left - 1 &&
          r.right <= box.right + 1 &&
          r.bottom <= box.bottom + 1;
        const last = lines[lines.length - 1] as DOMRect;
        const chord = area.querySelector(".chart__chord") as HTMLElement;
        const words = area.querySelector(".chart__words") as HTMLElement;
        const next = document.querySelector(
          '.session__score button[aria-label="Next page"]',
        ) as HTMLButtonElement | null;
        const actions = document.querySelector(
          ".session footer",
        ) as HTMLElement;
        return {
          pageScrolls:
            doc.scrollHeight > window.innerHeight ||
            doc.scrollWidth > window.innerWidth,
          // Nothing is cut off at the bottom of a column.
          nothingCut: lines.every(
            (r) => r.bottom <= box.bottom + 1 || r.left >= box.right - 1,
          ),
          lastInView: visible(last),
          paged: next !== null,
          atEnd: next === null || next.disabled,
          chordPx: parseFloat(getComputedStyle(chord).fontSize),
          wordsPx: parseFloat(getComputedStyle(words).fontSize),
          // No line is wider than its column.
          fits: [...area.querySelectorAll(".chart__line")].every(
            (l) =>
              (l as HTMLElement).scrollWidth <=
              (l as HTMLElement).clientWidth + 1,
          ),
          actionsTop: actions.getBoundingClientRect().top,
        };
      });

    const first = await measure();
    expect(first).toMatchObject({
      pageScrolls: false,
      nothingCut: true,
      lastInView: false,
      paged: true,
      atEnd: false,
      fits: true,
    });
    expect(first.chordPx).toBeGreaterThanOrEqual(28);
    expect(first.wordsPx).toBeGreaterThanOrEqual(28);
    await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();

    // ↓ turns a page; keep going until the last line is in view.
    for (let i = 0; i < 20 && !(await measure()).atEnd; i++) {
      await page.keyboard.press("ArrowDown");
    }
    const end = await measure();
    expect(end).toMatchObject({
      pageScrolls: false,
      atEnd: true,
      lastInView: true,
      nothingCut: true,
    });
    // The action bar never moved.
    expect(end.actionsTop).toBe(first.actionsTop);

    // ↑ goes back to the first page.
    for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowUp");
    await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();
  });
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`autoscroll moves only the chart area (${reducedMotion} motion)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.emulateMedia({ reducedMotion });
    await page.goto("/");
    await page.getByRole("button", { name: "Library" }).click();
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel("Name").fill("Scroll test");
    await page.getByLabel("Type").selectOption({ label: "Song" });
    await page.locator("label", { hasText: "Known" }).click();
    await page.locator("label", { hasText: "Major" }).click();
    await page.getByRole("tab", { name: "Chart" }).click();
    // A short song, so the chart moves quickly.
    await page
      .getByLabel("Chord chart")
      .fill(LONG.replace("{title", "{duration: 0:12}\n{title"));
    await page.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("button", { name: "Scroll test" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Practice", exact: true }).click();
    await page.getByRole("button", { name: "Start session" }).click();
    await expect(
      page.getByRole("region", { name: "Chart for Scroll test" }),
    ).toBeVisible();

    const state = () =>
      page.evaluate(() => {
        const area = document.querySelector(
          ".session__score .chart__viewport",
        ) as HTMLElement;
        const top = area.getBoundingClientRect().top;
        const first = [
          ...area.querySelectorAll<HTMLElement>(".chart__line"),
        ].find((l) => l.getBoundingClientRect().bottom > top + 1);
        const doc = document.documentElement;
        return {
          scrollTop: area.scrollTop,
          firstLine: first?.textContent ?? "",
          pageScrolls:
            doc.scrollHeight > window.innerHeight || window.scrollY > 0,
          actionsTop: (
            document.querySelector(".session footer") as HTMLElement
          ).getBoundingClientRect().top,
        };
      });

    await page.keyboard.press(" ");
    await expect(page.getByRole("button", { name: /Done/ })).toBeEnabled();
    // Turn to page 2, then start: it carries on from the page in view.
    await page.keyboard.press("ArrowDown");
    const onPage2 = await state();
    await page.keyboard.press("a");
    await expect(page.getByText("Speed 100%")).toBeVisible();
    const started = await state();
    expect(started.firstLine).toBe(onPage2.firstLine);

    await expect
      .poll(async () => (await state()).scrollTop, { timeout: 8000 })
      .toBeGreaterThan(started.scrollTop + 40);
    const moving = await state();
    expect(moving.pageScrolls).toBe(false);
    expect(moving.actionsTop).toBe(started.actionsTop);

    // Logging stops it where it is.
    await page.keyboard.press("2");
    await expect(
      page.getByRole("button", { name: "Autoscroll" }),
    ).toHaveAttribute("aria-pressed", "false");
    const stopped = (await state()).scrollTop;
    await page.waitForTimeout(600);
    expect((await state()).scrollTop).toBe(stopped);
  });
}
