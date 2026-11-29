import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Browser and DOM globals that packages/core must never touch (CLAUDE.md, architecture rule 1).
const browserGlobals = [
  'window',
  'document',
  'navigator',
  'location',
  'history',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'IDBKeyRange',
  'fetch',
  'XMLHttpRequest',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'matchMedia',
  'getComputedStyle',
  'alert',
  'confirm',
  'prompt',
  'HTMLElement',
  'Element',
  'Node',
  'Event',
  'CustomEvent',
  'KeyboardEvent',
  'MouseEvent',
  'Audio',
  'AudioContext',
  'Blob',
  'File',
  'FileReader',
  'URL',
  'Worker',
  'self',
].map((name) => ({
  name,
  message: 'packages/core is pure: no DOM or browser APIs. Pass data in from apps/web.',
}));

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', '**/coverage/**'] },

  js.configs.recommended,
  ...tseslint.configs.strict,

  {
    files: ['**/*.{js,ts,tsx}'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.node } },
  },

  // Web app: browser globals and React hooks rules.
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },

  // Only apps/web/src/data/ may touch Dexie / IndexedDB (architecture rule 2).
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'dexie', message: 'Only apps/web/src/data/ may import Dexie. Use the repository interfaces.' }],
          patterns: [{ group: ['dexie/*', 'dexie-*'], message: 'Only apps/web/src/data/ may import Dexie.' }],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'indexedDB', message: 'Only apps/web/src/data/ may touch IndexedDB.' },
      ],
    },
  },

  // packages/core is pure and deterministic (architecture rules 1 and 5).
  {
    files: ['packages/core/src/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'react', message: 'packages/core is pure: no React.' },
            { name: 'react-dom', message: 'packages/core is pure: no React.' },
            { name: 'dexie', message: 'packages/core is pure: storage lives in apps/web/src/data/.' },
          ],
          patterns: [
            { group: ['react/*', 'react-dom/*', 'react-*', '@testing-library/*'], message: 'packages/core is pure: no React.' },
            { group: ['dexie/*', 'dexie-*', 'fake-indexeddb', 'fake-indexeddb/*'], message: 'packages/core is pure: no storage.' },
            { group: ['node:*'], message: 'packages/core must run anywhere: no Node built-ins.' },
          ],
        },
      ],
      'no-restricted-globals': ['error', ...browserGlobals],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'Pass `now` into core functions.' },
        { object: 'Math', property: 'random', message: 'Pass a seed into core functions.' },
        { object: 'globalThis', message: 'packages/core is pure: no global lookups.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: 'Pass `now` into core functions instead of new Date().',
        },
      ],
    },
  },
);
