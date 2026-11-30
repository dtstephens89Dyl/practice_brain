/**
 * Theme: Light (Paper tokens) by default, or Dark (Stage tokens) when the
 * "Dark mode" switch is on. The system dark setting is ignored, and the
 * choice is remembered on this device. Token and data-theme names stay
 * `paper` and `stage`.
 */
export type Theme = 'paper' | 'stage';

export const THEME_STORAGE_KEY = 'practice-brain:theme';

/**
 * Reads the stored choice. The MVP stored 'paper', 'stage' or nothing
 * (match system); only 'stage' opens in dark mode.
 */
export function readDarkMode(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'stage';
  } catch {
    return false;
  }
}

export function writeDarkMode(dark: boolean): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, dark ? 'stage' : 'paper');
  } catch {
    // Storage blocked (private window): the choice lasts for this visit only.
  }
}

export const themeFor = (dark: boolean): Theme => (dark ? 'stage' : 'paper');

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
