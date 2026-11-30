import {
  APP_NAME,
  READY_PROMPT,
  TEMPO_PERIOD_DAYS,
  endSession,
  findResumable,
  gainLabel,
  knownMoves,
  lastNextTime,
  libraryBalance,
  practiceSeconds,
  practiceSecondsThisWeek,
  practiceTimeLabel,
  practisedDaysThisWeek,
  readyToMarkKnown,
  resumePrompt,
  sessionsThisWeek,
  totalTempoGain,
  type Item,
  type LibraryFilter,
  type Resumable,
  type Session,
  type SessionEntry,
} from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../app/AppContext';
import { markItemKnown } from '../app/markKnown';
import { SoundToggle } from '../app/SoundToggle';
import { KpiTile } from '../components/KpiTile';
import { WeekBoxes } from '../components/WeekBoxes';
import { ThemeToggle } from '../theme/ThemeToggle';
import { BackupSettings } from '../app/BackupSettings';

interface HomeProps {
  /** Goes to session setup. */
  onStart?: () => void;
  /** Opens the library with a filter, e.g. Due. */
  onOpenLibrary?: (filter: LibraryFilter) => void;
  /** Opens an interrupted session at its first unlogged item. */
  onResume?: (sessionId: string) => void;
  /** Opens the wrap-up of a session ended from here. */
  onWrapUp?: (sessionId: string) => void;
}

interface Records {
  sessions: Session[];
  items: Item[];
  entries: SessionEntry[];
}

/** Home: the week, the few numbers that matter, and anything waiting on you. */
export function Home({ onStart, onOpenLibrary, onResume, onWrapUp }: HomeProps) {
  const { repositories, now } = useServices();
  const [resumable, setResumable] = useState<Resumable>();
  const [records, setRecords] = useState<Records>();
  const [version, setVersion] = useState(0);

  // Ends sessions left open over 12 hours and offers to pick up a recent one,
  // then reads what the week boxes and tiles need.
  useEffect(() => {
    let live = true;
    void (async () => {
      const found = await findResumable(repositories.sessions, now());
      const [sessions, items, entries] = await Promise.all([
        repositories.sessions.list(),
        repositories.items.list(),
        repositories.sessions.listAllEntries(),
      ]);
      if (!live) return;
      setResumable(found);
      setRecords({ sessions, items, entries });
    })();
    return () => {
      live = false;
    };
  }, [repositories, now, version]);

  async function end(sessionId: string) {
    const ended = await endSession(repositories.sessions, sessionId, now());
    setVersion((v) => v + 1);
    if (ended.status === 'completed') onWrapUp?.(sessionId);
  }

  async function markKnown(item: Item) {
    await markItemKnown(repositories, item, now());
    setVersion((v) => v + 1);
  }

  const at = now();
  const ready = records === undefined ? [] : readyToMarkKnown(records.items, records.entries);
  const gain = records === undefined ? 0 : totalTempoGain(records.items, records.entries, at);
  const balance = libraryBalance(records?.items ?? [], at);
  const lastTime = records === undefined ? undefined : lastNextTime(records.sessions);

  return (
    <main className="home">
      <h1>{APP_NAME}</h1>
      {lastTime !== undefined && <p className="pencil-note home__last-time">Last time: work on {lastTime}</p>}
      <div>
        {/* One primary key per screen: Resume takes it while a session waits. */}
        <button
          type="button"
          className={`key home__start${resumable === undefined ? ' key--primary' : ''}`}
          onClick={onStart}
        >
          Start a session
        </button>
      </div>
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
      {records !== undefined && (
        <>
          <div className="kpis">
            <WeekBoxes
              days={practisedDaysThisWeek(records.sessions, at)}
              count={sessionsThisWeek(records.sessions, at)}
            >
              {/* PRG-6: the hours adding up, this week and all time. */}
              <p className="practice-time__week">
                {practiceTimeLabel(practiceSecondsThisWeek(records.entries, at))} this week
              </p>
              <p className="practice-time__total">
                {practiceTimeLabel(practiceSeconds(records.entries))} practised
              </p>
            </WeekBoxes>
            <KpiTile
              label={`Tempo gains, ${TEMPO_PERIOD_DAYS} days`}
              value={`${gainLabel(gain)} bpm`}
              positive={gain > 0}
            />
            <KpiTile
              label={`Moved to Known, ${TEMPO_PERIOD_DAYS} days`}
              value={knownMoves(records.items, at)}
            />
            <section className="sheet kpi balance" aria-labelledby="balance-heading">
              <h2 id="balance-heading" className="label">
                Library
              </h2>
              <p className="balance__counts">
                <span className="balance__known">
                  <span aria-hidden="true">●</span> {balance.known} Known
                </span>
                <span>
                  <span aria-hidden="true">◐</span> {balance.learning} Learning
                </span>
              </p>
              {balance.due > 0 && (
                <button
                  type="button"
                  className="link balance__due"
                  onClick={() => onOpenLibrary?.('due')}
                >
                  {balance.due} due
                </button>
              )}
            </section>
          </div>
          {ready.length > 0 && (
            <section className="sheet ready" aria-labelledby="ready-heading">
              <h2 id="ready-heading" className="label">
                {READY_PROMPT}
              </h2>
              <ul className="ready__list">
                {ready.map((item) => (
                  <li key={item.id} className="ready__item">
                    <span className="ready__name">{item.name}</span>
                    <button type="button" className="key" onClick={() => void markKnown(item)}>
                      Mark Known
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <section className="settings" aria-labelledby="settings-heading">
        <h2 id="settings-heading">Settings</h2>
        <ThemeToggle />
        <SoundToggle />
        <BackupSettings />
      </section>
    </main>
  );
}
