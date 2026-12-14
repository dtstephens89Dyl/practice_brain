/**
 * Library item rules: validation and defaults for the item form.
 */
import { parseKey } from './keys';
import { cleanGenre } from './genres';
import { cleanTags } from './tags';
import type { Item, ItemPatch, ItemStatus, NewItem } from './model';

export const MIN_TEMPO = 20;
export const MAX_TEMPO = 400;
export const NOTE_MAX_LENGTH = 60;
export const FOCUS_MAX_LENGTH = 80;

export const ITEM_MESSAGES = {
  nameRequired: 'Give it a name.',
  tempoRange: `Tempo should be ${MIN_TEMPO}–${MAX_TEMPO} bpm.`,
  tonalityRequired: 'Choose Major or Minor',
} as const;

export type ItemField = 'name' | 'tempo' | 'targetTempo' | 'tonality';
export type ItemErrors = Partial<Record<ItemField, string>>;

const inRange = (bpm: number | undefined) =>
  bpm === undefined || (Number.isFinite(bpm) && bpm >= MIN_TEMPO && bpm <= MAX_TEMPO);

/** Errors for the item form, keyed by field. Empty when the item can be saved. */
export function validateItem(
  item: Pick<NewItem, 'name' | 'tempo' | 'targetTempo'> & Partial<Pick<NewItem, 'type' | 'tonality'>>,
): ItemErrors {
  const errors: ItemErrors = {};
  if (item.name.trim() === '') errors.name = ITEM_MESSAGES.nameRequired;
  if (!inRange(item.tempo)) errors.tempo = ITEM_MESSAGES.tempoRange;
  if (!inRange(item.targetTempo)) errors.targetTempo = ITEM_MESSAGES.tempoRange;
  if (item.type === 'song' && item.tonality === undefined)
    errors.tonality = ITEM_MESSAGES.tonalityRequired;
  return errors;
}

export const hasErrors = (errors: ItemErrors): boolean => Object.keys(errors).length > 0;

/** Trims, drops empty and repeated values, keeps the order typed. */
export function cleanList(values: readonly string[]): string[] {
  const out: string[] = [];
  for (const v of values.map((s) => s.trim())) if (v !== '' && !out.includes(v)) out.push(v);
  return out;
}

/** A known key spelling in its stored form ("bb" → "Bb"); other names as typed, trimmed. */
export const readKey = (text: string): string => parseKey(text) ?? text.trim();

/**
 * Tidies an item before saving: trims the name, reads keys (LIB-6), cleans keys and tags, and
 * makes the current key one of the keys (the first key when none is chosen).
 */
export function normalizeItem<T extends NewItem>(item: T): T {
  const keys = cleanList(item.keys.map(readKey));
  const tags = cleanTags(item.tags);
  const typedCurrent = item.currentKey === undefined ? undefined : readKey(item.currentKey);
  const currentKey =
    keys.length === 0
      ? typedCurrent || undefined
      : typedCurrent !== undefined && keys.includes(typedCurrent)
        ? typedCurrent
        : keys[0];
  const out: T = { ...item, name: item.name.trim(), keys, tags, currentKey };
  if (out.currentKey === undefined) delete out.currentKey;
  const focus = out.focus?.trim().replace(/\s+/g, ' ').slice(0, FOCUS_MAX_LENGTH) ?? '';
  if (focus === '') delete out.focus;
  else out.focus = focus;
  const genre = cleanGenre(out.genre);
  if (genre === undefined) delete out.genre;
  else out.genre = genre;
  // From memory needs a score to hide (SES-11).
  if (out.fromMemory !== true || out.score === undefined) delete out.fromMemory;
  // Only songs carry a chord chart, and an empty one is no chart (CHD-1).
  if (out.type !== 'song' || out.chart === undefined || out.chart.source.trim() === '') delete out.chart;
  // Only songs carry a tonality (LIB-7).
  if (out.type !== 'song' || out.tonality === undefined) delete out.tonality;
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
