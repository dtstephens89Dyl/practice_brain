import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { testServices } from './test/services';

describe('App', () => {
  it('starting a session opens the session screen in the Ready state', async () => {
    const user = userEvent.setup();
    const services = testServices();
    await services.repositories.items.create({
      name: 'A Dorian', type: 'scale', status: 'known', keys: [], tags: [],
    });
    render(<App services={services} />);

    await user.click(screen.getByRole('button', { name: 'Practice' }));
    await user.click(await screen.findByRole('button', { name: 'Start session' }));

    expect(await screen.findByRole('heading', { name: 'A Dorian' })).toBeInTheDocument();
    expect(screen.getByText('Item 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start item' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });
});
