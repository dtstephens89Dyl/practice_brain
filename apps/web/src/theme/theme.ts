/**
 * Theme choice: Paper (light) or Stage (dark). By default it follows the
 * system; a manual pick overrides that and is remembered on this device.
 */
export type Theme = 'paper' | 'stage';
export type ThemePreference = Theme | 'system';

export const THEME_STORAGE_KEY = 'practice-brain:theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'paper' || v === 'stage' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function writePreference(pref: ThemePreference): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, pref);
  } catch {
    // Storage blocked (private window): the choice lasts for this visit only.
  }
}

export function systemPrefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia(DARK_QUERY).matches;
}

export function resolveTheme(pref: ThemePreference, systemDark: boolean): Theme {
  if (pref !== 'system') return pref;
  return systemDark ? 'stage' : 'paper';
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}

/** Calls `onChange` when the system dark setting changes. Returns an unsubscribe. */
export function watchSystemTheme(onChange: (dark: boolean) => void): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const mql = matchMedia(DARK_QUERY);
  const listener = (e: MediaQueryListEvent) => onChange(e.matches);
  mql.addEventListener('change', listener);
  return () => mql.removeEventListener('change', listener);
}
