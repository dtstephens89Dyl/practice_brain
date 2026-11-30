// @vitest-environment node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const stylesDir = fileURLToPath(new URL('.', import.meta.url));
const srcDir = fileURLToPath(new URL('..', import.meta.url));
const css = readFileSync(join(stylesDir, 'tokens.css'), 'utf8');

/** The colour tokens from the design bible, Paper then Stage. */
const BIBLE: Record<string, [string, string]> = {
  '--paper': ['#eef0ea', '#14181d'],
  '--sheet': ['#fbfbf8', '#1d232a'],
  '--rule': ['#d7dcd2', '#2a323b'],
  '--ink': ['#26313d', '#e8ebe4'],
  '--ink-soft': ['#5c6672', '#9aa5b1'],
  '--pencil': ['#2457c5', '#8fb0ff'],
  '--known': ['#2e7a58', '#5fcf9a'],
  '--learning': ['#9a5b00', '#ffb020'],
  '--alert': ['#b3361b', '#ff7a5c'],
};

/** Custom properties declared inside the block that starts at `selector`. */
function block(selector: string, from = 0): Record<string, string> {
  const start = css.indexOf(selector, from);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  const body = css.slice(open + 1, close);
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], (m[2] ?? '').trim()]),
  );
}

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : [p];
  });
}

describe('design tokens', () => {
  it('every colour token is defined for both themes', () => {
    const paper = block(':root {');
    const stageManual = block(":root[data-theme='stage']");
    const stageSystem = block(":root:not([data-theme='paper'])");
    for (const [token, [p, s]] of Object.entries(BIBLE)) {
      expect({ token, value: paper[token] }).toEqual({ token, value: p });
      expect({ token, value: stageManual[token] }).toEqual({ token, value: s });
      expect({ token, value: stageSystem[token] }).toEqual({ token, value: s });
    }
  });

  it('defines the spacing scale, corners and offset shadow', () => {
    const root = block(':root {');
    expect(
      ['--space-1', '--space-2', '--space-3', '--space-4', '--space-5', '--space-6', '--space-7', '--space-8', '--space-9'].map(
        (t) => root[t],
      ),
    ).toEqual(['4px', '8px', '12px', '16px', '24px', '32px', '48px', '64px', '96px']);
    expect(root['--radius-sheet']).toBe('4px');
    expect(root['--radius-key']).toBe('10px');
    expect(root['--shadow-sheet']).toBe('6px 6px 0 var(--rule)');
  });

  it('turns motion into cuts with reduced motion', () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*--motion: 0ms[\s\S]*transition-duration: 0ms/);
  });

  it('no raw hex colours outside tokens.css', () => {
    const offenders = filesUnder(srcDir)
      .filter((f) => /\.(css|tsx?)$/.test(f) && !f.endsWith('tokens.css') && !f.endsWith('.test.ts'))
      .filter((f) => /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
