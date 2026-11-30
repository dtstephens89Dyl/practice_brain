import type { ReactNode } from 'react';

export interface ChipOption {
  value: string;
  label: string;
}

interface ChipPickerProps {
  legend: string;
  options: readonly ChipOption[];
  selected: readonly string[];
  onToggle: (value: string) => void;
  /** Chips marked as problems (e.g. names that are not keys). */
  invalid?: readonly string[];
  describedBy?: string;
  children?: ReactNode;
}

/** A row of toggle chips: tap one to add or remove its value. */
export function ChipPicker({
  legend,
  options,
  selected,
  onToggle,
  invalid = [],
  describedBy,
  children,
}: ChipPickerProps) {
  return (
    <fieldset className="field" aria-describedby={describedBy}>
      <legend>{legend}</legend>
      <div className="chip-picker">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            className={`chip chip--toggle${invalid.includes(o.value) ? ' chip--invalid' : ''}`}
            aria-pressed={selected.includes(o.value)}
            onClick={() => onToggle(o.value)}
          >
            {o.label}
          </button>
        ))}
        {children}
      </div>
    </fieldset>
  );
}
