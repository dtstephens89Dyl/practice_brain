import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ItemEditor } from './ItemEditor';

function renderEditor(props: Partial<Parameters<typeof ItemEditor>[0]> = {}) {
  const onSave = vi.fn();
  render(<ItemEditor title="Add item" onSave={onSave} onCancel={() => {}} {...props} />);
  return { onSave };
}

describe('Item editor: major or minor (LIB-7)', () => {
  it('a song cannot be saved without major or minor', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText('Name'), 'Slow blues in E');
    await user.selectOptions(screen.getByLabelText('Type'), 'Song');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByText('Choose Major or Minor')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'Minor' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'song', tonality: 'minor' }),
      undefined,
    );
  });

  it('scales do not show the major or minor choice', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText('Name'), 'A Dorian');
    expect(screen.queryByRole('group', { name: 'Major or minor' })).toBeNull();

    // A tonality picked on a song is dropped when the type changes back.
    await user.selectOptions(screen.getByLabelText('Type'), 'Song');
    await user.click(screen.getByRole('radio', { name: 'Major' }));
    await user.selectOptions(screen.getByLabelText('Type'), 'Scale');
    expect(screen.queryByRole('group', { name: 'Major or minor' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty('tonality');
  });

  it('a song saved before major or minor existed must choose one when edited', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor({
      title: 'Edit item',
      initial: { name: 'Old song', type: 'song', status: 'learning', keys: ['E'], tags: [] },
    });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose Major or Minor')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });
});

describe('Item editor: technique tags (LIB-8)', () => {
  it('tapping a preset chip adds and removes the tag', async () => {
    const user = userEvent.setup();
    const { onSave } = renderEditor();
    await user.type(screen.getByLabelText('Name'), 'Sweep etude');
    const tags = screen.getByRole('group', { name: 'Technique tags' });
    expect(within(tags).getAllByRole('button', { pressed: false })).toHaveLength(14);

    await user.click(within(tags).getByRole('button', { name: 'sweep picking' }));
    await user.click(within(tags).getByRole('button', { name: 'legato' }));
    await user.click(within(tags).getByRole('button', { name: 'sweep picking' }));
    expect(within(tags).getByRole('button', { name: 'legato' })).toHaveAttribute('aria-pressed', 'true');

    await user.type(screen.getByLabelText('Add tag'), '  Double Stops {Enter}');
    expect(within(tags).getByRole('button', { name: 'double stops' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({ tags: ['legato', 'double stops'] });
  });

  it('my own tags appear as chips on other items', () => {
    renderEditor({
      library: [
        {
          id: '1',
          createdAt: '2026-11-01T00:00:00.000Z',
          updatedAt: '2026-11-01T00:00:00.000Z',
          name: 'Travis tune',
          type: 'song',
          status: 'learning',
          keys: [],
          tags: ['travis picking'],
        },
      ],
    });
    const tags = screen.getByRole('group', { name: 'Technique tags' });
    expect(within(tags).getByRole('button', { name: 'travis picking' })).toHaveAttribute('aria-pressed', 'false');
  });
});
