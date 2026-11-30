import {
  REFLECTION_MAX_LENGTH,
  REFLECTION_PROMPTS,
  cleanAnswer,
  type Item,
  type Session,
} from '@practice-brain/core';
import { useId, useState } from 'react';
import { useServices } from '../../app/AppContext';

type Step = 'better' | 'next' | 'done';

/**
 * SES-10: two optional prompts after a session. Enter (or the right pedal)
 * saves or skips the open prompt and moves on. Nothing is required or graded.
 */
export function Reflection({
  session,
  items,
  suggestedItemId,
}: {
  session: Session;
  /** Items played this session, for pinning the "Next time" answer as a focus. */
  items: readonly Item[];
  suggestedItemId?: string;
}) {
  const { repositories } = useServices();
  const [step, setStep] = useState<Step>('better');
  const [draft, setDraft] = useState('');
  const [answers, setAnswers] = useState<{ better?: string; next?: string }>(
    session.reflection ?? {},
  );
  const [pinTo, setPinTo] = useState(suggestedItemId ?? '');
  const [pinned, setPinned] = useState<string>();
  const id = useId();

  async function advance() {
    if (step === 'done') return;
    const answer = cleanAnswer(draft);
    const next = { ...answers, ...(answer === undefined ? {} : { [step]: answer }) };
    setAnswers(next);
    setDraft('');
    setStep(step === 'better' ? 'next' : 'done');
    if (answer !== undefined) await repositories.sessions.update(session.id, { reflection: next });
  }

  async function pin() {
    const item = items.find((i) => i.id === pinTo);
    if (item === undefined || answers.next === undefined) return;
    await repositories.items.update(item.id, { focus: answers.next });
    setPinned(item.name);
  }

  return (
    <section className="reflection" aria-label="Reflection">
      {answers.better !== undefined && <p className="pencil-note">Better: {answers.better}</p>}
      {answers.next !== undefined && <p className="pencil-note">Next time: {answers.next}</p>}
      {step !== 'done' && (
        <div className="field">
          <label htmlFor={`${id}-${step}`}>{REFLECTION_PROMPTS[step]}</label>
          <input
            key={step}
            id={`${id}-${step}`}
            className="reflection__field"
            value={draft}
            maxLength={REFLECTION_MAX_LENGTH}
            autoFocus
            onChange={(e) => setDraft(e.target.value.slice(0, REFLECTION_MAX_LENGTH))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === 'PageDown') {
                e.preventDefault();
                e.stopPropagation();
                void advance();
              }
            }}
          />
          <p className="editor__hint">Enter to {draft.trim() === '' ? 'skip' : 'save'}.</p>
        </div>
      )}
      {step === 'done' && answers.next !== undefined && items.length > 0 && (
        <div className="reflection__pin">
          {pinned !== undefined ? (
            <p>Pinned as the focus for {pinned}.</p>
          ) : (
            <>
              <label htmlFor={`${id}-pin`}>Pin as the focus for</label>
              <select id={`${id}-pin`} value={pinTo} onChange={(e) => setPinTo(e.target.value)}>
                <option value="">No item</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
              <button type="button" className="key" disabled={pinTo === ''} onClick={() => void pin()}>
                Pin
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
