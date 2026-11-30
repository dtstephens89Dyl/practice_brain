import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy / waitFor wait up to 3 s, so a busy CI runner doesn't make them flaky.
configure({ asyncUtilTimeout: 3000 });

afterEach(() => {
  cleanup();
});
