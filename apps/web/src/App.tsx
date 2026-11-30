import { useState } from 'react';
import { AppProvider, type AppServices } from './app/AppContext';
import { createAppRepositories } from './data';
import { Home } from './screens/Home';
import { Library } from './screens/Library';
import { ThemeProvider } from './theme/ThemeProvider';

type Screen = 'home' | 'library';

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'library', label: 'Library' },
];

export function App({ services }: { services?: AppServices }) {
  const [appServices] = useState<AppServices>(
    () => services ?? { repositories: createAppRepositories(), now: () => new Date() },
  );
  const [screen, setScreen] = useState<Screen>('home');

  return (
    <ThemeProvider>
      <AppProvider services={appServices}>
        <nav className="nav" aria-label="Main">
          {SCREENS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="nav__link"
              aria-current={screen === s.id ? 'page' : undefined}
              onClick={() => setScreen(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>
        {screen === 'home' ? <Home /> : <Library />}
      </AppProvider>
    </ThemeProvider>
  );
}
