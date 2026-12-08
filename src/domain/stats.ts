import type { QsoRecord } from './qso';
import { isValidMaidenheadLocator } from './grid';

export interface FrequencyBand { band: string; lowerMHz: number; upperMHz: number }
export interface CountByBand { band: string; count: number }
export interface CountByMode { mode: string; count: number }
export interface WorkedGrid {
  grid: string;
  count: number;
  lastStation: string;
  lastTimestamp: string;
}
export interface LogbookStats {
  totals: { qsos: number; callsigns: number; grids: number; bands: number };
  bands: CountByBand[];
  modes: CountByMode[];
  workedGrids: WorkedGrid[];
  unmappedCount: number;
}

/** Conventional band envelopes for log analysis, not regional transmitter authorisation. */
const BAND_RANGES: readonly FrequencyBand[] = [
  { band: '160m', lowerMHz: 1.8, upperMHz: 2 },
  { band: '80m', lowerMHz: 3.5, upperMHz: 4 },
  { band: '60m', lowerMHz: 5.3305, upperMHz: 5.406 },
  { band: '40m', lowerMHz: 7, upperMHz: 7.3 },
  { band: '30m', lowerMHz: 10.1, upperMHz: 10.15 },
  { band: '20m', lowerMHz: 14, upperMHz: 14.35 },
  { band: '17m', lowerMHz: 18.068, upperMHz: 18.168 },
  { band: '15m', lowerMHz: 21, upperMHz: 21.45 },
  { band: '12m', lowerMHz: 24.89, upperMHz: 24.99 },
  { band: '10m', lowerMHz: 28, upperMHz: 29.7 },
  { band: '6m', lowerMHz: 50, upperMHz: 54 },
  { band: '4m', lowerMHz: 70, upperMHz: 71 },
  { band: '2m', lowerMHz: 144, upperMHz: 148 },
  { band: '1.25m', lowerMHz: 222, upperMHz: 225 },
  { band: '70cm', lowerMHz: 420, upperMHz: 450 },
  { band: '23cm', lowerMHz: 1240, upperMHz: 1300 },
];

export function bandForFrequencyMHz(frequencyMHz: number): FrequencyBand | null {
  if (!Number.isFinite(frequencyMHz) || frequencyMHz <= 0) return null;
  return BAND_RANGES.find(({ lowerMHz, upperMHz }) =>
    frequencyMHz >= lowerMHz && frequencyMHz <= upperMHz
  ) ?? null;
}

export function summarizeQsos(contacts: readonly QsoRecord[]): LogbookStats {
  const calls = new Set<string>();
  const grids = new Map<string, WorkedGrid>();
  const bands = new Map<string, CountByBand>();
  const modes = new Map<string, CountByMode>();
  let unmappedCount = 0;
  for (const contact of contacts) {
    const callsign = contact.callsign.trim().toUpperCase();
    if (callsign) calls.add(callsign);
    const mode = contact.mode.trim().toUpperCase() || 'UNKNOWN';
    const modeCount = modes.get(mode);
    if (modeCount) modeCount.count += 1; else modes.set(mode, { mode, count: 1 });
    const band = bandForFrequencyMHz(contact.frequencyMHz);
    if (band) {
      const bandCount = bands.get(band.band);
      if (bandCount) bandCount.count += 1; else bands.set(band.band, { band: band.band, count: 1 });
    } else unmappedCount += 1;
    if (!isValidMaidenheadLocator(contact.grid)) continue;
    const field = contact.grid.slice(0, 4).toUpperCase();
    const latest = grids.get(field);
    if (!latest || contact.timestamp > latest.lastTimestamp) {
      grids.set(field, {
        grid: field,
        count: (latest?.count ?? 0) + 1,
        lastStation: contact.callsign,
        lastTimestamp: contact.timestamp,
      });
    } else latest.count += 1;
  }
  const bandOrder = (name: string) => BAND_RANGES.find(band => band.band === name)?.lowerMHz ?? Infinity;
  return {
    totals: { qsos: contacts.length, callsigns: calls.size, grids: grids.size, bands: bands.size },
    bands: [...bands.values()].sort((a, b) => b.count - a.count || bandOrder(a.band) - bandOrder(b.band)),
    modes: [...modes.values()].sort((a, b) => b.count - a.count || a.mode.localeCompare(b.mode)),
    workedGrids: [...grids.values()].sort((a, b) => b.count - a.count || b.lastTimestamp.localeCompare(a.lastTimestamp) || a.grid.localeCompare(b.grid)),
    unmappedCount,
  };
}
