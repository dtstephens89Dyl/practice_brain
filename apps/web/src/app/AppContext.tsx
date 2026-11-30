import type { Repositories } from '@practice-brain/core';
import { createContext, useContext, type ReactNode } from 'react';

/** What screens need from the outside world: the repositories and the clock. */
export interface AppServices {
  repositories: Repositories;
  now: () => Date;
  /** A fresh RNG seed for the session generator (core never picks its own). */
  newSeed: () => number;
}

/** The real services: IndexedDB, the system clock and random seeds. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

const AppContext = createContext<AppServices | null>(null);

export function AppProvider({ services, children }: { services: AppServices; children: ReactNode }) {
  return <AppContext.Provider value={services}>{children}</AppContext.Provider>;
}

export function useServices(): AppServices {
  const ctx = useContext(AppContext);
  if (ctx === null) throw new Error('useServices must be used inside <AppProvider>');
  return ctx;
}
