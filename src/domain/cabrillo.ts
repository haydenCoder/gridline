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

function serializeQso(qso: QsoInput, station: CabrilloStation): string {
  const timestamp = new Date(qso.timestamp).toISOString();

  return [
    'QSO:',
    String(qso.frequencyMHz * 1000),
    qso.mode === 'FT8' ? 'DG' : qso.mode,
    timestamp.slice(0, 10),
    timestamp.slice(11, 16).replace(':', ''),
    station.callsign,
    qso.rstSent,
    station.grid,
    qso.callsign,
    qso.rstReceived,
    qso.grid,
    '0',
  ].join(' ');
}

/** Serialize Gridline's bounded generic/checklog Cabrillo v3 profile. */
export function serializeCabrillo(qsos: readonly QsoInput[], options: CabrilloOptions): string {
  return [
    'START-OF-LOG: 3.0',
    `CALLSIGN: ${options.station.callsign}`,
    'CREATED-BY: Gridline',
    ...(options.station.name === undefined ? [] : [`NAME: ${options.station.name}`]),
    ...(options.station.email === undefined ? [] : [`EMAIL: ${options.station.email}`]),
    `GRID-LOCATOR: ${options.station.grid}`,
    ...(options.station.club === undefined ? [] : [`CLUB: ${options.station.club}`]),
    ...(options.station.operators?.length ? [`OPERATORS: ${options.station.operators.join(' ')}`] : []),
    ...(options.profile === 'checklog' ? ['CATEGORY-OPERATOR: CHECKLOG'] : []),
    ...[...qsos]
      .sort((left, right) => left.timestamp.localeCompare(right.timestamp))
      .map((qso) => serializeQso(qso, options.station)),
    'END-OF-LOG:',
  ].join('\n') + '\n';
}
