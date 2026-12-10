import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import BackupWorkbench from './BackupWorkbench';
import type { QsoRecord } from '../domain/qso';
import { createBackupDocument } from '../domain/backup';

const contact: QsoRecord = {
  id: 'internal-stable-qso-id', callsign: 'K1ABC', timestamp: '2026-12-10T10:30:45.789Z',
  frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62AA', rstSent: '-05', rstReceived: '-09',
  extraFields: [{ name: 'X_OPERATOR_NOTE', value: 'Testing only', type: 'S' }],
};

describe('Logbook backup workbench', () => {
  it('exports a versioned JSON document with internal IDs and extra fields', () => {
    render(<BackupWorkbench contacts={[contact]} onRestore={vi.fn()} />);
    const preview = screen.getByLabelText<HTMLTextAreaElement>('Backup JSON preview');
    const document = JSON.parse(preview.value);
    expect(document.kind).toBe('gridline-backup');
    expect(document.version).toBe(1);
    expect(document.qsos[0].id).toBe('internal-stable-qso-id');
    expect(document.qsos[0].timestamp).toBe('2026-12-10T10:30:45.789Z');
    expect(document.qsos[0].extraFields[0]).toEqual({ name: 'X_OPERATOR_NOTE', value: 'Testing only', type: 'S' });
    expect(screen.getByRole('link', { name: 'Download backup' })).toHaveAttribute('download', expect.stringMatching(/^gridline-backup-\d{4}-\d{2}-\d{2}\.json$/));
  });

  it('previews a file merge and restores new records with their original IDs', async () => {
    const onRestore = vi.fn();
    render(<BackupWorkbench contacts={[contact]} onRestore={onRestore} />);
    const restored: QsoRecord = { ...contact, id: 'new-internal-record', timestamp: '2026-12-10T11:30:45.789Z', callsign: 'K2RESTORED', grid: 'IO83' };
    const json = JSON.stringify(createBackupDocument([contact, restored], '2026-12-10T12:00:00.000Z'));
    fireEvent.change(screen.getByLabelText('Backup file input'), { target: { files: [new File([json], 'gridline-backup.json')] } });
    await screen.findByText('gridline-backup.json');
    fireEvent.click(screen.getByRole('button', { name: 'Preview restore' }));

    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    expect(screen.getByText('1 existing record kept')).toBeInTheDocument();
    expect(onRestore).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Restore 1 contact' }));
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onRestore.mock.calls[0][0][0]).toMatchObject({ id: 'new-internal-record', timestamp: '2026-12-10T11:30:45.789Z' });
  });

  it('rejects an unsupported backup version without importing any records', async () => {
    const onRestore = vi.fn();
    render(<BackupWorkbench contacts={[]} onRestore={onRestore} />);
    const file = new File([JSON.stringify({ kind: 'gridline-backup', version: 2, exportedAt: '2026-12-10T12:00:00.000Z', qsos: [] })], 'future-backup.json');
    fireEvent.change(screen.getByLabelText('Backup file input'), { target: { files: [file] } });
    await screen.findByText('future-backup.json');
    fireEvent.click(screen.getByRole('button', { name: 'Preview restore' }));
    expect(await screen.findByText(/supported version/i)).toBeInTheDocument();
    expect(onRestore).not.toHaveBeenCalled();
  });

  it('clears a staged restore without changing the logbook', async () => {
    const onRestore = vi.fn();
    render(<BackupWorkbench contacts={[]} onRestore={onRestore} />);
    const json = JSON.stringify(createBackupDocument([contact], '2026-12-10T12:00:00.000Z'));
    fireEvent.change(screen.getByLabelText('Backup file input'), { target: { files: [new File([json], 'restore.json')] } });
    await screen.findByText('restore.json');
    fireEvent.click(screen.getByRole('button', { name: 'Preview restore' }));
    expect(screen.getByText('1 new contact')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear restore' }));
    expect(screen.queryByText('1 new contact')).not.toBeInTheDocument();
    expect(onRestore).not.toHaveBeenCalled();
  });
});
