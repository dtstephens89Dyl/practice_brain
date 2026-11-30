import {
  READY_PROMPT,
  spotCleanLine,
  milestoneLine,
  pinSuggestion,
  playedItems,
  tempoGainLine,
  wrapUpSummary,
  type Item,
  type Session,
  type WrapUpSummary,
} from '@practice-brain/core';
import { useEffect, useState } from 'react';
import { useServices } from '../../app/AppContext';
import { markItemKnown } from '../../app/markKnown';
import { StatusChip } from '../../components/StatusChip';
import { Reflection } from './Reflection';

/**
 * The wrap-up sheet: minutes played, tempo gains, items ready to mark Known
 * and due items the next session will favour. Waits for `saved` so the
 * last logged entry is counted.
 */
export function WrapUp({ session, saved }: { session: Session; saved: () => Promise<void> }) {
  const { repositories, now } = useServices();
  const [summary, setSummary] = useState<WrapUpSummary>();
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [played, setPlayed] = useState<{ items: Item[]; suggested?: string }>({ items: [] });

  useEffect(() => {
    let live = true;
    void (async () => {
      await saved();
      const [entries, allEntries, items] = await Promise.all([
        repositories.sessions.listEntries(session.id),
        repositories.sessions.listAllEntries(),
        repositories.items.list({ includeDeleted: true }),
      ]);
      if (!live) return;
      setSummary(wrapUpSummary({ entries, allEntries, items, now: now() }));
      setPlayed({ items: playedItems(entries, items), suggested: pinSuggestion(entries) });
    })();
    return () => {
      live = false;
    };
  }, [repositories, session.id, saved, now]);

  async function markKnown(item: Item) {
    await markItemKnown(repositories, item, now());
    setMarked((s) => new Set(s).add(item.id));
  }

  if (summary === undefined) return null;
  return (
    <div className="wrapup">
      <h1 className="wrapup__title">Session done</h1>
      <div className="wrapup__tile">
        <span className="label">Minutes played</span>
        <span className="wrapup__minutes">{summary.minutesPlayed}</span>
      </div>
      {/* PRG-7: one quiet pencil line, nothing more. */}
      {summary.milestone !== undefined && (
        <p className="pencil-note wrapup__milestone">{milestoneLine(summary.milestone)}</p>
      )}

      {summary.tempoGains.length > 0 && (
        <section aria-labelledby="gains-heading">
          <h2 id="gains-heading" className="label">
            Tempo
          </h2>
          <ul className="wrapup__list">
            {summary.tempoGains.map((g) => (
              <li key={g.itemId} className="wrapup__gain">
                {tempoGainLine(g)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.suggestions.map((s) => (
        <p key={s} className="pencil-note">
          {s}
        </p>
      ))}

      {summary.readyToMarkKnown.length > 0 && (
        <section aria-labelledby="ready-heading">
          <h2 id="ready-heading" className="label">
            {READY_PROMPT}
          </h2>
          <ul className="wrapup__list">
            {summary.readyToMarkKnown.map((item) => (
              <li key={item.id} className="wrapup__ready">
                {/* NOT-8: a clean spot goes back into the full piece. */}
                <span className={item.bars === undefined ? undefined : 'pencil-note'}>
                  {spotCleanLine(item) ?? item.name}
                </span>
                {marked.has(item.id) ? (
                  <StatusChip status="known" />
                ) : (
                  <button type="button" className="key" onClick={() => void markKnown(item)}>
                    Mark Known
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.favourNext.length > 0 && (
        <section aria-labelledby="due-heading">
          <h2 id="due-heading" className="label">
            Due next
          </h2>
          <p className="wrapup__due">{summary.favourNext.map((i) => i.name).join(' · ')}</p>
        </section>
      )}

      <Reflection session={session} items={played.items} suggestedItemId={played.suggested} />
    </div>
  );
}
