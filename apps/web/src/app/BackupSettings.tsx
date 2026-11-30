import {
  BACKUP_MESSAGES,
  backupFileName,
  backupSummary,
  parseBackup,
  toBackup,
  type BackupTables,
} from '@practice-brain/core';
import { useCallback, useState, type ChangeEvent } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useServices } from './AppContext';

export const LAST_EXPORT_KEY = 'practice-brain:last-export';

function readLastExport(): string | undefined {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeLastExport(iso: string): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, iso);
  } catch {
    // Storage blocked: the date shows for this visit only.
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "12 Nov", by the local date. */
function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ''}`;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

type Pending = { tables: BackupTables; summary: string };

/** Settings: save the whole library and history to a file, or restore one (FND-6). */
export function BackupSettings({ onRestored = () => window.location.reload() }: { onRestored?: () => void }) {
  const { repositories, now } = useServices();
  const [lastExport, setLastExport] = useState(readLastExport);
  const [pending, setPending] = useState<Pending>();
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string>();
  const cancel = useCallback(() => setConfirming(false), []);

  async function exportBackup() {
    const at = now();
    const backup = toBackup(await repositories.backup.exportAll(), at);
    download(backupFileName(at), JSON.stringify(backup));
    writeLastExport(at.toISOString());
    setLastExport(at.toISOString());
  }

  async function chooseFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPending(undefined);
    setMessage(undefined);
    if (file === undefined) return;
    let json: unknown;
    try {
      json = JSON.parse(await file.text());
    } catch {
      setMessage(BACKUP_MESSAGES.notBackup);
      return;
    }
    const parsed = parseBackup(json);
    if ('error' in parsed) setMessage(parsed.error);
    else setPending({ tables: parsed.tables, summary: backupSummary(parsed.tables) });
  }

  async function replace() {
    if (pending === undefined) return;
    await repositories.backup.replaceAll(pending.tables);
    setConfirming(false);
    setPending(undefined);
    setMessage('Backup restored.');
    onRestored();
  }

  return (
    <div className="backup">
      <h3 className="label">Backup</h3>
      <p className="muted">
        {lastExport === undefined ? 'Never exported' : `Last exported ${shortDate(lastExport)}`}
      </p>
      <div className="backup__actions">
        <button type="button" className="key" onClick={() => void exportBackup()}>
          Export backup
        </button>
        <label className="key backup__import">
          Import backup
          <input
            type="file"
            className="visually-hidden"
            accept=".json,application/json"
            onChange={(e) => void chooseFile(e)}
          />
        </label>
      </div>
      {pending !== undefined && (
        <div className="backup__pending">
          <p>This backup holds {pending.summary}.</p>
          <button type="button" className="key key--primary" onClick={() => setConfirming(true)}>
            Replace my data
          </button>
        </div>
      )}
      {message !== undefined && <p role="status">{message}</p>}
      {confirming && (
        <ConfirmDialog
          message="Replace everything on this device with the backup? Your current library and history will be gone."
          confirmLabel="Replace my data"
          onConfirm={() => void replace()}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
