import { LEARNING_PERCENT, MODE_LABELS, SESSION_MODES, type SessionMode } from '@practice-brain/core';

interface ModeSelectorProps {
  value: SessionMode;
  onChange: (mode: SessionMode) => void;
}

/** Four large keys, each with its Known / Learning split as a bar; Mix shows one "Any" bar. */
export function ModeSelector({ value, onChange }: ModeSelectorProps) {
  return (
    <div className="modes" role="group" aria-label="Mode">
      {SESSION_MODES.map((mode) => {
        if (mode === 'mix') {
          return (
            <button
              key={mode}
              type="button"
              className="mode"
              aria-pressed={value === mode}
              onClick={() => onChange(mode)}
            >
              <span className="mode__name">{MODE_LABELS[mode]}</span>
              <span className="split" aria-hidden="true">
                <span className="split__any" data-testid="split-any" />
              </span>
              <span className="mode__split">
                Any
                <span className="visually-hidden"> : Known and Learning together</span>
              </span>
            </button>
          );
        }
        const learning = LEARNING_PERCENT[mode];
        const known = 100 - learning;
        return (
          <button
            key={mode}
            type="button"
            className="mode"
            aria-pressed={value === mode}
            onClick={() => onChange(mode)}
          >
            <span className="mode__name">{MODE_LABELS[mode]}</span>
            <span className="split" aria-hidden="true">
              <span className="split__known" style={{ flexGrow: known }} />
              <span className="split__learning" style={{ flexGrow: learning }} />
            </span>
            <span className="mode__split">
              {known}/{learning}
              <span className="visually-hidden">
                {` : ${known}% Known, ${learning}% Learning`}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
