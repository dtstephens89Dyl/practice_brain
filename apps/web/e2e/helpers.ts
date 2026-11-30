import type { Page } from '@playwright/test';

/** Adds items through the Library screen. Fixtures are written for the tests. */
export async function addItems(
  page: Page,
  items: { name: string; known?: boolean; tempo?: number; target?: number }[],
) {
  await page.getByRole('button', { name: 'Library' }).click();
  for (const item of items) {
    await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByLabel('Name').fill(item.name);
    if (item.known) await page.locator('label', { hasText: 'Known' }).click();
    if (item.tempo !== undefined)
      await page.getByLabel('Tempo (bpm)', { exact: true }).fill(String(item.tempo));
    if (item.target !== undefined)
      await page.getByLabel('Target tempo (bpm)').fill(String(item.target));
    await page.getByRole('button', { name: 'Save' }).click();
  }
}

export const SAMPLE_ITEMS = [
  { name: 'A Dorian, position 5', tempo: 112, target: 132 },
  { name: 'Minor blues lick in A', known: true, tempo: 90 },
  { name: 'Spider exercise', tempo: 80, target: 120 },
  { name: 'C major, CAGED shape E', known: true, tempo: 100 },
  { name: 'Travis picking pattern', known: true },
  { name: 'Sweep arpeggio drill', tempo: 60, target: 100 },
];
