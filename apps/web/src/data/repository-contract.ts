/**
 * The contract every repository implementation must pass (in-memory, Dexie,
 * and later Supabase). Each check builds fresh repositories from `make`.
 */
import type { NewItem, NewSession, Repositories } from '@practice-brain/core';
import { RecordNotFoundError } from '@practice-brain/core';
import { expect } from 'vitest';

export type MakeRepositories = () => Promise<Repositories>;

const item = (o: Partial<NewItem> = {}): NewItem => ({
  name: 'A Dorian, position 5',
  type: 'scale',
  status: 'learning',
  keys: ['A', 'D'],
  currentKey: 'A',
  tempo: 96,
  targetTempo: 120,
  tags: ['alt picking'],
  ...o,
});

const session = (o: Partial<NewSession> = {}): NewSession => ({
  mode: 'practice',
  lengthMinutes: 30,
  seed: 42,
  status: 'in-progress',
  startedAt: '2026-11-30T09:00:00.000Z',
  ...o,
});

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const contract: Record<string, (make: MakeRepositories) => Promise<void>> = {
  async 'create assigns a uuid and timestamps'(make) {
    const { items } = await make();
    const r = await items.create(item());
    expect(r.id).toMatch(UUID_V4);
    expect(r.createdAt).toBe(r.updatedAt);
    expect(new Date(r.createdAt).toISOString()).toBe(r.createdAt);
    expect(await items.get(r.id)).toEqual(r);
  },

  async 'update bumps updatedAt but keeps createdAt'(make) {
    const { items } = await make();
    const r = await items.create(item());
    const u = await items.update(r.id, { tempo: 100, targetTempo: undefined });
    expect(u.tempo).toBe(100);
    expect('targetTempo' in u).toBe(false);
    expect(u.createdAt).toBe(r.createdAt);
    expect(u.updatedAt > r.updatedAt).toBe(true);
    expect(await items.get(r.id)).toEqual(u);
  },

  async 'score ref round-trips through the repository'(make) {
    const { items } = await make();
    const source = '\\title "Test lick" 5.3 7.3 8.3 | 5.2 7.2 8.2';
    const r = await items.create(item({ score: { kind: 'alphatex', source } }));
    expect((await items.get(r.id))?.score).toEqual({ kind: 'alphatex', source });
    const file = {
      kind: 'file',
      fileId: crypto.randomUUID(),
      fileName: 'lick.gp',
      format: 'gp',
    } as const;
    await items.update(r.id, { score: file });
    expect((await items.get(r.id))?.score).toEqual(file);
    await items.update(r.id, { score: undefined });
    expect((await items.get(r.id))?.score).toBeUndefined();
  },

  async 'score files keep their bytes and drop them on delete'(make) {
    const { scoreFiles } = await make();
    const bytes = new Uint8Array([1, 2, 3, 250]);
    const f = await scoreFiles.create({
      itemId: crypto.randomUUID(),
      fileName: 'test.gp',
      format: 'gp',
      data: bytes,
    });
    const read = await scoreFiles.get(f.id);
    expect(read?.fileName).toBe('test.gp');
    expect(Array.from(read?.data ?? [])).toEqual([1, 2, 3, 250]);
    await scoreFiles.delete(f.id);
    expect(await scoreFiles.get(f.id)).toBeUndefined();
    const gone = await scoreFiles.get(f.id, { includeDeleted: true });
    expect(gone?.deletedAt).toBeDefined();
    expect(gone?.data.length).toBe(0);
    await expect(scoreFiles.delete(crypto.randomUUID())).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  },

  async 'delete is soft and hides the record from list'(make) {
    const { items } = await make();
    const keep = await items.create(item({ name: 'Keep' }));
    const gone = await items.create(item({ name: 'Gone' }));
    await items.delete(gone.id);
    expect((await items.list()).map((i) => i.id)).toEqual([keep.id]);
    expect(await items.get(gone.id)).toBeUndefined();
    expect((await items.get(gone.id, { includeDeleted: true }))?.deletedAt).toBeDefined();
    const restored = await items.restore(gone.id);
    expect(restored.deletedAt).toBeUndefined();
    expect((await items.list()).map((i) => i.id)).toEqual([keep.id, gone.id]);
  },

  async 'writes to missing or deleted records throw'(make) {
    const { items, sessions } = await make();
    const r = await items.create(item());
    await items.delete(r.id);
    await expect(items.update(r.id, { tempo: 1 })).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(items.delete('missing')).rejects.toBeInstanceOf(RecordNotFoundError);
    await expect(sessions.updateEntry('missing', { outcome: 'done' })).rejects.toBeInstanceOf(
      RecordNotFoundError,
    );
  },

  async 'sessions are created, updated and soft deleted'(make) {
    const { sessions } = await make();
    const s = await sessions.create(session());
    const done = await sessions.update(s.id, {
      status: 'completed',
      endedAt: '2026-11-30T09:30:00.000Z',
    });
    expect(done.status).toBe('completed');
    expect(done.createdAt).toBe(s.createdAt);
    expect(await sessions.list()).toEqual([done]);
    await sessions.delete(s.id);
    expect(await sessions.list()).toEqual([]);
    expect(await sessions.list({ includeDeleted: true })).toHaveLength(1);
  },

  async 'session entries are listed by session in position order'(make) {
    const { items, sessions } = await make();
    const a = await items.create(item({ name: 'A' }));
    const b = await items.create(item({ name: 'B' }));
    const s1 = await sessions.create(session());
    const s2 = await sessions.create(session({ seed: 7 }));
    const created = await sessions.createEntries([
      { sessionId: s1.id, itemId: b.id, position: 2, plannedSeconds: 300 },
      { sessionId: s2.id, itemId: a.id, position: 0, plannedSeconds: 300 },
      { sessionId: s1.id, itemId: a.id, position: 0, plannedSeconds: 300 },
      { sessionId: s1.id, itemId: b.id, position: 1, plannedSeconds: 300 },
    ]);
    expect(created.every((e) => UUID_V4.test(e.id))).toBe(true);
    expect((await sessions.listEntries(s1.id)).map((e) => e.position)).toEqual([0, 1, 2]);
    expect((await sessions.listEntries(s2.id)).map((e) => e.itemId)).toEqual([a.id]);
    expect(await sessions.listAllEntries()).toHaveLength(4);
  },

  async 'logging an entry bumps its updatedAt'(make) {
    const { sessions } = await make();
    const s = await sessions.create(session());
    const [e] = await sessions.createEntries([
      { sessionId: s.id, itemId: 'item-1', position: 0, plannedSeconds: 300 },
    ]);
    if (e === undefined) throw new Error('no entry created');
    const logged = await sessions.updateEntry(e.id, {
      outcome: 'nailed',
      actualSeconds: 312,
      tempoEnd: 104,
    });
    expect(logged.outcome).toBe('nailed');
    expect(logged.sessionId).toBe(s.id);
    expect(logged.createdAt).toBe(e.createdAt);
    expect(logged.updatedAt > e.updatedAt).toBe(true);
    expect(await sessions.listEntries(s.id)).toEqual([logged]);
  },

  async 'backup export and replace keep every record as stored'(make) {
    const source = await make();
    const kept = await source.items.create(item());
    const gone = await source.items.create(item({ name: 'Old lick' }));
    await source.items.delete(gone.id);
    const s = await source.sessions.create(session());
    await source.sessions.createEntries([
      { sessionId: s.id, itemId: kept.id, position: 0, plannedSeconds: 300 },
    ]);
    await source.scoreFiles.create({
      itemId: kept.id,
      fileName: 'a.gp',
      format: 'gp',
      data: new Uint8Array([1, 2, 3]),
    });
    const exported = await source.backup.exportAll();
    expect(exported.items).toHaveLength(2);

    const target = await make();
    await target.items.create(item({ name: 'Replaced' }));
    await target.backup.replaceAll(exported);
    expect(await target.backup.exportAll()).toEqual(exported);
    expect((await target.items.list()).map((i) => i.name)).toEqual(['A Dorian, position 5']);
  },
};

/** Runs every contract check; fails naming the first check that broke. */
export async function runContract(name: string, make: MakeRepositories): Promise<void> {
  for (const [check, run] of Object.entries(contract)) {
    try {
      await run(make);
    } catch (err) {
      throw new Error(`${name}: "${check}" failed: ${String(err)}`, { cause: err });
    }
  }
}
