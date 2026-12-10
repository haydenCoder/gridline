import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import WorkspaceNavigation from './WorkspaceNavigation';

describe('responsive workspace navigation', () => {
  it('offers all five views in a compact mobile navigation bar', () => {
    const select = vi.fn();
    render(<WorkspaceNavigation variant="mobile" contactCount={5} activeView="logbook" onSelect={select} />);
    const navigation = screen.getByRole('navigation', { name: 'Mobile workspace' });
    expect(within(navigation).getByRole('button', { name: 'Logbook' })).toHaveAttribute('aria-current', 'page');
    for (const label of ['Stats', 'Files', 'Map', 'CW']) expect(within(navigation).getByRole('button', { name: label })).toBeInTheDocument();
    fireEvent.click(within(navigation).getByRole('button', { name: 'Stats' }));
    expect(select).toHaveBeenCalledWith('statistics');
    fireEvent.click(within(navigation).getByRole('button', { name: 'CW' }));
    expect(select).toHaveBeenLastCalledWith('cw');
  });

  it('preserves the desktop log count and view labels', () => {
    render(<WorkspaceNavigation variant="sidebar" contactCount={5} activeView="logbook" onSelect={() => {}} />);
    const navigation = screen.getByRole('navigation', { name: 'Workspace' });
    expect(within(navigation).getByText('5')).toBeInTheDocument();
    expect(within(navigation).getByRole('button', { name: /statistics/i })).toBeInTheDocument();
  });
});
