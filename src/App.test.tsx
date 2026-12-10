import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockAudioContext } from './test/audioContextMock';
import App from './App';

describe('Gridline logbook', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('logs an operator-entered QSO into the contact table', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'vr2 xlm' } });
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'jo62' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));

    const row = screen.getByRole('row', { name: /VR2XLM.*FT8.*JO62/i });
    expect(row).toBeInTheDocument();
    expect(screen.getByText('1 contact', { exact: false })).toBeInTheDocument();
  });

  it('filters the visible contact table by callsign', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.change(screen.getByLabelText(/search contacts/i), { target: { value: 'W1AW' } });

    expect(screen.queryByRole('row', { name: /VR2XLM/i })).not.toBeInTheDocument();
    expect(screen.getByText(/no contacts match/i)).toBeInTheDocument();
  });

  it('shows a standards-based ADIF preview for the current contacts', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'vr2xlm' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));

    const preview = screen.getByLabelText(/ADIF export preview/i) as HTMLTextAreaElement;
    expect(preview.value).toContain('<ADIF_VER:5:S>3.1.8');
    expect(preview.value).toContain('<CALL:6:S>VR2XLM');
  });

  it('plots a logged QSO on the offline grid map', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'JO62' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.click(screen.getByRole('button', { name: /grid map/i }));

    expect(screen.getByRole('img', { name: /schematic equirectangular contacts map/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'VR2XLM, grid JO62' })).toBeInTheDocument();
  });

  it('previews a new ADIF record before importing it into the logbook', () => {
    const adif = '<CALL:5:S>K1ABC\n<QSO_DATE:8:D>20261208\n<TIME_ON:6:T>143000\n<FREQ:6:N>14.074\n<MODE:3:E>FT8\n<GRIDSQUARE:4>FN31\n<RST_SENT:3:S>-05\n<RST_RCVD:3:S>-10\n<EOR>';
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    fireEvent.click(screen.getByRole('button', { name: /import adif/i }));
    fireEvent.change(screen.getByLabelText(/ADIF import input/i), { target: { value: adif } });
    fireEvent.click(screen.getByRole('button', { name: /preview import/i }));

    expect(screen.getByText('1 new contact', { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /K1ABC/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^import 1 contact$/i }));
    expect(screen.getByText(/imported 1 contact/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /logbook/i }));
    expect(screen.getByRole('row', { name: /K1ABC.*FN31/i })).toBeInTheDocument();
  });

  it('lets the operator set a home grid for great-circle route summaries', () => {
    const { container } = render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'JO62' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.click(screen.getByRole('button', { name: /grid map/i }));
    fireEvent.change(screen.getByLabelText(/home grid/i), { target: { value: 'FN31' } });

    expect(container.querySelector('path[data-contact-id]')).not.toBeNull();
    expect(screen.getAllByText(/initial bearing/i)).not.toHaveLength(0);
  });

  it('edits an existing contact without creating a duplicate', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit VR2XLM' }));
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'K1ABC' } });
    fireEvent.click(screen.getByRole('button', { name: /save contact/i }));

    expect(screen.getByRole('row', { name: /K1ABC/i })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /VR2XLM/i })).not.toBeInTheDocument();
    expect(screen.getByText('1 contact', { exact: false })).toBeInTheDocument();
  });

  it('rejects an invalid grid without creating a contact and allows correction', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'NOT_A_GRID' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    expect(screen.getByText(/Maidenhead locator/i)).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /VR2XLM/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: 'JO62AA' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    expect(screen.getByRole('row', { name: /VR2XLM/i })).toBeInTheDocument();
  });

  it('surfaces timestamp and frequency errors without crashing the form', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.change(screen.getByLabelText(/utc timestamp/i), { target: { value: 'not-a-time' } });
    fireEvent.change(screen.getByLabelText(/frequency/i), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    expect(screen.getByText(/valid timestamp/i)).toBeInTheDocument();
    expect(screen.getByText(/frequency must be a positive number/i)).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /VR2XLM/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Log a contact' })).toBeInTheDocument();
  });

  it('keeps a possible duplicate out until the operator explicitly confirms it', () => {
    render(<App />);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'K1ABC' } });
      fireEvent.change(screen.getByLabelText(/utc timestamp/i), { target: { value: '2026-12-08T14:30:12.000Z' } });
      fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    }
    expect(screen.getByText('Possible duplicate contact')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Log duplicate' }));
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('focuses QSO entry with the Q shortcut from another view', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /statistics/i }));
    fireEvent.keyDown(document, { key: 'q' });
    expect(screen.getByRole('heading', { name: 'Log a contact' })).toBeInTheDocument();
    expect(screen.getByLabelText('Callsign')).toHaveFocus();
  });

  it('clears an old log filter when Q enters from another workspace', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Search contacts'), { target: { value: 'NOT-A-STATION' } });
    fireEvent.click(screen.getByRole('button', { name: /statistics/i }));
    fireEvent.keyDown(document, { key: 'q' });
    expect(screen.getByLabelText('Search contacts')).toHaveValue('');
    expect(screen.getByLabelText('Callsign')).toHaveFocus();
  });

  it('does not steal keyboard shortcuts from text entry', () => {
    render(<App />);
    const search = screen.getByLabelText('Search contacts');
    search.focus();
    fireEvent.keyDown(search, { key: 'q', target: { value: 'search q' } });
    expect(search).toHaveFocus();
  });

  it('submits a valid contact with Ctrl+Enter from its frequency field', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.keyDown(screen.getByLabelText(/frequency/i), { key: 'Enter', ctrlKey: true });
    expect(screen.getByRole('row', { name: /VR2XLM/i })).toBeInTheDocument();
    expect(screen.getByText('1 contact', { exact: false })).toBeInTheDocument();
  });

  it('dismisses duplicate confirmation or editing with Escape without altering a stored QSO', () => {
    render(<App />);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
      fireEvent.change(screen.getByLabelText(/utc timestamp/i), { target: { value: '2026-12-08T14:30:12.000Z' } });
      fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    }
    expect(screen.getByText('Possible duplicate contact')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('Possible duplicate contact')).not.toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Edit VR2XLM' }));
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'UNSAVED1' } });
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('row', { name: /UNSAVED1/i })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /VR2XLM/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('shows the available QSO keyboard shortcuts next to the form', () => {
    render(<App />);
    expect(screen.getByText('Ctrl/⌘ Enter')).toBeInTheDocument();
    expect(screen.getByText('Esc')).toBeInTheDocument();
  });

  it('shows accurate statistics and narrows the log to a selected grid field', () => {
    render(<App />);
    for (const [callsign, grid] of [['K1ABC', 'JO62AA'], ['K2DEF', 'JO62BO']]) {
      fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: callsign } });
      fireEvent.change(screen.getByLabelText(/grid square/i), { target: { value: grid } });
      fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    }
    fireEvent.click(screen.getByRole('button', { name: /statistics/i }));
    expect(screen.getByRole('heading', { name: 'Band activity' })).toBeInTheDocument();
    expect(screen.getByText('20m')).toBeInTheDocument();
    expect(screen.getByText('1 grid', { exact: false })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Inspect JO62' }));
    expect(screen.getByLabelText('Search contacts')).toHaveValue('JO62');
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('reaches statistics through the compact mobile navigation', () => {
    render(<App />);
    const navigation = document.querySelector<HTMLElement>('.mobile-workspace')!;
    navigation.style.display = 'flex';
    fireEvent.click(within(navigation).getByRole('button', { name: 'Stats' }));
    expect(screen.getByRole('heading', { name: 'Band activity' })).toBeInTheDocument();
  });

  it('switches file format metadata when selecting Cabrillo', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    expect(screen.getByText('ADI / UTF-8')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cabrillo' }));
    expect(screen.getByText('CBR / UTF-8')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cabrillo v3 export' })).toBeInTheDocument();
  });

  it('merges a backup through the application without replacing the stored ID', async () => {
    const json = JSON.stringify({
      kind: 'gridline-backup', version: 1, exportedAt: '2026-12-10T12:00:00.000Z',
      qsos: [{ id: 'preserved-internal-id', callsign: 'K2RESTORE', timestamp: '2026-12-08T14:30:00.123Z',
        frequencyMHz: 14.074, mode: 'FT8', grid: 'io83', rstSent: '-05', rstReceived: '-10',
        extraFields: [{ name: 'X_NOTE', value: 'Test fixture', type: 'S' }] }],
    });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /import \/ export/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Backup / Restore' }));
    fireEvent.change(screen.getByLabelText('Backup file input'), { target: { files: [new File([json], 'preserve-id.json')] } });
    await screen.findByText('preserve-id.json');
    fireEvent.click(screen.getByRole('button', { name: 'Preview restore' }));
    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Restore 1 contact' }));
    fireEvent.click(screen.getByRole('button', { name: /logbook/i }));
    expect(screen.getByRole('row', { name: /K2RESTORE/i })).toBeInTheDocument();
    const stored = JSON.parse(localStorage.getItem('gridline.qsos.v1') ?? '[]') as { id: string; timestamp: string }[];
    expect(stored).toHaveLength(1);
    expect(stored[0].id).toBe('preserved-internal-id');
    expect(stored[0].timestamp).toBe('2026-12-08T14:30:00.123Z');
  });

  it('opens CW practice and stops its audio when changing workspace', async () => {
    const audio = mockAudioContext();
    const AudioConstructor = vi.fn(function () { return audio.context; });
    vi.stubGlobal('AudioContext', AudioConstructor);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'CW practice' }));
    expect(screen.getByRole('heading', { name: 'CW practice' })).toBeInTheDocument();
    expect(screen.getByLabelText('CW text')).toHaveValue('CQ CQ');
    expect(AudioConstructor).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Play CW' }));
    expect(await screen.findByText('Playing locally')).toBeInTheDocument();
    fireEvent.click(document.querySelector('button[data-view="statistics"]')!);
    expect(audio.context.close).toHaveBeenCalled();
    expect(screen.queryByLabelText('CW text')).not.toBeInTheDocument();
  });

  it('requires confirmation before deleting a contact', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/callsign/i), { target: { value: 'VR2XLM' } });
    fireEvent.click(screen.getByRole('button', { name: /log contact/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete VR2XLM' }));
    expect(screen.getByRole('row', { name: /VR2XLM/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete VR2XLM' }));
    expect(screen.queryByRole('row', { name: /VR2XLM/i })).not.toBeInTheDocument();
    expect(screen.getByText(/your frequency is clear/i)).toBeInTheDocument();
  });
});


