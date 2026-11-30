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

describe('themes', () => {
  it('uses the Stage theme when the system prefers dark', () => {
    const system = stubMatchMedia(true);
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('stage');

    act(() => system.setDark(false));
    expect(document.documentElement.dataset.theme).toBe('paper');
  });

  it('uses Paper when the system is light', () => {
    stubMatchMedia(false);
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(screen.getByRole('radio', { name: 'Match system' })).toBeChecked();
  });

  it('manual theme choice overrides the system and persists', async () => {
    stubMatchMedia(true);
    const user = userEvent.setup();
    const first = renderToggle();

    await user.click(screen.getByRole('radio', { name: 'Paper' }));
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('paper');

    first.unmount();
    delete document.documentElement.dataset.theme;
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('paper');
    expect(screen.getByRole('radio', { name: 'Paper' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Match system' }));
    expect(document.documentElement.dataset.theme).toBe('stage');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});
