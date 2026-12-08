import { describe, expect, it } from 'vitest';
import type { QsoRecord } from './qso';
import { bandForFrequencyMHz, summarizeQsos } from './stats';

const records: QsoRecord[] = [
  { id: '1', callsign: 'K1ABC', timestamp: '2026-12-08T13:00:00.000Z', frequencyMHz: 14.074, mode: 'FT8', grid: 'JO62AA', rstSent: '-5', rstReceived: '-5' },
  { id: '2', callsign: 'k1abc', timestamp: '2026-12-08T14:00:00.000Z', frequencyMHz: 14.1, mode: 'ssb', grid: 'jo62bo', rstSent: '59', rstReceived: '59' },
  { id: '3', callsign: 'K2DEF', timestamp: '2026-12-08T15:00:00.000Z', frequencyMHz: 7.03, mode: 'CW', grid: 'FN31', rstSent: '599', rstReceived: '599' },
  { id: '4', callsign: 'K2DEF', timestamp: '2026-12-08T16:00:00.000Z', frequencyMHz: 50.313, mode: 'FT8', grid: '', rstSent: '-8', rstReceived: '-8' },
  { id: '5', callsign: 'OTHER', timestamp: '2026-12-08T17:00:00.000Z', frequencyMHz: 433.5, mode: 'FM', grid: 'INVALID', rstSent: '59', rstReceived: '59' },
  { id: '6', callsign: 'BAD', timestamp: '2026-12-08T18:00:00.000Z', frequencyMHz: NaN, mode: 'CW', grid: 'JO62', rstSent: '599', rstReceived: '599' },
];

describe('logbook summary', () => {
  it('maps inclusive conventional frequency ranges and leaves unknowns unmapped', () => {
    expect(bandForFrequencyMHz(1.8)?.band).toBe('160m');
    expect(bandForFrequencyMHz(14.074)?.band).toBe('20m');
    expect(bandForFrequencyMHz(14.35)?.band).toBe('20m');
    expect(bandForFrequencyMHz(14.36)).toBeNull();
    expect(bandForFrequencyMHz(433.5)?.band).toBe('70cm');
    expect(bandForFrequencyMHz(0)).toBeNull();
  });

  it('counts unique calls/modes/bands and totals unknown frequencies', () => {
    const result = summarizeQsos(records);
    expect(result.totals).toEqual({ qsos: 6, callsigns: 4, grids: 2, bands: 4 });
    expect(result.bands.map(({ band, count }) => [band, count])).toEqual([
      ['20m', 2], ['40m', 1], ['6m', 1], ['70cm', 1],
    ]);
    expect(result.modes).toEqual([
      { mode: 'CW', count: 2 }, { mode: 'FT8', count: 2 }, { mode: 'FM', count: 1 }, { mode: 'SSB', count: 1 },
    ]);
    expect(result.unmappedCount).toBe(1);
  });

  it('coalesces four/six-character locators to fields and tracks the latest contact', () => {
    const result = summarizeQsos(records);
    expect(result.workedGrids.map(grid => [grid.grid, grid.count])).toEqual([['JO62', 3], ['FN31', 1]]);
    expect(result.workedGrids[0].lastTimestamp).toBe('2026-12-08T18:00:00.000Z');
    expect(result.workedGrids[0].lastStation).toBe('BAD');
  });

  it('handles an empty log without producing a division-by-zero activity chart', () => {
    expect(summarizeQsos([])).toEqual({ totals: { qsos: 0, callsigns: 0, grids: 0, bands: 0 }, bands: [], modes: [], workedGrids: [], unmappedCount: 0 });
  });
});
