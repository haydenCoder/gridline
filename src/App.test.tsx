import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

describe('Gridline logbook', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('logs an operator-entered QSO into the contact table', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'vr2 xlm' } });
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'jo62' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));

    const row = screen.getByRole('row', { name: /VR2XLM.*FT8.*JO62/i });
    expect(row).toBeInTheDocument();
    expect(screen.getByText('1 contact', { exact: false })).toBeInTheDocument();
  });
});
