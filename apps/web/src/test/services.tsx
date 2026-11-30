import { createMemoryRepositories, type Repositories } from '@practice-brain/core';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AppProvider, type AppServices } from '../app/AppContext';
import { ThemeProvider } from '../theme/ThemeProvider';

export const TEST_NOW = new Date('2026-11-30T09:00:00.000Z');

/** In-memory repositories with real UUIDs and a clock that moves on 1 s per write. */
export function testRepositories(): Repositories {
  let t = TEST_NOW.getTime();
  return createMemoryRepositories({
    now: () => new Date((t += 1000)),
    newId: () => crypto.randomUUID(),
  });
}

/** Seeds 1, 2, 3, … so reshuffles are predictable. */
export function seedSequence(start = 1): () => number {
  let seed = start;
  return () => seed++;
}

export function testServices(overrides: Partial<AppServices> = {}): AppServices {
  return {
    repositories: testRepositories(),
    now: () => TEST_NOW,
    newSeed: seedSequence(),
    ...overrides,
  };
}

/** Renders `ui` inside the app's providers with in-memory services. */
export function renderWithServices(ui: ReactNode, services: AppServices = testServices()) {
  const result = render(
    <ThemeProvider>
      <AppProvider services={services}>{ui}</AppProvider>
    </ThemeProvider>,
  );
  return { ...result, services };
}
