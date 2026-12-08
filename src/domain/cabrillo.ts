import type { QsoInput } from './qso';

export type CabrilloProfile = 'generic' | 'checklog';
export interface CabrilloStation {
  callsign: string;
  grid: string;
  name?: string;
  email?: string;
  club?: string;
  operators?: readonly string[];
}
export interface CabrilloOptions {
  station: CabrilloStation;
  profile?: CabrilloProfile;
}

const MODES: Record<string, string> = { SSB: 'PH', RTTY: 'RY', FT4: 'DG', FT8: 'DG', JS8: 'DG', PSK31: 'PK' };
const field = (value: string) => value.trim().replace(/\s+/g, ' ');

function serializeQso(qso: QsoInput, station: CabrilloStation): string {
  const timestamp = new Date(qso.timestamp).toISOString();
  return [
    'QSO:', Number((qso.frequencyMHz * 1000).toFixed(3)),
    MODES[qso.mode.toUpperCase()] ?? qso.mode.toUpperCase(),
    timestamp.slice(0, 10), timestamp.slice(11, 16).replace(':', ''),
    station.callsign.toUpperCase(), qso.rstSent, station.grid.toUpperCase(),
    qso.callsign, qso.rstReceived, qso.grid, '0',
  ].join(' ');
}

/** Gridline's bounded generic/checklog layout, not a contest-specific scorer. */
export function serializeCabrillo(qsos: readonly QsoInput[], options: CabrilloOptions): string {
  const station = options.station;
  const operators = station.operators?.map(field).filter(Boolean);
  const optional = (label: string, value?: string) => value?.trim() ? `${label}: ${field(value)}` : undefined;
  return [
    'START-OF-LOG: 3.0',
    `CALLSIGN: ${field(station.callsign).toUpperCase()}`,
    'CREATED-BY: Gridline',
    optional('NAME', station.name),
    optional('EMAIL', station.email),
    `GRID-LOCATOR: ${field(station.grid).toUpperCase()}`,
    optional('CLUB', station.club),
    operators?.length ? `OPERATORS: ${operators.join(' ')}` : undefined,
    options.profile === 'checklog' ? 'CATEGORY-OPERATOR: CHECKLOG' : undefined,
    ...[...qsos]
      .sort((left, right) => left.timestamp.localeCompare(right.timestamp))
      .map(qso => serializeQso(qso, station)),
    'END-OF-LOG:',
  ].filter(line => line !== undefined).join('\n') + '\n';
}
