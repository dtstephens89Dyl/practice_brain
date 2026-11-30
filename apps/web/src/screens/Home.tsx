import {
  APP_NAME,
  endSession,
  findResumable,
  resumePrompt,
  gainLabel,
  practisedDaysThisWeek,
  totalTempoGain,
  TEMPO_PERIOD_DAYS,
  sessionsThisWeek,
  type Session,
  type Resumable,
} from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { SoundToggle } from '../app/SoundToggle';
import { ThemeToggle } from '../theme/ThemeToggle';
import { KpiTile } from '../components/KpiTile';
import { WeekBoxes } from '../components/WeekBoxes';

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
  const [sessions, setSessions] = useState<Session[]>();
  const [tempoGain, setTempoGain] = useState<number>();

  // Ends sessions left open over 12 hours, and offers to pick up a recent one.
  useEffect(() => {
    let live = true;
    void (async () => {
      const found = await findResumable(repositories.sessions, now());
      const sessions = await repositories.sessions.list();
      if (!live) return;
      setResumable(found);
      setSessions(sessions);
      const [items, entries] = await Promise.all([
        repositories.items.list(),
        repositories.sessions.listAllEntries(),
      ]);
      if (live) setTempoGain(totalTempoGain(items, entries, now()));
    })();
    return () => {
      live = false;
    };
  }, [repositories, now]);

  async function end(sessionId: string) {
    const ended = await endSession(repositories.sessions, sessionId, now());
    setResumable(undefined);
    setSessions(await repositories.sessions.list());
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
      {sessions !== undefined && (
        <WeekBoxes
          days={practisedDaysThisWeek(sessions, now())}
          count={sessionsThisWeek(sessions, now())}
        />
      )}
      {tempoGain !== undefined && (
        <div className="kpis">
          <KpiTile
            label={`Tempo gains, ${TEMPO_PERIOD_DAYS} days`}
            value={`${gainLabel(tempoGain)} bpm`}
            positive={tempoGain > 0}
          />
        </div>
      )}
      <section className="settings" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Settings</h2>
        <ThemeToggle />
        <SoundToggle />
      </section>
    </main>
  );
}
