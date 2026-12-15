import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * NOT-12: how a sheet (score, PDF or chord chart) sits in Focus. While `on`,
 * the sheet zooms with Focus's own zoom and its controls row moves into the
 * Focus bar (`host`), so the sheet itself is never redrawn from scratch.
 */
export interface SheetFocus {
  on: boolean;
  host: HTMLElement | null;
}

/** A sheet's controls row: on the sheet, or in the Focus bar while Focus is open. */
export function SheetControls({ focus, children }: { focus?: SheetFocus; children: ReactNode }) {
  const row = <div className="score__controls">{children}</div>;
  if (focus?.on === true && focus.host !== null) return createPortal(row, focus.host);
  return row;
}
