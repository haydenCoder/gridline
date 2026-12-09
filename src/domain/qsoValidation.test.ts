import { describe, expect, it } from 'vitest';
import type { QsoRecord } from './qso';
import { findDuplicateContact, qsoIdentity, validateQsoInput } from './qsoValidation';

const source: QsoRecord = {
  id: 'first', callsign: 'VR2XLM', timestamp: '2026-12-08T14:30:00.999Z',
  frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62AA', rstSent: '-05', rstReceived: '-05',
};

describe('QSO validation and identity', () => {
  it('accepts normalized callsigns, valid timestamps and optional valid grids', () => {
    expect(validateQsoInput({ ...source, callsign: 'g/lz1abc/p' })).toEqual({});
    expect(validateQsoInput({ ...source, grid: '' })).toEqual({});
    expect(validateQsoInput({ ...source, timestamp: '2026-12-08T14:30:00+00:00' })).toEqual({});
  });

  it('reports callsign, timestamp, frequency and grid errors separately', () => {
    const issues = validateQsoInput({ ...source, callsign: 'NODIGIT', timestamp: 'not-a-time', frequencyMHz: NaN, grid: 'NOT_A_GRID' });
    expect(issues.callsign).toContain('letters and digits');
    expect(issues.timestamp).toContain('valid timestamp');
    expect(issues.frequencyMHz).toContain('positive');
    expect(issues.grid).toContain('Maidenhead');
  });

  it('uses ADIF-second precision when recognizing duplicate contacts', () => {
    expect(qsoIdentity(source)).toBe(qsoIdentity({ ...source, timestamp: '2026-12-08T14:30:00.000Z' }));
  });

  it('ignores the record being edited when finding a duplicate', () => {
    expect(findDuplicateContact([source], source, source.id)).toBeNull();
    expect(findDuplicateContact([source], { ...source, id: 'other' } as QsoRecord)?.id).toBe('first');
  });
});
