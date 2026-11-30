import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubMatchMedia } from '../test/matchMedia';
import { ThemeProvider } from './ThemeProvider';
import { ThemeToggle } from './ThemeToggle';
import { THEME_STORAGE_KEY } from './theme';

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe('dark mode', () => {
  it('dark mode is off by default', () => {
    stubMatchMedia(false);
    renderToggle();
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('turning dark mode on applies the dark tokens and is remembered', async () => {
    stubMatchMedia(false);
    const user = userEvent.setup();
    const first = renderToggle();

    await user.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(document.documentElement.dataset.theme).toBe('stage');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('stage');

    first.unmount();
    delete document.documentElement.dataset.theme;
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('stage');
    expect(screen.getByRole('switch', { name: 'Dark mode' })).toBeChecked();

    await user.click(screen.getByRole('switch', { name: 'Dark mode' }));
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('paper');
  });

  it('the theme ignores the system dark setting', () => {
    const system = stubMatchMedia(true);
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('paper');

    act(() => system.setDark(false));
    act(() => system.setDark(true));
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(screen.getByRole('switch', { name: 'Dark mode' })).not.toBeChecked();
  });
});
