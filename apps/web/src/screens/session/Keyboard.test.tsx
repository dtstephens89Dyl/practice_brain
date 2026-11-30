import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

async function open() {
  const seeded = await seedSession(['A Dorian', 'Blues lick', 'Spider']);
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

const press = (key: string) => fireEvent.keyDown(window, { key });
const phase = () => document.querySelector('.session')?.getAttribute('data-phase');

describe('Keyboard and pedal', () => {
  it('number keys log the matching outcome', async () => {
    const { services, sessionId } = await open();
    press(' ');
    expect(phase()).toBe('playing');
    press('3');
    expect(phase()).toBe('logging');
    expect(screen.getByRole('button', { name: 'Struggled' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.outcome).toBe('struggled');
    });
  });

  it('page down logs done and moves on', async () => {
    const { services, sessionId } = await open();
    press('PageDown'); // Ready: start the item
    expect(phase()).toBe('playing');
    press('PageDown'); // Playing: Done, then on
    expect(phase()).toBe('up-next');
    press('PageDown'); // Up next: the next item
    expect(phase()).toBe('ready');
    expect(screen.getByRole('heading', { name: 'Blues lick' })).toBeInTheDocument();
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.outcome).toBe('done');
    });
  });

  it('space toggles pause', async () => {
    await open();
    press(' ');
    expect(phase()).toBe('playing');
    press(' ');
    expect(phase()).toBe('paused');
    expect(screen.getByText('paused')).toBeInTheDocument();
    press(' ');
    expect(phase()).toBe('playing');
    press('PageUp');
    expect(phase()).toBe('paused');
    press('PageUp');
    expect(phase()).toBe('playing');
  });

  it('arrow keys nudge the tempo', async () => {
    await open();
    press('ArrowRight');
    press('ArrowRight');
    press('ArrowLeft');
    // 100 + 4 + 4 − 8 (SES-12 ladder).
    expect(document.querySelector('.tempo__now')).toHaveTextContent('100');
  });

  it('ignores keys typed into a field and with modifiers', async () => {
    await open();
    fireEvent.keyDown(window, { key: ' ', ctrlKey: true });
    expect(phase()).toBe('ready');
    const input = document.createElement('input');
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: ' ' });
    expect(phase()).toBe('ready');
    input.remove();
  });
});
