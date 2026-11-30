import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toBackup } from '@practice-brain/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithServices, testRepositories, testServices } from '../test/services';
import { BackupSettings, LAST_EXPORT_KEY } from './BackupSettings';

afterEach(() => localStorage.clear());

async function backupFile() {
  const other = testRepositories();
  await other.items.create({ name: 'From backup', type: 'lick', status: 'known', keys: [], tags: [] });
  const backup = toBackup(await other.backup.exportAll(), new Date('2026-11-12T10:00:00.000Z'));
  return new File([JSON.stringify(backup)], 'practice-brain-backup-2026-11-12.json', {
    type: 'application/json',
  });
}

describe('Backup settings (FND-6)', () => {
  it('import asks before replacing data', async () => {
    const user = userEvent.setup();
    const services = testServices();
    await services.repositories.items.create({ name: 'Mine', type: 'lick', status: 'known', keys: [], tags: [] });
    const onRestored = vi.fn();
    renderWithServices(<BackupSettings onRestored={onRestored} />, services);

    await user.upload(screen.getByLabelText('Import backup'), await backupFile());
    expect(await screen.findByText('This backup holds 1 item, 0 sessions, 0 score files.')).toBeInTheDocument();
    expect((await services.repositories.items.list()).map((i) => i.name)).toEqual(['Mine']);

    await user.click(screen.getByRole('button', { name: 'Replace my data' }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect((await services.repositories.items.list()).map((i) => i.name)).toEqual(['Mine']);

    await user.click(screen.getByRole('button', { name: 'Replace my data' }));
    const dialog = screen.getByRole('alertdialog');
    await user.click(dialog.querySelector('.key--primary') as HTMLElement);
    expect((await services.repositories.items.list()).map((i) => i.name)).toEqual(['From backup']);
    expect(onRestored).toHaveBeenCalled();
  });

  it('a file that is not a backup changes nothing and says why', async () => {
    const user = userEvent.setup();
    const services = testServices();
    renderWithServices(<BackupSettings onRestored={vi.fn()} />, services);
    await user.upload(screen.getByLabelText('Import backup'), new File(['{"nope": 1}'], 'x.json'));
    expect(await screen.findByRole('status')).toHaveTextContent("That file isn't a Practice Brain backup.");
    expect(screen.queryByRole('button', { name: 'Replace my data' })).toBeNull();
  });

  it('shows when the last export happened', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }));
    renderWithServices(<BackupSettings onRestored={vi.fn()} />);
    expect(screen.getByText('Never exported')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Export backup' }));
    expect(await screen.findByText(/^Last exported 30 Nov$/)).toBeInTheDocument();
    expect(localStorage.getItem(LAST_EXPORT_KEY)).toBe('2026-11-30T09:00:00.000Z');
    vi.unstubAllGlobals();
  });
});
