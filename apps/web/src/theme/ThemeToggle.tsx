import { useTheme } from './ThemeProvider';

/** Settings control: one "Dark mode" switch, off by default. */
export function ThemeToggle() {
  const { dark, setDark } = useTheme();
  return (
    <label className="check">
      <input
        type="checkbox"
        role="switch"
        checked={dark}
        onChange={(e) => setDark(e.target.checked)}
      />
      Dark mode
    </label>
  );
}
