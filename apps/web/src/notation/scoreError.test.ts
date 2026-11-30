import { describe, expect, it } from 'vitest';
import { plainScoreError } from './scoreError';

describe('plainScoreError', () => {
  it('uses the first diagnostic of a wrapped alphaTex error, with its line', () => {
    const inner = {
      *iterateDiagnostics() {
        yield { severity: 1, message: 'The dots can be removed.', start: { line: 1, col: 1 } };
        yield { severity: 2, message: 'Unexpected token "("', start: { line: 1, col: 24 } };
        yield { severity: 2, message: 'later' };
      },
    };
    const outer = Object.assign(new Error('Error parsing alphaTex, check diagnostics'), { inner });
    expect(plainScoreError(outer)).toBe('Line 1: Unexpected token "("');
    expect(plainScoreError(new Error('x', { cause: inner }))).toBe('Line 1: Unexpected token "("');
  });

  it('falls back to a plain sentence', () => {
    expect(
      plainScoreError(new Error('Error parsing alphaTex, check diagnostics on inner error')),
    ).toBe("That score couldn't be read. Check the alphaTex.");
  });
});
