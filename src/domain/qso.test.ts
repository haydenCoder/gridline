import { describe, expect, it } from 'vitest';
import { normalizeQsoInput } from './qso';

describe('QSO input', () => {
  it('normalizes operator-entered radio fields for storage', () => {
    const qso = normalizeQsoInput({
      callsign: 'vr2 xlm',
      timestamp: '2026-12-08T14:30:00.000Z',
      frequencyMHz: 14.074,
      mode: 'ft8',
      grid: 'jo62',
      rstSent: '-07',
      rstReceived: '-10',
    });

    expect(qso.callsign).toBe('VR2XLM');
    expect(qso.mode).toBe('FT8');
    expect(qso.grid).toBe('JO62');
  });

  it('rejects frequencies outside the positive physical range', () => {
    expect(() => normalizeQsoInput({
      callsign: 'VR2XLM',
      timestamp: '2026-12-08T14:30:00.000Z',
      frequencyMHz: 0,
      mode: 'FT8',
      grid: 'JO62',
      rstSent: '-07',
      rstReceived: '-10',
    })).toThrow(/frequency/i);
  });
});
