import { useState } from 'react';
import { AppProvider, randomSeed, type AppServices } from './app/AppContext';
import { useApplyUpdateWhen } from './app/updates';
import { createAppRepositories } from './data';
import type { LibraryFilter } from '@practice-brain/core';
import { Home } from './screens/Home';
import { Library } from './screens/Library';
import { Progress } from './screens/Progress';
import { SessionScreen } from './screens/session/SessionScreen';
import { Setup } from './screens/Setup';
import { ThemeProvider } from './theme/ThemeProvider';

type Screen = 'home' | 'practice' | 'library' | 'progress';

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'practice', label: 'Practice' },
  { id: 'library', label: 'Library' },
  { id: 'progress', label: 'Progress' },
];

export function App({ services }: { services?: AppServices }) {
  const [appServices] = useState<AppServices>(
    () =>
      services ?? {
        repositories: createAppRepositories(),
        now: () => new Date(),
        newSeed: randomSeed,
      },
  );
  const [screen, setScreen] = useState<Screen>('home');
  const [sessionId, setSessionId] = useState<string | null>(null);
  /** Open the session at its wrap-up (ended from Home). */
  const [wrapUp, setWrapUp] = useState(false);
  /** The filter the library opens with; set when Home sends you to Due. */
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');

  // A new version only reloads the app on Home, never during a session.
  useApplyUpdateWhen(screen === 'home' && sessionId === null);

  function openSession(id: string, atWrapUp: boolean) {
    setSessionId(id);
    setWrapUp(atWrapUp);
    setScreen('practice');
  }

  return (
    <ThemeProvider>
      <AppProvider services={appServices}>
        {sessionId === null && (
          <nav className="nav" aria-label="Main">
            {SCREENS.map((s) => (
              <button
                key={s.id}
                type="button"
                className="nav__link"
                aria-current={screen === s.id ? 'page' : undefined}
                onClick={() => {
                  setSessionId(null);
                  setLibraryFilter('all');
                  setScreen(s.id);
                }}
              >
                {s.label}
              </button>
            ))}
          </nav>
        )}
        {screen === 'home' && (
          <Home
            onStart={() => setScreen('practice')}
            onOpenLibrary={(filter) => {
              setLibraryFilter(filter);
              setScreen('library');
            }}
            onResume={(id) => openSession(id, false)}
            onWrapUp={(id) => openSession(id, true)}
          />
        )}
        {screen === 'practice' &&
          (sessionId === null ? (
            <Setup onStarted={(id) => openSession(id, false)} />
          ) : (
            <SessionScreen
              sessionId={sessionId}
              wrapUp={wrapUp}
              onExit={() => {
                setSessionId(null);
                setScreen('home');
              }}
            />
          ))}
        {screen === 'library' && <Library initialFilter={libraryFilter} />}
        {screen === 'progress' && <Progress />}
      </AppProvider>
    </ThemeProvider>
  );
}
