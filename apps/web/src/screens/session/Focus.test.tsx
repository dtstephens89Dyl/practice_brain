import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

async function open(focus?: string) {
  const seeded = await seedSession(['A Dorian', 'Blues lick']);
  if (focus !== undefined)
    await seeded.services.repositories.items.update(seeded.itemIds[0] ?? '', { focus });
  renderWithServices(
    <SessionScreen sessionId={seeded.sessionId} onExit={() => {}} />,
    seeded.services,
  );
  await screen.findByRole('button', { name: 'Start item' });
  return seeded;
}

describe('Focus (SES-9)', () => {
  it('the focus line shows under the item name', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await open('Even 16ths across the string change');
    const line = screen.getByText('Even 16ths across the string change');
    expect(line).toHaveClass('session__focus');
    expect(screen.getByRole('heading', { name: 'A Dorian' }).nextElementSibling).toBe(line);

    await user.click(screen.getByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(async () => {
      const [entry] = await services.repositories.sessions.listEntries(sessionId);
      expect(entry?.focus).toBe('Even 16ths across the string change');
    });
  });

  it('no focus leaves the name zone unchanged', async () => {
    await open();
    expect(document.querySelector('.session__focus')).toBeNull();
    expect(screen.getByRole('heading', { name: 'A Dorian' }).nextElementSibling).toHaveClass(
      'session__key',
    );
  });

  it('a pencil note can become the next focus', async () => {
    const user = userEvent.setup();
    const { services, itemIds } = await open();
    await user.click(screen.getByRole('button', { name: '+ note' }));
    await user.type(screen.getByRole('textbox', { name: 'Pencil note' }), 'Relax the pick hand{Enter}');
    await user.click(screen.getByRole('button', { name: 'Use as next focus' }));
    await waitFor(async () => {
      expect((await services.repositories.items.get(itemIds[0] ?? ''))?.focus).toBe(
        'Relax the pick hand',
      );
    });
    expect(screen.getByRole('button', { name: 'Next focus set' })).toBeDisabled();
  });
});
