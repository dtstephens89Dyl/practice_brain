import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithServices } from '../test/services';
import { Library } from './Library';

describe('Library: add an item', () => {
  it('adding an item shows it in the library', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole('button', { name: 'Add item' }));
    expect(screen.getByRole('radio', { name: '◐ Learning' })).toBeChecked();
    await user.type(screen.getByLabelText('Name'), 'A Dorian, position 5');
    await user.type(screen.getByLabelText('Keys'), 'A, D');
    await user.type(screen.getByLabelText('Tempo (bpm)'), '96');
    await user.type(screen.getByLabelText('Technique tags'), 'alt picking');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const list = await screen.findByRole('list', { name: 'Library items' });
    const row = within(list).getByText('A Dorian, position 5').closest('li') as HTMLElement;
    expect(within(row).getByText('Learning')).toBeInTheDocument();
    expect(within(row).getByText('New')).toBeInTheDocument();
    expect(within(row).getByText('no goal')).toHaveClass('muted');

    const [saved] = await services.repositories.items.list();
    expect(saved).toMatchObject({
      name: 'A Dorian, position 5',
      status: 'learning',
      keys: ['A', 'D'],
      currentKey: 'A',
      tempo: 96,
      tags: ['alt picking'],
    });
  });

  it('shows a message and keeps the form open when the name is empty', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole('button', { name: 'Add item' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Give it a name.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(await services.repositories.items.list()).toEqual([]);
  });

  it('rejects a tempo outside 20 to 400 bpm', async () => {
    const user = userEvent.setup();
    const { services } = renderWithServices(<Library />);

    await user.click(await screen.findByRole('button', { name: 'Add item' }));
    await user.type(screen.getByLabelText('Name'), 'Spider exercise');
    await user.type(screen.getByLabelText('Target tempo (bpm)'), '500');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Tempo should be 20–400 bpm.')).toBeInTheDocument();
    expect(await services.repositories.items.list()).toEqual([]);
  });
});
