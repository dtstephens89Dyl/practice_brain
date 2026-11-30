import {
  ITEM_TYPES,
  hasErrors,
  normalizeItem,
  validateItem,
  type ItemErrors,
  type ItemStatus,
  type ItemType,
  type NewItem,
  type ScoreRef,
} from '@practice-brain/core';
import { useId, useState, type FormEvent } from 'react';
import { LazyScoreView } from '../notation/LazyScoreView';

const TYPE_LABELS: Record<ItemType, string> = {
  scale: 'Scale',
  song: 'Song',
  lick: 'Lick',
  exercise: 'Exercise',
};

/** Form values as typed. Numbers stay strings until save. */
interface FormValues {
  name: string;
  type: ItemType;
  status: ItemStatus;
  keys: string;
  currentKey: string;
  tempo: string;
  targetTempo: string;
  tags: string;
  /** alphaTex typed on the Score tab. */
  scoreTex: string;
}

const EMPTY: FormValues = {
  name: '',
  type: 'scale',
  status: 'learning',
  keys: '',
  currentKey: '',
  tempo: '',
  targetTempo: '',
  tags: '',
  scoreTex: '',
};

export function toFormValues(item?: Partial<NewItem>): FormValues {
  if (item === undefined) return EMPTY;
  return {
    name: item.name ?? '',
    type: item.type ?? 'scale',
    status: item.status ?? 'learning',
    keys: (item.keys ?? []).join(', '),
    currentKey: item.currentKey ?? '',
    tempo: item.tempo?.toString() ?? '',
    targetTempo: item.targetTempo?.toString() ?? '',
    tags: (item.tags ?? []).join(', '),
    scoreTex: item.score?.kind === 'alphatex' ? item.score.source : '',
  };
}

const splitList = (s: string) => s.split(',');
const toBpm = (s: string) => (s.trim() === '' ? undefined : Number(s));

/** The item the form describes. Fields the form doesn't show come from `base`. */
function toItem(v: FormValues, base?: NewItem): NewItem {
  return {
    ...base,
    name: v.name,
    type: v.type,
    status: v.status,
    keys: splitList(v.keys),
    currentKey: v.currentKey === '' ? undefined : v.currentKey,
    tempo: toBpm(v.tempo),
    targetTempo: toBpm(v.targetTempo),
    tags: splitList(v.tags),
    score: toScore(v.scoreTex, base?.score),
  };
}

/** Typed alphaTex wins; clearing it removes an alphaTex score but keeps any other kind. */
function toScore(tex: string, base?: ScoreRef): ScoreRef | undefined {
  if (tex.trim() !== '') return { kind: 'alphatex', source: tex };
  return base?.kind === 'alphatex' ? undefined : base;
}

type EditorTab = 'details' | 'score';

interface ItemEditorProps {
  title: string;
  /** The item being edited; omit to add a new one. */
  initial?: NewItem;
  onSave: (item: NewItem) => Promise<void> | void;
  onCancel: () => void;
  /** Shown when editing: asks to remove the item. */
  onRemove?: () => void;
}

