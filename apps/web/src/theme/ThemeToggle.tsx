import { useTheme } from './ThemeProvider';
import type { ThemePreference } from './theme';

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Match system' },
  { value: 'paper', label: 'Paper' },
  { value: 'stage', label: 'Stage' },
];

/** Settings control: Paper, Stage, or follow the system. */
export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  return (
    <fieldset className="segmented">
      <legend className="label">Theme</legend>
      {OPTIONS.map((o) => (
        <label key={o.value}>
          <input
            type="radio"
            name="theme"
            value={o.value}
            checked={preference === o.value}
            onChange={() => setPreference(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
