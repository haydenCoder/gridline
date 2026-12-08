import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { QsoRecord } from '../domain/qso';
import { summarizeQsos } from '../domain/stats';
import StatsPanel from './StatsPanel';

const contact: QsoRecord = {
  id: '1', callsign: 'VR2XLM', timestamp: '2026-12-08T14:00:00.000Z',
  frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62AA', rstSent: '-07', rstReceived: '-10',
};

describe('statistics panel', () => {
  it('renders band counts, mode counts and worked-grid inspection controls', () => {
    const inspect = vi.fn();
    render(<StatsPanel stats={summarizeQsos([contact])} onInspectGrid={inspect} onStartLogging={() => {}} />);
    expect(screen.getAllByText('1 QSO')).not.toHaveLength(0);
    expect(screen.getByText('20m')).toBeInTheDocument();
    expect(screen.getByText('FT8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Inspect JO62' }));
    expect(inspect).toHaveBeenCalledWith('JO62');
  });

  it('shows an actionable empty state rather than a misleading empty chart', () => {
    const start = vi.fn();
    render(<StatsPanel stats={summarizeQsos([])} onInspectGrid={() => {}} onStartLogging={start} />);
    expect(screen.getByText('0 unmapped frequencies')).toBeInTheDocument();
    expect(screen.getByText(/no band activity yet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Log a contact' }));
    expect(start).toHaveBeenCalledOnce();
  });
});
