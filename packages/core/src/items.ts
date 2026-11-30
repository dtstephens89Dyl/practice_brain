/**
 * Library item rules: validation and defaults for the item form.
 */
import type { Item, ItemPatch, ItemStatus, NewItem } from './model';

export const MIN_TEMPO = 20;
export const MAX_TEMPO = 400;
export const NOTE_MAX_LENGTH = 60;

export const ITEM_MESSAGES = {
  nameRequired: 'Give it a name.',
  tempoRange: `Tempo should be ${MIN_TEMPO}–${MAX_TEMPO} bpm.`,
} as const;

export type ItemField = 'name' | 'tempo' | 'targetTempo';
export type ItemErrors = Partial<Record<ItemField, string>>;

const inRange = (bpm: number | undefined) =>
  bpm === undefined || (Number.isFinite(bpm) && bpm >= MIN_TEMPO && bpm <= MAX_TEMPO);

/** Errors for the item form, keyed by field. Empty when the item can be saved. */
export function validateItem(item: Pick<NewItem, 'name' | 'tempo' | 'targetTempo'>): ItemErrors {
  const errors: ItemErrors = {};
  if (item.name.trim() === '') errors.name = ITEM_MESSAGES.nameRequired;
  if (!inRange(item.tempo)) errors.tempo = ITEM_MESSAGES.tempoRange;
  if (!inRange(item.targetTempo)) errors.targetTempo = ITEM_MESSAGES.tempoRange;
  return errors;
}

export const hasErrors = (errors: ItemErrors): boolean => Object.keys(errors).length > 0;

/** Trims, drops empty and repeated values, keeps the order typed. */
export function cleanList(values: readonly string[]): string[] {
  const out: string[] = [];
  for (const v of values.map((s) => s.trim())) if (v !== '' && !out.includes(v)) out.push(v);
  return out;
}

/**
 * Tidies an item before saving: trims the name, cleans keys and tags, and
 * makes the current key one of the keys (the first key when none is chosen).
 */
export function normalizeItem<T extends NewItem>(item: T): T {
  const keys = cleanList(item.keys);
  const tags = cleanList(item.tags);
  const currentKey =
    keys.length === 0
      ? item.currentKey?.trim() || undefined
      : item.currentKey !== undefined && keys.includes(item.currentKey.trim())
        ? item.currentKey.trim()
        : keys[0];
  const out: T = { ...item, name: item.name.trim(), keys, tags, currentKey };
  if (out.currentKey === undefined) delete out.currentKey;
  return out;
}

/**
 * The patch for a status change: the new status and `statusChangedAt = now`
 * (for the Learning → Known KPI). Empty when the status is unchanged.
 */
export function statusPatch(item: Pick<Item, 'status'>, status: ItemStatus, now: Date): ItemPatch {
  if (item.status === status) return {};
  return { status, statusChangedAt: now.toISOString() };
}

export const otherStatus = (status: ItemStatus): ItemStatus =>
  status === 'known' ? 'learning' : 'known';
