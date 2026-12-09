import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteQso, loadMigratedQsos, putQsos } from './qsoStore';
import type { QsoRecord } from '../domain/qso';

function record(overrides: Partial<QsoRecord> = {}): QsoRecord {
  return { id: 'qso-1', callsign: 'K1ABC', timestamp: '2026-12-08T14:30:00.000Z', frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62', rstSent: '-07', rstReceived: '-10', ...overrides };
}

beforeEach(() => { localStorage.clear(); });

describe('IndexedDB migration and persistence', () => {
  it('keeps the newer duplicate and migrates missing legacy records only once', async () => {
    await putQsos([record({ callsign: 'NEWER' })]);
    const legacy = record({ callsign: 'OLDER' });
    localStorage.setItem('gridline.qsos.v1', JSON.stringify([legacy, record({ id: 'qso-2', callsign: 'LEGACY2' })]));
    await loadMigratedQsos();

    expect((await loadMigratedQsos()).map(q => [q.id, q.callsign])).toEqual([['qso-1', 'NEWER'], ['qso-2', 'LEGACY2']]);
  });

  it('rejects migration when the completion callback cannot access localStorage', async () => {
    const denied = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new Error('Storage denied'); });
    try {
      await expect(loadMigratedQsos()).rejects.toThrow('Storage denied');
    } finally {
      denied.mockRestore();
    }
  });

  it('persists edits and deletions by record id', async () => {
    await putQsos([record()]);
    await putQsos([record({ callsign: 'EDITED' })]);
    expect((await loadMigratedQsos())[0].callsign).toBe('EDITED');
    await deleteQso('qso-1');
    await expect(loadMigratedQsos()).resolves.toEqual([]);
  });
});
