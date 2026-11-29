import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const eslint = new ESLint({ cwd: repoRoot });

async function lintCore(code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, {
    filePath: `${repoRoot}packages/core/src/__purity_probe__.ts`,
  });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse-error');
}

describe('core purity lint', () => {
  it('fails when core imports React', async () => {
    expect(await lintCore("import React from 'react';\nexport const x = React;\n")).toContain(
      'no-restricted-imports',
    );
  });

  it('fails when core imports Dexie', async () => {
    expect(await lintCore("import Dexie from 'dexie';\nexport const x = Dexie;\n")).toContain(
      'no-restricted-imports',
    );
  });

  it('fails when core uses a DOM API', async () => {
    expect(await lintCore('export const el = document.body;\n')).toContain('no-restricted-globals');
    expect(await lintCore("export const v = localStorage.getItem('k');\n")).toContain(
      'no-restricted-globals',
    );
  });

  it('fails when core reads the clock or Math.random', async () => {
    expect(await lintCore('export const t = Date.now();\n')).toContain('no-restricted-properties');
    expect(await lintCore('export const r = Math.random();\n')).toContain(
      'no-restricted-properties',
    );
    expect(await lintCore('export const d = new Date();\n')).toContain('no-restricted-syntax');
  });

  it('passes plain TypeScript', async () => {
    expect(await lintCore('export const add = (a: number, b: number): number => a + b;\n')).toEqual(
      [],
    );
  });
});
