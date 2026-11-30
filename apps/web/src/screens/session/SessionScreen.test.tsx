import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession } from '../../test/session';
import { renderWithServices } from '../../test/services';
import { SessionScreen } from './SessionScreen';

const LOG_ORDER = ['Nailed it', 'Done', 'Struggled', 'Skip'];

function actionLabels() {
  return within(screen.getByRole('contentinfo', { name: 'Actions' }))
    .getAllByRole('button')
    .map((b) => b.textContent);
}

describe('Session screen', () => {
  it('shows the four zones in the Ready state', async () => {
    const { services, sessionId } = await seedSession(['A Dorian', 'Blues lick', 'Spider']);
    renderWithServices(<SessionScreen sessionId={sessionId} onExit={() => {}} />, services);

    expect(await screen.findByRole('heading', { name: 'A Dorian' })).toBeInTheDocument();
    expect(screen.getByText('Practice · 15 min')).toBeInTheDocument();
    expect(screen.getByText('Item 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(screen.getByText('Key A')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('5:00');
    expect(screen.getByText('/ 120 goal')).toBeInTheDocument();
    expect(actionLabels()).toEqual(['Start item']);
  });

  it('action bar keys are always in the same order', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await seedSession(['A Dorian', 'Blues lick']);
    renderWithServices(<SessionScreen sessionId={sessionId} onExit={() => {}} />, services);

    await user.click(await screen.findByRole('button', { name: 'Start item' }));
    expect(actionLabels()).toEqual(LOG_ORDER);
    expect(screen.getByRole('button', { name: 'Done' })).toHaveClass('key--primary');

    await user.click(screen.getByRole('button', { name: 'Struggled' }));
    expect(actionLabels()).toEqual(LOG_ORDER);
    expect(screen.getByRole('button', { name: 'Struggled' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('pausing shows paused and resume continues', async () => {
    const user = userEvent.setup();
    const { services, sessionId } = await seedSession(['A Dorian']);
    renderWithServices(<SessionScreen sessionId={sessionId} onExit={() => {}} />, services);

    await user.click(await screen.findByRole('button', { name: 'Start item' }));
    await user.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByText('paused')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.queryByText('paused')).not.toBeInTheDocument();
    expect(actionLabels()).toEqual(LOG_ORDER);
  });
});

describe('Session screen: keys', () => {
  it('the key shows with its tonality on the session screen', async () => {
    const { services, sessionId, itemIds } = await seedSession(['Slow blues']);
    await services.repositories.items.update(itemIds[0] ?? '', {
      type: 'song',
      keys: ['Eb'],
      currentKey: 'Eb',
      tonality: 'major',
    });
    renderWithServices(<SessionScreen sessionId={sessionId} onExit={() => {}} />, services);
    expect(await screen.findByText('Key E♭ major')).toBeInTheDocument();
  });
});
