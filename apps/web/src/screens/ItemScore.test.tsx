import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ItemEditor } from './ItemEditor';

// alphaTab is mocked at the module boundary: the app only loads it through notation/alphatab.
const created: FakeApi[] = [];
class FakeApi {
  tex = vi.fn();
  destroy = vi.fn();
  error = { on: vi.fn() };
  renderFinished = { on: vi.fn() };
  constructor(
    public element: HTMLElement,
    public settings: unknown,
  ) {
    created.push(this);
  }
}
vi.mock('../notation/alphatab', () => ({
  loadAlphaTab: () => Promise.resolve({ AlphaTabApi: FakeApi, StaveProfile: { ScoreTab: 1 } }),
}));

const LICK = '\\title "Test lick" 5.3 7.3 8.3 | 5.2 7.2 8.2';

describe('Score tab', () => {
  it('alphaTex input renders a preview', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<ItemEditor title="Add item" onSave={onSave} onCancel={() => {}} />);
    await user.type(screen.getByLabelText('Name'), 'Test lick');
    await user.click(screen.getByRole('tab', { name: 'Score' }));
    expect(screen.getByText('Type alphaTex to see notation and tab here.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('alphaTex'), { target: { value: LICK } });
    expect(await screen.findByRole('img', { name: 'Score preview' })).toBeInTheDocument();
    await waitFor(() => expect(created.at(-1)?.tex).toHaveBeenCalledWith(LICK));
    expect(created.at(-1)?.settings).toMatchObject({ display: { staveProfile: 1 } });

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Test lick', score: { kind: 'alphatex', source: LICK } }),
    );
  });

  it('a name error brings the Details tab back', async () => {
    const user = userEvent.setup();
    render(<ItemEditor title="Add item" onSave={vi.fn()} onCancel={() => {}} />);
    await user.click(screen.getByRole('tab', { name: 'Score' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('tab', { name: 'Details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Give it a name.')).toBeInTheDocument();
  });
});
