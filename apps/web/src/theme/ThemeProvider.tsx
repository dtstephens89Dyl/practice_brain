import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { applyTheme, readDarkMode, themeFor, writeDarkMode, type Theme } from './theme';

interface ThemeContextValue {
  dark: boolean;
  theme: Theme;
  setDark: (dark: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Applies the theme to <html data-theme>. The system dark setting is ignored. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDarkState] = useState<boolean>(readDarkMode);
  const theme = themeFor(dark);

  useEffect(() => applyTheme(theme), [theme]);

  const setDark = useCallback((next: boolean) => {
    writeDarkMode(next);
    setDarkState(next);
  }, []);

  return <ThemeContext.Provider value={{ dark, theme, setDark }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx === null) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
