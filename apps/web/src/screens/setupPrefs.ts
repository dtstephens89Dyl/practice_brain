import {
  SESSION_LENGTHS,
  SESSION_MODES,
  type SessionFilters,
  type SessionLength,
  type SessionMode,
} from '@practice-brain/core';

export interface SetupChoice {
  mode: SessionMode;
  lengthMinutes: SessionLength;
  /** Genre, technique and key filters (GEN-10); empty rows mean the whole library. */
  filters: SessionFilters;
}

export const SETUP_STORAGE_KEY = 'practice-brain:setup';
export const DEFAULT_SETUP: SetupChoice = { mode: 'practice', lengthMinutes: 30, filters: {} };

const strings = (v: unknown): string[] | undefined =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : undefined;

function readFilters(v: unknown): SessionFilters {
  if (typeof v !== 'object' || v === null) return {};
  const f = v as Record<string, unknown>;
  const out: SessionFilters = {};
  const genres = strings(f.genres);
  const tags = strings(f.tags);
  const keys = strings(f.keys);
  if (genres !== undefined) out.genres = genres;
  if (tags !== undefined) out.tags = tags;
  if (keys !== undefined) out.keys = keys;
  return out;
}

/** The last mode, length and filters picked on this device, else Practice for 30 minutes. */
export function readSetupChoice(): SetupChoice {
  try {
    const raw = localStorage.getItem(SETUP_STORAGE_KEY);
    if (raw === null) return DEFAULT_SETUP;
    const v = JSON.parse(raw) as Partial<SetupChoice>;
    return {
      mode: SESSION_MODES.includes(v.mode as SessionMode) ? (v.mode as SessionMode) : DEFAULT_SETUP.mode,
      lengthMinutes: SESSION_LENGTHS.includes(v.lengthMinutes as SessionLength)
        ? (v.lengthMinutes as SessionLength)
        : DEFAULT_SETUP.lengthMinutes,
      filters: readFilters(v.filters),
    };
  } catch {
    return DEFAULT_SETUP;
  }
}

export function writeSetupChoice(choice: SetupChoice): void {
  try {
    localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked: the choice lasts for this visit only.
  }
}
