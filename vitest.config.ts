import { defineConfig } from 'vitest/config';

// One `npm test` runs every workspace. Each project has its own config.
export default defineConfig({
  test: {
    projects: ['packages/core', 'apps/web'],
  },
});
