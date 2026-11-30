import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from '../theme/ThemeProvider';
import { Home } from './Home';

describe('Home', () => {
  it('Home renders the app title', () => {
    render(
      <ThemeProvider>
        <Home />
      </ThemeProvider>,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Practice Brain' })).toBeInTheDocument();
  });
});
