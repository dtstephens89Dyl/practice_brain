import { APP_NAME } from '@practice-brain/core';

/** Placeholder Home screen. The real one (library balance, week boxes) comes later. */
export function Home() {
  return (
    <main className="home">
      <h1>{APP_NAME}</h1>
      <p>Your practice notebook. The library and sessions are on their way.</p>
    </main>
  );
}
