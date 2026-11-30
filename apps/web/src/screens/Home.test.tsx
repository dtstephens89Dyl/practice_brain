import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Home } from './Home';

describe('Home', () => {
  it('Home renders the app title', () => {
    render(<Home />);
    expect(screen.getByRole('heading', { level: 1, name: 'Practice Brain' })).toBeInTheDocument();
  });
});
