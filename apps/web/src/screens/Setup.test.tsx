import type { ItemStatus, Repositories } from '@practice-brain/core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithServices, testServices } from '../test/services';
import { Setup } from './Setup';
import { SETUP_STORAGE_KEY } from './setupPrefs';

async function addItems(repos: Repositories, status: ItemStatus, count: number) {
  for (let i = 1; i <= count; i++) {
    await repos.items.create({
      name: `${status === 'known' ? 'Known' : 'Learning'} item ${i}`,
      type: 'scale',
      status,
      keys: [],
      tags: [],
    });
  }
}

async function renderSetup(known = 10, learning = 10) {
  const services = testServices();
  await addItems(services.repositories, 'known', known);
  await addItems(services.repositories, 'learning', learning);
  renderWithServices(<Setup />, services);
  return services;
}

const setList = () => within(screen.getByRole('list', { name: 'Set list' })).getAllByRole('listitem');

afterEach(() => localStorage.clear());

describe('Setup: choose mode and length', () => {
  it('mode selector shows the split for each mode', async () => {
    await renderSetup();
    const modes = within(await screen.findByRole('group', { name: 'Mode' }));
    expect(modes.getByRole('button', { name: /Just Play.*100\/0/ })).toBeInTheDocument();
    expect(modes.getByRole('button', { name: /Practice.*60\/40/ })).toBeInTheDocument();
    expect(modes.getByRole('button', { name: /Challenge.*20\/80/ })).toBeInTheDocument();
  });

  it('changing length regenerates the preview', async () => {
    const user = userEvent.setup();
    await renderSetup();
    expect(await screen.findByRole('button', { name: '30 min' })).toHaveAttribute('aria-pressed', 'true');
    expect(setList()).toHaveLength(6);

    await user.click(screen.getByRole('button', { name: '60 min' }));
    expect(setList()).toHaveLength(12);

    await user.click(screen.getByRole('button', { name: /Just Play/ }));
    expect(setList().every((li) => li.textContent?.startsWith('Known'))).toBe(true);
  });

  it('remembers the last mode and length', async () => {
    const user = userEvent.setup();
    const first = await renderSetup();
    await user.click(await screen.findByRole('button', { name: /Challenge/ }));
    await user.click(screen.getByRole('button', { name: '15 min' }));
    expect(JSON.parse(localStorage.getItem(SETUP_STORAGE_KEY) ?? '{}')).toEqual({
      mode: 'challenge',
      lengthMinutes: 15,
    });

    document.body.innerHTML = '';
    renderWithServices(<Setup />, first);
    expect(await screen.findByRole('button', { name: /Challenge/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '15 min' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('defaults to 30 minutes with no saved choice', async () => {
    await renderSetup();
    expect(await screen.findByRole('button', { name: '30 min' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shortfall message shows the actual split and start stays enabled', async () => {
    const user = userEvent.setup();
    await renderSetup(5, 1);
    await user.click(await screen.findByRole('button', { name: /Challenge/ }));
    await user.click(screen.getByRole('button', { name: '15 min' }));

    expect(screen.getByText('Only 1 Learning item. Challenge will be 67/33 today.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start session' })).toBeEnabled();
  });
});
