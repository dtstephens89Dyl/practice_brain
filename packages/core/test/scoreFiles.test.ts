import { describe, expect, it } from 'vitest';
import { SCORE_FILE_MAX_BYTES, scoreFormat, validateScoreFile } from '../src/scoreFiles';

describe('score files', () => {
  it('rejects unsupported file types and files over 10 MB', () => {
    expect(validateScoreFile({ name: 'lick.pdf', size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    expect(validateScoreFile({ name: 'no-extension', size: 100 })).toEqual({
      error: "That file type isn't supported",
    });
    expect(validateScoreFile({ name: 'big.gp', size: SCORE_FILE_MAX_BYTES + 1 })).toEqual({
      error: 'That file is over 10 MB',
    });
    expect(validateScoreFile({ name: 'exactly.gp5', size: SCORE_FILE_MAX_BYTES })).toEqual({
      format: 'gp5',
    });
  });

  it('reads the format from the extension, ignoring case', () => {
    expect(scoreFormat('Song.GPX')).toBe('gpx');
    expect(scoreFormat('a.gp')).toBe('gp');
    expect(scoreFormat('b.musicxml')).toBe('musicxml');
    expect(scoreFormat('c.xml')).toBe('musicxml');
    expect(scoreFormat('d.mid')).toBeUndefined();
  });
});
