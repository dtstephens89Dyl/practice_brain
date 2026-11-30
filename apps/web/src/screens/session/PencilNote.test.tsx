import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

async function open() {
  const seeded = await seedSession(['A Dorian', 'Blues lick']);
  const view = renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return { ...seeded, view };
}

const phase = () => document.querySelector('.session')?.getAttribute('data-phase');

describe('Pencil note', () => {
  it('note is limited to 60 characters', async () => {
    const user = userEvent.setup();
    const { services, sessionId, itemIds } = await open();
    await user.click(screen.getByRole('button', { name: '+ note' }));
    const field = screen.getByRole('textbox', { name: 'Pencil note' });
    expect(field).toHaveAttribute('maxLength', '60');
    fireEvent.change(field, { target: { value: 'x'.repeat(75) } });
    expect(field).toHaveValue('x'.repeat(60));
    await user.type(field, '{Enter}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('x'.repeat(60))).toHaveClass('pencil-note');
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.note).toBe('x'.repeat(60));
      const item = await services.repositories.items.get(itemIds[0] ?? '');
      expect(item?.lastNote).toBe('x'.repeat(60));
    });
  });

  it('last note shows on the item sheet next time', async () => {
    const user = userEvent.setup();
    const first = await open();
    fireEvent.keyDown(window, { key: 'n' });
    await user.type(screen.getByRole('textbox', { name: 'Pencil note' }), 'Watch bar 3{Enter}');
    await waitFor(async () => {
      const item = await first.services.repositories.items.get(first.itemIds[0] ?? '');
      expect(item?.lastNote).toBe('Watch bar 3');
    });
    first.view.unmount();

    // A later session over the same library.
    const { sessions } = first.services.repositories;
    const later = await sessions.create({
      mode: 'practice',
      lengthMinutes: 15,
      seed: 2,
      status: 'in-progress',
      startedAt: new Date().toISOString(),
    });
    await sessions.createEntries([
      { sessionId: later.id, itemId: first.itemIds[0] ?? '', position: 0, plannedSeconds: 300 },
    ]);
    renderWithServices(<SessionScreen sessionId={later.id} onExit={() => {}} />, first.services);
    expect(await screen.findByText('Watch bar 3')).toHaveClass('pencil-note');
  });

  it('shortcuts are ignored while typing a note', async () => {
    const user = userEvent.setup();
    await open();
    fireEvent.keyDown(window, { key: ' ' });
    expect(phase()).toBe('playing');
    fireEvent.keyDown(window, { key: 'N' });
    const field = screen.getByRole('textbox', { name: 'Pencil note' });
    expect(field).toHaveFocus();
    await user.type(field, 'slow 1 2 ');
    expect(field).toHaveValue('slow 1 2 ');
    expect(phase()).toBe('playing');
    await user.type(field, '{Escape}');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText('slow 1 2')).not.toBeInTheDocument();
    // Shortcuts work again once the field closes.
    fireEvent.keyDown(window, { key: '2' });
    expect(phase()).toBe('logging');
  });

  it('a note written while logging is saved with the outcome', async () => {
    const user = userEvent.setup();
    const { services, itemIds } = await open();
    fireEvent.keyDown(window, { key: ' ' });
    fireEvent.keyDown(window, { key: '3' });
    expect(phase()).toBe('logging');
    await user.click(screen.getByRole('button', { name: '+ note' }));
    await user.type(
      screen.getByRole('textbox', { name: 'Pencil note' }),
      'Thumb behind neck{Enter}',
    );
    await waitFor(async () => {
      const item = await services.repositories.items.get(itemIds[0] ?? '');
      expect(item?.lastNote).toBe('Thumb behind neck');
      expect(item?.lastPlayedAt).toBeDefined();
    });
  });
});
