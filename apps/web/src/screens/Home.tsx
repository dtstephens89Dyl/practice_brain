import {
  APP_NAME,
  endSession,
  findResumable,
  resumePrompt,
  sessionsThisWeek,
  type Resumable,
} from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { SoundToggle } from '../app/SoundToggle';
import { ThemeToggle } from '../theme/ThemeToggle';

interface HomeProps {
  /** Opens an interrupted session at its first unlogged item. */
  onResume?: (sessionId: string) => void;
  /** Opens the wrap-up of a session ended from here. */
  onWrapUp?: (sessionId: string) => void;
}

/** Placeholder Home screen. The real one (library balance, week boxes) comes later. */
export function Home({ onResume, onWrapUp }: HomeProps) {
  const { repositories, now } = useServices();
  const [resumable, setResumable] = useState<Resumable>();
  const [weekCount, setWeekCount] = useState<number>();

  // Ends sessions left open over 12 hours, and offers to pick up a recent one.
  useEffect(() => {
    let live = true;
    void (async () => {
      const found = await findResumable(repositories.sessions, now());
      const sessions = await repositories.sessions.list();
      if (!live) return;
      setResumable(found);
      setWeekCount(sessionsThisWeek(sessions, now()));
    })();
    return () => {
      live = false;
    };
  }, [repositories, now]);

  async function end(sessionId: string) {
    const ended = await endSession(repositories.sessions, sessionId, now());
    setResumable(undefined);
    setWeekCount(sessionsThisWeek(await repositories.sessions.list(), now()));
    if (ended.status === 'completed') onWrapUp?.(sessionId);
  }

  return (
    <main className="home">
      <h1>{APP_NAME}</h1>
      {resumable !== undefined && (
        <section className="sheet resume" aria-labelledby="resume-heading">
          <h2 id="resume-heading">{resumePrompt(resumable.index, resumable.count)}</h2>
          <div className="resume__actions">
            <button
              type="button"
              className="key key--primary"
              onClick={() => onResume?.(resumable.session.id)}
            >
              Resume
            </button>
            <button type="button" className="key" onClick={() => void end(resumable.session.id)}>
              End session
            </button>
          </div>
        </section>
      )}
      {weekCount !== undefined && (
        <p className="home__week">
          {weekCount} {weekCount === 1 ? 'session' : 'sessions'} this week
        </p>
      )}
      <section className="settings" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Settings</h2>
        <ThemeToggle />
        <SoundToggle />
      </section>
    </main>
  );
}
