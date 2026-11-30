import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  applyTheme,
  readPreference,
  resolveTheme,
  systemPrefersDark,
  watchSystemTheme,
  writePreference,
  type Theme,
  type ThemePreference,
} from './theme';

interface ThemeContextValue {
  preference: ThemePreference;
  theme: Theme;
  setPreference: (pref: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Resolves and applies the theme to <html data-theme>, and keeps it in sync. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>(readPreference);
  const [systemDark, setSystemDark] = useState(systemPrefersDark);
  const theme = resolveTheme(preference, systemDark);

  useEffect(() => watchSystemTheme(setSystemDark), []);
  useEffect(() => applyTheme(theme), [theme]);

  const setPreference = useCallback((pref: ThemePreference) => {
    writePreference(pref);
    setPref(pref);
  }, []);

  return (
    <ThemeContext.Provider value={{ preference, theme, setPreference }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx === null) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