/** Add or edit an item. Validation follows LIB-1; errors keep the form open. */
export function ItemEditor({ title, initial, onSave, onCancel, onRemove }: ItemEditorProps) {
  const [values, setValues] = useState<FormValues>(() => toFormValues(initial));
  const [errors, setErrors] = useState<ItemErrors>({});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<EditorTab>('details');
  const id = useId();

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const keyOptions = splitList(values.keys)
    .map((k) => k.trim())
    .filter((k, i, all) => k !== '' && all.indexOf(k) === i);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const item = toItem(values, initial);
    const found = validateItem(item);
    setErrors(found);
    if (hasErrors(found)) {
      setTab('details');
      return;
    }
    setSaving(true);
    try {
      await onSave(normalizeItem(item));
    } finally {
      setSaving(false);
    }
  }

  const field = (name: keyof ItemErrors) => ({
    'aria-invalid': errors[name] !== undefined,
    'aria-describedby': errors[name] !== undefined ? `${id}-${name}-error` : undefined,
  });
  const error = (name: keyof ItemErrors) =>
    errors[name] === undefined ? null : (
      <p className="field__error" id={`${id}-${name}-error`}>
        {errors[name]}
      </p>
    );

  return (
    <form className="sheet editor" onSubmit={submit} noValidate aria-labelledby={`${id}-title`}>
      <h1 id={`${id}-title`}>{title}</h1>

      <div className="tabs" role="tablist" aria-label="Item">
        {(['details', 'score'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-tab-${t}`}
            className="tab"
            aria-selected={tab === t}
            aria-controls={`${id}-panel`}
            onClick={() => setTab(t)}
          >
            {t === 'details' ? 'Details' : 'Score'}
          </button>
        ))}
      </div>

      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${tab}`}
        className="editor__panel"
      >
        {tab === 'details' && (
          <>
            <div className="field">
              <label htmlFor={`${id}-name`}>Name</label>
              <input
                id={`${id}-name`}
                value={values.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="A Dorian, position 5"
                autoFocus
                {...field('name')}
              />
              {error('name')}
            </div>

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-type`}>Type</label>
                <select
                  id={`${id}-type`}
                  value={values.type}
                  onChange={(e) => set('type', e.target.value as ItemType)}
                >
                  {ITEM_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="field">
                <legend>Status</legend>
                <div className="segmented">
                  {(['learning', 'known'] as const).map((s) => (
                    <label key={s}>
                      <input
                        type="radio"
                        name={`${id}-status`}
                        value={s}
                        checked={values.status === s}
                        onChange={() => set('status', s)}
                      />
                      <span className="glyph">{s === 'known' ? '●' : '◐'}</span>
                      {s === 'known' ? ' Known' : ' Learning'}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-keys`}>Keys</label>
                <input
                  id={`${id}-keys`}
                  value={values.keys}
                  onChange={(e) => set('keys', e.target.value)}
                  placeholder="A, D, G"
                />
              </div>
              <div className="field">
                <label htmlFor={`${id}-current-key`}>Current key</label>
                <select
                  id={`${id}-current-key`}
                  value={keyOptions.includes(values.currentKey) ? values.currentKey : ''}
                  onChange={(e) => set('currentKey', e.target.value)}
                  disabled={keyOptions.length === 0}
                >
                  <option value="">
                    {keyOptions.length === 0 ? 'Add keys first' : 'First key'}
                  </option>
                  {keyOptions.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="editor__row">
              <div className="field">
                <label htmlFor={`${id}-tempo`}>Tempo (bpm)</label>
                <input
                  id={`${id}-tempo`}
                  type="number"
                  inputMode="numeric"
                  value={values.tempo}
                  onChange={(e) => set('tempo', e.target.value)}
                  {...field('tempo')}
                />
                {error('tempo')}
              </div>
              <div className="field">
                <label htmlFor={`${id}-target`}>Target tempo (bpm)</label>
                <input
                  id={`${id}-target`}
                  type="number"
                  inputMode="numeric"
                  value={values.targetTempo}
                  onChange={(e) => set('targetTempo', e.target.value)}
                  {...field('targetTempo')}
                />
                {error('targetTempo')}
              </div>
            </div>

            <div className="field">
              <label htmlFor={`${id}-tags`}>Technique tags</label>
              <input
                id={`${id}-tags`}
                value={values.tags}
                onChange={(e) => set('tags', e.target.value)}
                placeholder="alt picking, legato"
              />
            </div>
          </>
        )}
        {tab === 'score' && (
          <>
            <div className="field">
              <label htmlFor={`${id}-tex`}>alphaTex</label>
              <textarea
                id={`${id}-tex`}
                className="editor__tex"
                value={values.scoreTex}
                onChange={(e) => set('scoreTex', e.target.value)}
                placeholder={'\\title "Lick" 5.3 7.3 8.3 | 5.2 7.2 8.2'}
                rows={5}
                spellCheck={false}
              />
            </div>
            {values.scoreTex.trim() === '' ? (
              <p className="editor__hint">Type alphaTex to see notation and tab here.</p>
            ) : (
              <LazyScoreView tex={values.scoreTex} label="Score preview" />
            )}
          </>
        )}
      </div>

      <div className="editor__actions">
        {onRemove !== undefined && (
          <button type="button" className="key key--quiet editor__remove" onClick={onRemove}>
            Remove
          </button>
        )}
        <button type="button" className="key" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="key key--primary" disabled={saving}>
          Save
        </button>
      </div>
    </form>
  );
}
