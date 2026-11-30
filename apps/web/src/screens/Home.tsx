import { APP_NAME } from '@practice-brain/core';
import { SoundToggle } from '../app/SoundToggle';
import { ThemeToggle } from '../theme/ThemeToggle';

/** Placeholder Home screen. The real one (library balance, week boxes) comes later. */
export function Home() {
  return (
    <main className="home">
      <h1>{APP_NAME}</h1>
      <p>Your practice notebook. The library and sessions are on their way.</p>
      <section className="settings" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Settings</h2>
        <ThemeToggle />
        <SoundToggle />
      </section>
    </main>
  );
}
