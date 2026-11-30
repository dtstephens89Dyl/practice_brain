/**
 * Key names. Keys are stored as ASCII (`C#`, `Db`) and shown with ♯ and ♭.
 * The picker offers the 17 roots the scale generator uses (`SCALE_KEYS`).
 */
import { SCALE_KEYS } from './scales';

export type KeyName = (typeof SCALE_KEYS)[number];

/** The keys the picker offers, in picker order. */
export const KEYS: readonly KeyName[] = SCALE_KEYS;

/** The keys a new scale starts with (LIB-10): one spelling of each of the 12 notes, from C. */
export const SCALE_DEFAULT_KEYS: readonly KeyName[] = [
  'C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B',
];

/** A key or note name with ♯ and ♭, e.g. "Bb" → "B♭". Other text is returned as is. */
export function formatKey(key: string): string {
  return /^[A-G][#b]*$/.test(key) ? key.slice(0, 1) + key.slice(1).replace(/#/g, '♯').replace(/b/g, '♭') : key;
}

/**
 * Reads typed text as one of `KEYS`, in any case and with either ASCII or
 * symbol accidentals: "bb", "B♭" and "Bb" all give "Bb". Undefined when the
 * text is not a key.
 */
export function parseKey(text: string): KeyName | undefined {
  const match = /^([a-gA-G])([#♯]|[b♭B])?$/.exec(text.trim());
  if (match === null) return undefined;
  const letter = (match[1] ?? '').toUpperCase();
  const acc = match[2] === undefined ? '' : /[#♯]/.test(match[2]) ? '#' : 'b';
  return KEYS.find((k) => k === letter + acc);
}

/** Puts keys in picker order, with any names that are not keys after them as typed. */
export function sortKeys(keys: readonly string[]): string[] {
  const known = KEYS.filter((k) => keys.includes(k));
  const other = keys.filter((k) => !(KEYS as readonly string[]).includes(k));
  return [...known, ...other];
}
