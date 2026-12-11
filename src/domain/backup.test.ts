import { describe, expect, it } from 'vitest';
import type { QsoRecord } from './qso';
import { createBackupDocument, parseBackupDocument, planBackupRestore } from './backup';

const older: QsoRecord = {
  id: 'historic-qso-id', callsign: 'k1abc', timestamp: '2026-12-10T10:30:45.789Z',
  frequencyMHz: 14.074, mode: 'ft8', grid: 'jo62aa', rstSent: '-05', rstReceived: '-09',
  extraFields: [{ name: 'X_OPERATOR_NOTE', value: 'Test fixture, not an on-air QSO', type: 'S' }],
};
const newer: QsoRecord = { ...older, id: 'newer-qso', timestamp: '2026-12-10T10:35:45.123Z', extraFields: undefined };

describe('Gridline backup document', () => {
  it('keeps stable IDs, millisecond timestamps and extra ADIF fields with deterministic order', () => {
    const document = createBackupDocument([newer, older], '2026-12-10T11:00:00.000Z');
    expect(document).toMatchObject({
      kind: 'gridline-backup', version: 1, exportedAt: '2026-12-10T11:00:00.000Z',
      qsos: [{ id: 'historic-qso-id' }, { id: 'newer-qso' }],
    });
    expect(parseBackupDocument(JSON.stringify(document))).toEqual({
      ...document,
      qsos: [
        { ...older, callsign: 'K1ABC', mode: 'FT8', grid: 'JO62AA' },
        { ...newer, callsign: 'K1ABC', mode: 'FT8', grid: 'JO62AA' },
      ],
    });
  });

  it.each([
    { label: 'malformed JSON text', value: '{"not-json":', message: /valid JSON/ },
    { label: 'an unsupported version', value: JSON.stringify({ kind: 'gridline-backup', version: 2, exportedAt: '2026-12-10T11:00:00.000Z', qsos: [] }), message: /supported version/ },
    { label: 'a missing record ID', value: JSON.stringify({ kind: 'gridline-backup', version: 1, exportedAt: '2026-12-10T11:00:00.000Z', qsos: [{ ...older, id: '' }] }), message: /record ID/ },
    { label: 'ambiguous timestamp timezone', value: JSON.stringify({ kind: 'gridline-backup', version: 1, exportedAt: '2026-12-10T11:00:00.000Z', qsos: [{ ...older, timestamp: '2026-12-10T10:30:45+00:00' }] }), message: /UTC timestamp/ },
    { label: 'malformed extension fields', value: JSON.stringify({ kind: 'gridline-backup', version: 1, exportedAt: '2026-12-10T11:00:00.000Z', qsos: [{ ...older, extraFields: [{ name: '', value: 'Invalid name' }] }] }), message: /extension field/ },
  ])('rejects $label without producing records', ({ value, message }) => {
    expect(() => parseBackupDocument(value)).toThrow(message);
  });

  it('rejects an impossible calendar date without shifting the contact into March', () => {
    const malformed = { ...createBackupDocument([older], '2026-12-10T11:00:00.000Z'), qsos: [{ ...older, timestamp: '2026-02-30T10:30:45.789Z' }] };
    expect(() => parseBackupDocument(JSON.stringify(malformed))).toThrow(/UTC timestamp|date/i);
  });

  it('accepts a real leap day without altering the preserved UTC milliseconds', () => {
    const leapDay = { ...older, timestamp: '2024-02-29T23:59:58.789Z' };
    const document = createBackupDocument([leapDay], '2024-03-01T00:00:00.000Z');
    const restored = parseBackupDocument(JSON.stringify(document));
    expect(restored.qsos[0].timestamp).toBe(leapDay.timestamp);
  });

  it('merges only unseen records and does not overwrite existing IDs or matching QSOs', () => {
    const current = { ...older, id: 'existing-id', callsign: 'K1ABC' };
    const other = { ...older, id: 'other-station-id', callsign: 'K2RESTORED' };
    const plan = planBackupRestore([
      { ...current, callsign: 'CHANGED-ON-RESTORE' },
      { ...older, id: 'new-id-matching-existing' },
      other,
      other,
    ], [current]);
    expect(plan.newRecords).toEqual([other]);
    expect(plan.total).toBe(4);
    expect(plan.skippedExisting).toBe(3);
    expect(plan.matchingIds).toBe(2);
    expect(plan.matchingContacts).toBe(1);
    expect(current.callsign).toBe('K1ABC');
  });
});
