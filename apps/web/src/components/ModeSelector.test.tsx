import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModeSelector } from './ModeSelector';

describe('Mode selector: Mix (GEN-9)', () => {
  it('mix shows a single any bar', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<ModeSelector value="practice" onChange={onChange} />);
    const keys = screen.getAllByRole('button');
    expect(keys.map((k) => k.querySelector('.mode__name')?.textContent)).toEqual([
      'Just Play',
      'Practice',
      'Challenge',
      'Mix',
    ]);
    const mix = screen.getByRole('button', { name: /Mix/ });
    expect(mix).toHaveTextContent('Any');
    expect(mix.querySelectorAll('.split > span')).toHaveLength(1);
    expect(mix.querySelector('.split__any')).not.toBeNull();
    await user.click(mix);
    expect(onChange).toHaveBeenCalledWith('mix');
  });
});
