import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { QsoRecord } from '../domain/qso';
import { serializeAdif } from '../domain/adif';
import InterchangeWorkbench from './InterchangeWorkbench';

const contact: QsoRecord = {
  id: '1', callsign: 'K1ABC', timestamp: '2026-12-08T14:30:00.999Z',
  frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62', rstSent: '-07', rstReceived: '-10',
};

describe('ADIF import duplicate safety', () => {
  it('removes identical records inside one pasted batch before committing', () => {
    const onImport = vi.fn();
    render(<InterchangeWorkbench contacts={[]} onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import ADIF' }));
    fireEvent.change(screen.getByLabelText('ADIF import input'), { target: { value: serializeAdif([contact, contact]) } });
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    expect(screen.getByText('2 parsed · 1 duplicate skipped')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Import 1 contact' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport.mock.calls[0][0]).toHaveLength(1);
  });
});
