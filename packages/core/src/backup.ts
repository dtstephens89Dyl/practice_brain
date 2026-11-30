/**
 * Backup export and import (FND-6). A backup holds every record from all four
 * tables, soft-deleted ones included, with score bytes as base64 and a format
 * version. Pure: no browser APIs, so base64 is done here.
 */
import type { Item, ScoreFile, Session, SessionEntry } from './model';

export const BACKUP_FORMAT = 'practice-brain-backup';
export const BACKUP_VERSION = 1;

/** Every stored record, as the repository layer reads and writes them. */
export interface BackupTables {
  items: Item[];
  sessions: Session[];
  sessionEntries: SessionEntry[];
  scoreFiles: ScoreFile[];
}

export type BackupScoreFile = Omit<ScoreFile, 'data'> & { data: string };

/** The JSON shape of a version 1 backup file. */
export interface BackupV1 {
  format: typeof BACKUP_FORMAT;
  version: 1;
  exportedAt: string;
  items: Item[];
  sessions: Session[];
  sessionEntries: SessionEntry[];
  scoreFiles: BackupScoreFile[];
}

export const BACKUP_MESSAGES = {
  notBackup: "That file isn't a Practice Brain backup.",
  newer: 'That backup comes from a newer version of Practice Brain. Update the app, then import it.',
} as const;

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63] ?? '';
    out += B64[(n >> 12) & 63] ?? '';
    out += i + 1 < bytes.length ? (B64[(n >> 6) & 63] ?? '') : '=';
    out += i + 2 < bytes.length ? (B64[n & 63] ?? '') : '=';
  }
  return out;
}

/** Decodes base64; undefined when the text isn't base64. */
export function fromBase64(text: string): Uint8Array | undefined {
  const clean = text.replace(/\s/g, '');
  if (clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return undefined;
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const out = new Uint8Array((clean.length / 4) * 3 - pad);
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n =
      (B64.indexOf(clean[i] ?? 'A') << 18) |
      (B64.indexOf(clean[i + 1] ?? 'A') << 12) |
      ((clean[i + 2] === '=' ? 0 : B64.indexOf(clean[i + 2] ?? 'A')) << 6) |
      (clean[i + 3] === '=' ? 0 : B64.indexOf(clean[i + 3] ?? 'A'));
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

export function toBackup(tables: BackupTables, now: Date): BackupV1 {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    items: tables.items,
    sessions: tables.sessions,
    sessionEntries: tables.sessionEntries,
    scoreFiles: tables.scoreFiles.map((f) => ({ ...f, data: toBase64(f.data) })),
  };
}

/** "practice-brain-backup-2026-11-30.json", by the local date. */
export function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `practice-brain-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  isObject(v) &&
  typeof v.id === 'string' &&
  typeof v.createdAt === 'string' &&
  typeof v.updatedAt === 'string';

function records(v: unknown, check: (r: Record<string, unknown>) => boolean): boolean {
  return Array.isArray(v) && v.every((r) => isRecord(r) && check(r));
}

export type ParsedBackup = { tables: BackupTables } | { error: string };

/** Checks parsed JSON is a backup this app can read, and turns it back into records. */
export function parseBackup(json: unknown): ParsedBackup {
  if (!isObject(json) || json.format !== BACKUP_FORMAT || typeof json.version !== 'number')
    return { error: BACKUP_MESSAGES.notBackup };
  if (json.version > BACKUP_VERSION) return { error: BACKUP_MESSAGES.newer };
  const ok =
    json.version === BACKUP_VERSION &&
    records(json.items, (r) => typeof r.name === 'string' && Array.isArray(r.keys) && Array.isArray(r.tags)) &&
    records(json.sessions, (r) => typeof r.mode === 'string' && typeof r.startedAt === 'string') &&
    records(json.sessionEntries, (r) => typeof r.sessionId === 'string' && typeof r.itemId === 'string') &&
    records(json.scoreFiles, (r) => typeof r.itemId === 'string' && typeof r.data === 'string');
  if (!ok) return { error: BACKUP_MESSAGES.notBackup };
  const files: ScoreFile[] = [];
  for (const f of json.scoreFiles as BackupScoreFile[]) {
    const data = fromBase64(f.data);
    if (data === undefined) return { error: BACKUP_MESSAGES.notBackup };
    files.push({ ...f, data });
  }
  return {
    tables: {
      items: json.items as Item[],
      sessions: json.sessions as Session[],
      sessionEntries: json.sessionEntries as SessionEntry[],
      scoreFiles: files,
    },
  };
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "42 items, 118 sessions, 6 score files": live records only. */
export function backupSummary(tables: BackupTables): string {
  const live = <T extends { deletedAt?: string }>(rs: T[]) => rs.filter((r) => r.deletedAt === undefined).length;
  return [
    plural(live(tables.items), 'item', 'items'),
    plural(live(tables.sessions), 'session', 'sessions'),
    plural(live(tables.scoreFiles), 'score file', 'score files'),
  ].join(', ');
}
