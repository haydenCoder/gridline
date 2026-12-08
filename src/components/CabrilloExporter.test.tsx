import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { QsoRecord } from '../domain/qso';
import CabrilloExporter from './CabrilloExporter';

beforeEach(() => localStorage.clear());
const contact: QsoRecord = {
  id: 'qso-1', callsign: 'K1ABC', timestamp: '2026-12-08T14:30:59.999Z',
  frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62', rstSent: '-07', rstReceived: '-10',
};

function setup() {
  render(<CabrilloExporter contacts={[contact]} />);
  fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'vr2xlm' } });
  fireEvent.change(screen.getByLabelText(/station grid/i), { target: { value: 'ol72' } });
}

describe('Cabrillo export workflow', () => {
  it('previews a normalized station profile and names the downloaded file', () => {
    setup();
    expect(screen.getByText('1 QSO')).toBeInTheDocument();
    const preview = screen.getByLabelText<HTMLTextAreaElement>('Cabrillo export preview');
    expect(preview.value).toContain('CALLSIGN: VR2XLM');
    expect(preview.value).toContain('GRID-LOCATOR: OL72');
    expect(preview.value).toContain('QSO: 14074 DG 2026-12-08 1430 VR2XLM');
    expect(screen.getByRole('link', { name: 'Download .cbr' })).toHaveAttribute('download', 'gridline-vr2xlm.cbr');
  });

  it('persists the station profile and selects a checklog without scoring claims', () => {
    const { unmount } = render(<CabrilloExporter contacts={[]} />);
    fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'K1ABC' } });
    fireEvent.change(screen.getByLabelText(/station grid/i), { target: { value: 'FN31' } });
    fireEvent.click(screen.getByLabelText('Checklog profile'));
    const preview = screen.getByLabelText<HTMLTextAreaElement>('Cabrillo export preview');
    expect(preview.value).toContain('CATEGORY-OPERATOR: CHECKLOG');
    expect(preview.value).not.toContain('CLAIMED-SCORE:');
    unmount();
    render(<CabrilloExporter contacts={[]} />);
    expect(screen.getByLabelText(/station callsign/i)).toHaveValue('K1ABC');
    expect(screen.getByLabelText('Checklog profile')).toBeChecked();
  });

  it('requires station identity and a valid grid before allowing a download', () => {
    render(<CabrilloExporter contacts={[contact]} />);
    expect(screen.getByRole('link', { name: 'Download .cbr' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.change(screen.getByLabelText(/station grid/i), { target: { value: 'not-a-grid' } });
    expect(screen.getByRole('link', { name: 'Download .cbr' })).toHaveAttribute('aria-disabled', 'true');
  });
});
