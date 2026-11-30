import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { markUpdateReady, resetUpdates, setUpdater, useApplyUpdateWhen } from './updates';

function Probe({ safe }: { safe: boolean }) {
  useApplyUpdateWhen(safe);
  return null;
}

afterEach(resetUpdates);

describe('app updates', () => {
  it('waits for a safe moment before applying a new version', () => {
    const update = vi.fn(() => Promise.resolve());
    setUpdater(update);
    const { rerender } = render(<Probe safe={false} />);
    act(() => markUpdateReady());
    expect(update).not.toHaveBeenCalled(); // mid-session: no reload
    rerender(<Probe safe />);
    expect(update).toHaveBeenCalledWith(true);
  });

  it('does nothing when no update is waiting', () => {
    const update = vi.fn(() => Promise.resolve());
    setUpdater(update);
    render(<Probe safe />);
    expect(update).not.toHaveBeenCalled();
  });
});
