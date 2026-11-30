import {
  SESSION_LENGTHS,
  SESSION_MODES,
  type SessionLength,
  type SessionMode,
} from '@practice-brain/core';

export interface SetupChoice {
  mode: SessionMode;
  lengthMinutes: SessionLength;
}

export const SETUP_STORAGE_KEY = 'practice-brain:setup';
export const DEFAULT_SETUP: SetupChoice = { mode: 'practice', lengthMinutes: 30 };

/** The last mode and length picked on this device, else Practice for 30 minutes. */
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
