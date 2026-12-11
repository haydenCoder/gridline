import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { QsoRecord } from '../domain/qso';
import { serializeCabrillo } from '../domain/cabrillo';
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

  it('does not export a station callsign with ambiguous whitespace', () => {
    render(<CabrilloExporter contacts={[contact]} />);
    fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'VR2 XLM' } });
    fireEvent.change(screen.getByLabelText(/station grid/i), { target: { value: 'OL72' } });
    expect(screen.getByRole('link', { name: 'Download .cbr' })).toHaveAttribute('aria-disabled', 'true');
  });

  it.each([
    { label: 'an overlong NAME', field: /^name \(optional\)/i, value: 'N'.repeat(76), error: /NAME.*75/i },
    { label: 'an unsupported OPERATORS token', field: /operators \(optional\)/i, value: 'VR2XLM bad!token', error: /OPERATORS.*compact callsigns/i },
  ])('keeps the export UI rendered and disables download for $label', ({ field, value, error }) => {
    setup();
    fireEvent.change(screen.getByLabelText(field), { target: { value } });

    expect(screen.getByRole('heading', { name: 'Cabrillo v3 export' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(error);
    expect(screen.getByLabelText('Cabrillo export preview')).toHaveValue('');
    const download = screen.getByRole('link', { name: 'Download .cbr' });
    expect(download).toHaveAttribute('aria-disabled', 'true');
    expect(fireEvent.click(download)).toBe(false);
  });

  it('does not export records that would lose required exchange fields', () => {
    for (const candidate of [{ ...contact, grid: '' }, { ...contact, rstSent: '' }, { ...contact, rstReceived: '  ' }]) {
      const { unmount } = render(<CabrilloExporter contacts={[candidate]} />);
      fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'VR2XLM' } });
      fireEvent.change(screen.getByLabelText(/station grid/i), { target: { value: 'OL72' } });
      expect(screen.getByRole('link', { name: 'Download .cbr' })).toHaveAttribute('aria-disabled', 'true');
      unmount();
    }
  });
});

describe('Cabrillo file import', () => {
  it('switches between export and import without losing the station profile', () => {
    const onImport = vi.fn();
    render(<CabrilloExporter contacts={[contact]} onImport={onImport} />);
    fireEvent.change(screen.getByLabelText(/station callsign/i), { target: { value: 'QA1LOCAL' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cabrillo import' }));
    expect(screen.getByLabelText('Cabrillo import file')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cabrillo export' }));
    expect(screen.getByLabelText(/station callsign/i)).toHaveValue('QA1LOCAL');
    expect(onImport).not.toHaveBeenCalled();
  });

  it('previews duplicates before importing only the genuinely new QSO inputs', async () => {
    const onImport = vi.fn();
    const matching = { ...contact, mode: 'CW', timestamp: '2026-12-08T14:30:00.000Z' };
    const additional = { ...contact, callsign: 'K2NEW', mode: 'CW', grid: 'FN31', timestamp: '2026-12-08T14:31:59.500Z' };
    const source = serializeCabrillo([matching, additional], { station: { callsign: 'VR2XLM', grid: 'OL72' } });
    render(<CabrilloExporter contacts={[matching]} onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cabrillo import' }));
    const fileInput = screen.getByLabelText<HTMLInputElement>('Cabrillo import file');
    // fireEvent replaces JSDOM's file array; observe the actual native-clear API write instead.
    const resetValues: string[] = [];
    const valueProperty = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    expect(valueProperty?.get && valueProperty.set).toBeTruthy();
    Object.defineProperty(fileInput, 'value', {
      configurable: true,
      get: () => valueProperty!.get!.call(fileInput),
      set: (value: string) => {
        resetValues.push(value);
        valueProperty!.set!.call(fileInput, value);
      },
    });
    fireEvent.change(fileInput, { target: { files: [new File([source], 'qa.cbr', { type: 'text/plain' })] } });
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Cabrillo import text').value).toBe(source));
    expect(fileInput.files).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Preview Cabrillo import' }));
    expect(await screen.findByText(/1 duplicate row skipped/)).toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Discard preview' }));
    expect(fileInput.files).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Clear import' }));
    expect(fileInput.value).toBe('');
    expect(resetValues).toContain('');
    fireEvent.change(fileInput, { target: { files: [new File([source], 'qa.cbr', { type: 'text/plain' })] } });
    await waitFor(() => expect(screen.getByLabelText<HTMLTextAreaElement>('Cabrillo import text').value).toBe(source));
    fireEvent.click(screen.getByRole('button', { name: 'Preview Cabrillo import' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Import 1 new contact' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onImport).toHaveBeenCalledWith([expect.objectContaining({ callsign: 'K2NEW', timestamp: '2026-12-08T14:31:00.000Z', mode: 'CW', grid: 'FN31' })]);
    expect(onImport.mock.calls[0][0][0]).not.toHaveProperty('id');
  });

  it('surfaces an invalid calendar date without creating a contact', async () => {
    const onImport = vi.fn();
    const source = serializeCabrillo([{ ...contact, mode: 'CW' }], { station: { callsign: 'VR2XLM', grid: 'OL72' } }).replace('2026-12-08', '2026-02-30');
    render(<CabrilloExporter contacts={[]} onImport={onImport} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cabrillo import' }));
    fireEvent.change(screen.getByLabelText('Cabrillo import file'), { target: { files: [new File([source], 'bad-date.cbr')] } });
    await waitFor(() => expect(screen.getByLabelText('Cabrillo import text')).toHaveValue(source));
    fireEvent.click(screen.getByRole('button', { name: 'Preview Cabrillo import' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/calendar date/);
    expect(onImport).not.toHaveBeenCalled();
  });
});
