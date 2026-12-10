import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
    render(<InterchangeWorkbench contacts={[]} onImport={onImport} onBackupRestore={vi.fn()} />);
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

describe('Local ADIF file selection', () => {
  beforeEach(() => { localStorage.clear(); });

  it('rejects an unsupported extension before previewing its contents', async () => {
    render(<InterchangeWorkbench contacts={[]} onImport={vi.fn()} onBackupRestore={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import ADIF' }));
    const file = new File(['not ADIF data'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('ADIF file input'), { target: { files: [file] } });
    expect(await screen.findByText('Choose an .adi or .adif file.')).toBeInTheDocument();
    expect(screen.getByLabelText('ADIF import input')).toHaveValue('');
  });

  it('rejects files larger than 2 MiB before reading them into the page', async () => {
    render(<InterchangeWorkbench contacts={[]} onImport={vi.fn()} onBackupRestore={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import ADIF' }));
    const file = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'oversized.adi');
    expect(file.size).toBeGreaterThan(2 * 1024 * 1024);
    fireEvent.change(screen.getByLabelText('ADIF file input'), { target: { files: [file] } });
    expect(await screen.findByText('Choose an ADIF file up to 2 MiB.')).toBeInTheDocument();
    expect(screen.getByLabelText('ADIF import input')).toHaveValue('');
  });

  it('clears an unsubmitted file payload without changing the contact log', async () => {
    const onImport = vi.fn();
    render(<InterchangeWorkbench contacts={[]} onImport={onImport} onBackupRestore={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import ADIF' }));
    fireEvent.change(screen.getByLabelText('ADIF file input'), { target: { files: [new File([serializeAdif([contact])], 'portable.ADIF')] } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Preview import' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear payload' }));
    expect(screen.getByLabelText('ADIF import input')).toHaveValue('');
    expect(screen.queryByText('1 new contact')).not.toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
  });

  it('reads a real file into preview without importing it until explicitly requested', async () => {
    const onImport = vi.fn();
    const payload = serializeAdif([contact]);
    const file = new File([payload], 'portable.ADIF', { type: 'text/plain' });
    render(<InterchangeWorkbench contacts={[]} onImport={onImport} onBackupRestore={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Import ADIF' }));
    fireEvent.change(screen.getByLabelText('ADIF file input'), { target: { files: [file] } });

    await waitFor(() => expect(screen.getByLabelText('ADIF import input')).toHaveValue(payload));
    expect(screen.getByText('portable.ADIF')).toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLInputElement>('ADIF file input').files?.[0]?.name).toBe('portable.ADIF');
    fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    expect(onImport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Import 1 contact' }));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('portable.ADIF')).not.toBeInTheDocument();
  });
});
