import { describe, expect, it } from 'vitest';
import {
  BACKUP_MESSAGES,
  backupFileName,
  backupSummary,
  createMemoryRepositories,
  fromBase64,
  parseBackup,
  toBackup,
  toBase64,
} from '../src/index';
import { newItem, testDeps } from './fixtures';

async function library() {
  const repos = createMemoryRepositories(testDeps());
  const item = await repos.items.create(newItem());
  const old = await repos.items.create(newItem({ name: 'Old lick' }));
  await repos.items.delete(old.id);
  const session = await repos.sessions.create({
    mode: 'practice',
    lengthMinutes: 15,
    seed: 3,
    status: 'completed',
    startedAt: '2026-11-30T09:00:00.000Z',
  });
  await repos.sessions.createEntries([
    { sessionId: session.id, itemId: item.id, position: 0, plannedSeconds: 300 },
  ]);
  await repos.scoreFiles.create({
    itemId: item.id,
    fileName: 'test.gp',
    format: 'gp',
    data: new Uint8Array([0, 1, 2, 250, 255, 128, 7]),
  });
  return repos;
}

describe('backup', () => {
  it('a backup round-trips every table', async () => {
    const repos = await library();
    const tables = await repos.backup.exportAll();
    const file = JSON.stringify(toBackup(tables, new Date('2026-11-30T10:00:00.000Z')));
    const parsed = parseBackup(JSON.parse(file));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.tables).toEqual(tables);
    expect(parsed.tables.items).toHaveLength(2);
    expect(backupSummary(parsed.tables)).toBe('1 item, 1 session, 1 score file');

    const restored = createMemoryRepositories(testDeps());
    await restored.backup.replaceAll(parsed.tables);
    expect(await restored.backup.exportAll()).toEqual(tables);
  });

  it('a pdf score and its link survive a backup (NOT-10)', async () => {
    const repos = await library();
    const [item] = await repos.items.list();
    if (item === undefined) throw new Error('no item');
    const pdf = await repos.scoreFiles.create({
      itemId: item.id,
      fileName: 'etude.pdf',
      format: 'pdf',
      data: new Uint8Array([37, 80, 68, 70, 45, 49, 46, 55]),
    });
    await repos.items.update(item.id, {
      score: { kind: 'pdf', fileId: pdf.id, fileName: 'etude.pdf' },
    });
    const tables = await repos.backup.exportAll();
    const parsed = parseBackup(JSON.parse(JSON.stringify(toBackup(tables, new Date()))));
    if ('error' in parsed) throw new Error(parsed.error);
    const restored = createMemoryRepositories(testDeps());
    await restored.backup.replaceAll(parsed.tables);
    expect((await restored.items.get(item.id))?.score).toEqual({
      kind: 'pdf',
      fileId: pdf.id,
      fileName: 'etude.pdf',
    });
    expect((await restored.scoreFiles.get(pdf.id))?.data).toEqual(pdf.data);
  });

  it('a chord chart survives a backup (CHD-1)', async () => {
    const repos = await library();
    const [item] = await repos.items.list();
    if (item === undefined) throw new Error('no item');
    await repos.items.update(item.id, { chart: { source: '{key: G}\n[G]Morning [C]light' } });
    const tables = await repos.backup.exportAll();
    const parsed = parseBackup(JSON.parse(JSON.stringify(toBackup(tables, new Date()))));
    if ('error' in parsed) throw new Error(parsed.error);
    const restored = createMemoryRepositories(testDeps());
    await restored.backup.replaceAll(parsed.tables);
    expect((await restored.items.get(item.id))?.chart).toEqual({
      source: '{key: G}\n[G]Morning [C]light',
    });
  });

  it('rejects a file from a newer version', async () => {
    const backup = toBackup(await (await library()).backup.exportAll(), new Date());
    expect(parseBackup({ ...backup, version: 2 })).toEqual({ error: BACKUP_MESSAGES.newer });
  });

  it('rejects a file that is not a backup', () => {
    expect(parseBackup({ hello: 'world' })).toEqual({ error: BACKUP_MESSAGES.notBackup });
    expect(parseBackup([1, 2])).toEqual({ error: BACKUP_MESSAGES.notBackup });
    expect(
      parseBackup({ format: 'practice-brain-backup', version: 1, items: 'nope' }),
    ).toEqual({ error: BACKUP_MESSAGES.notBackup });
  });

  it('encodes base64 and names the file by date', () => {
    for (const n of [0, 1, 2, 3, 4, 5, 300]) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37) % 256);
      expect(fromBase64(toBase64(bytes))).toEqual(bytes);
      expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString('base64'));
    }
    expect(fromBase64('not base64!')).toBeUndefined();
    expect(backupFileName(new Date(2026, 10, 30, 23, 0))).toBe('practice-brain-backup-2026-11-30.json');
  });
});
