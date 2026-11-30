/* global process */
// Writes the score fixtures used by the E2E tests. They are short exercises
// written for the tests (not copyrighted songs). Run: node e2e/fixtures/make-fixtures.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as alphaTab from '@coderline/alphatab';

const here = dirname(fileURLToPath(import.meta.url));

// Two tracks, so the track picker has something to pick.
const tex = `
\\title "Test exercise"
\\track "Lead"
\\staff {score tabs}
5.3 7.3 8.3 7.3 | 5.2 7.2 8.2 7.2
\\track "Rhythm"
\\staff {score tabs}
(0.6 2.5 2.4).2 (0.6 2.5 2.4).2 | (3.6 2.5 0.4).1
`;

const score = alphaTab.importer.ScoreLoader.loadAlphaTex(tex);
const bytes = new alphaTab.exporter.Gp7Exporter().export(score);
writeFileSync(join(here, 'test-exercise.gp'), bytes);
process.stdout.write(`test-exercise.gp: ${score.tracks.length} tracks, ${bytes.length} bytes\n`);
