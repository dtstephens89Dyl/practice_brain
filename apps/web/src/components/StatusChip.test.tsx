import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusChip } from './StatusChip';

describe('StatusChip', () => {
  it('status chip always shows a word and an icon', () => {
    const { rerender, container } = render(<StatusChip status="known" />);
    expect(container).toHaveTextContent('● Known');
    expect(screen.getByText('Known')).toBeInTheDocument();

    rerender(<StatusChip status="learning" onToggle={() => {}} />);
    expect(container).toHaveTextContent('◐ Learning');
    expect(screen.getByRole('button', { name: 'Learning' })).toHaveClass('chip--learning');
  });
});
