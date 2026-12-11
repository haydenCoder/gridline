import { normalizeQsoInput, type QsoInput } from './qso';
import { validateQsoInput } from './qsoValidation';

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

function operatorLines(values: readonly string[] | undefined): string[] {
  const operators = (values ?? []).flatMap(value => field(value).split(/[\s,]+/).filter(Boolean));
  const lines: string[] = [];
  let current = '';
  for (const operator of operators) {
    if (!/^@?[A-Z0-9/]+$/i.test(operator) || [...operator].length > 64) {
      throw new TypeError('OPERATORS accepts compact callsigns with an optional leading @ for the host, separated by spaces or commas.');
    }
    const candidate = current ? `${current} ${operator}` : operator;
    // The official limit includes the eleven characters in "OPERATORS: ".
    if ([...candidate].length + 11 > 75) {
      lines.push(`OPERATORS: ${current}`);
      current = operator;
    } else current = candidate;
  }
  if (current) lines.push(`OPERATORS: ${current}`);
  return lines;
}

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

/** Gridline's bounded generic/checklog field order, not a contest-specific scorer. */
export function serializeCabrillo(qsos: readonly QsoInput[], options: CabrilloOptions): string {
  const station = options.station;
  const optional = (label: string, value?: string) => {
    const normalized = value ? field(value) : '';
    if (label === 'NAME' && [...normalized].length > 75) {
      throw new TypeError('Cabrillo NAME may contain at most 75 characters.');
    }
    return normalized ? `${label}: ${normalized}` : undefined;
  };
  return [
    'START-OF-LOG: 3.0',
    `CALLSIGN: ${field(station.callsign).toUpperCase()}`,
    'CREATED-BY: Gridline',
    optional('NAME', station.name),
    optional('EMAIL', station.email),
    `GRID-LOCATOR: ${field(station.grid).toUpperCase()}`,
    optional('CLUB', station.club),
    ...operatorLines(station.operators),
    options.profile === 'checklog' ? 'CATEGORY-OPERATOR: CHECKLOG' : undefined,
    ...[...qsos]
      .sort((left, right) => left.timestamp.localeCompare(right.timestamp))
      .map(qso => serializeQso(qso, station)),
    'END-OF-LOG:',
  ].filter(line => line !== undefined).join('\n') + '\n';
}

export interface ParsedCabrillo {
  station: CabrilloStation;
  profile: CabrilloProfile;
  records: QsoInput[];
  warnings: string[];
}

const IMPORT_MODES: Record<string, string> = { PH: 'SSB', RY: 'RTTY' };
const SUPPORTED_HEADERS = new Set(['CALLSIGN', 'CREATED-BY', 'NAME', 'EMAIL', 'GRID-LOCATOR', 'CLUB', 'OPERATORS', 'CATEGORY-OPERATOR']);
const MAX_CABRILLO_RECORDS = 20_000;

/** Only Gridline's fixed generic/checklog columns are accepted, not arbitrary Cabrillo layouts. */
export function parseCabrillo(source: string): ParsedCabrillo {
  const lines = source.replace(/^\ufeff/, '').split(/\r?\n/);
  const content = lines.map((line, index) => ({ line, number: index + 1 })).filter(({ line }) => line.trim());
  if (content[0]?.line.trim() !== 'START-OF-LOG: 3.0') throw new TypeError('Choose a Cabrillo 3.0 file beginning with START-OF-LOG: 3.0.');
  if (content.at(-1)?.line.trim() !== 'END-OF-LOG:') throw new TypeError('The Cabrillo log has no final END-OF-LOG marker. Trailing records are not imported.');
  const records: QsoInput[] = [];
  const station: CabrilloStation = { callsign: '', grid: '' };
  const headers = new Set<string>();
  let profile: CabrilloProfile = 'generic';
  let previousTimestamp: string | null = null;
  for (const { line, number } of content.slice(1, -1)) {
    let error: unknown;
    try {
      if (line.trim().startsWith('QSO:')) {
        if (records.length >= MAX_CABRILLO_RECORDS) throw new RangeError(`A bounded Cabrillo import may contain at most ${MAX_CABRILLO_RECORDS} QSOs.`);
        const parts = line.trim().split(/\s+/);
        if (parts.length !== 12) throw new TypeError('Only the fixed generic RST-and-grid QSO row is supported.');
        if (parts[11] !== '0') throw new TypeError('Only single-station transmitter ID 0 is supported. The final field is a transmitter ID, not seconds, duration or a score.');
        const frequencyKHz = Number(parts[1]);
        if (!Number.isFinite(frequencyKHz) || frequencyKHz <= 0) throw new RangeError('QSO frequency must be positive kHz.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(parts[3]) || !/^(?:[01]\d|2[0-3])[0-5]\d$/.test(parts[4])) throw new TypeError('Use a YYYY-MM-DD date and four-digit UTC HHMM time.');
        const timestamp = `${parts[3]}T${parts[4].slice(0, 2)}:${parts[4].slice(2)}:00.000Z`;
        if (new Date(timestamp).toISOString() !== timestamp) throw new RangeError('QSO timestamp is not a real UTC calendar date and minute.');
        if (previousTimestamp !== null && timestamp < previousTimestamp) throw new TypeError('QSO rows must be in chronological UTC order. Sort or correct the source before importing it.');
        previousTimestamp = timestamp;
        const qso = normalizeQsoInput({
          callsign: parts[8], timestamp, frequencyMHz: frequencyKHz / 1000,
          mode: IMPORT_MODES[parts[2].toUpperCase()] ?? parts[2].toUpperCase(),
          grid: parts[10], rstSent: parts[6], rstReceived: parts[9],
        });
        const issues = validateQsoInput(qso);
        if (Object.keys(issues).length) throw new TypeError(Object.values(issues).join(' '));
        const home = normalizeQsoInput({ ...qso, callsign: parts[5], grid: parts[7] });
        if (Object.keys(validateQsoInput(home)).length) throw new TypeError(`Station QSO fields: ${Object.values(validateQsoInput(home)).join(' ')}`);
        if (station.callsign && station.callsign !== home.callsign) throw new TypeError('Every station callsign must match the CALLSIGN header.');
        if (station.grid && station.grid !== home.grid) throw new TypeError('Every station grid must match the GRID-LOCATOR header.');
        station.callsign ||= home.callsign;
        station.grid ||= home.grid;
        records.push(qso);
      } else {
        const split = line.indexOf(':');
        const key = split < 0 ? '' : line.slice(0, split).trim().toUpperCase();
        const value = split < 0 ? '' : field(line.slice(split + 1));
        if (!SUPPORTED_HEADERS.has(key)) throw new TypeError(`Unsupported Cabrillo header at this line${line.trim() ? ': ' + line.trim() : ''}.`);
        if (key !== 'OPERATORS' && headers.has(key)) throw new TypeError(`Duplicate ${key} header.`);
        headers.add(key);
        const characterLimit = key === 'NAME' || key === 'OPERATORS' ? 75 : 256;
        if ([...value].length > characterLimit || new TextEncoder().encode(value).length > 512 || /[\u0000-\u001F\u007F]/.test(value)) {
          throw new TypeError(`${key} exceeds the supported ${characterLimit}-character line limit.`);
        }
        if (key === 'CALLSIGN' || key === 'GRID-LOCATOR') {
          const candidate = normalizeQsoInput({ callsign: key === 'CALLSIGN' ? value : 'N0TEST', timestamp: '2026-01-01T00:00:00.000Z', frequencyMHz: 1, mode: 'CW', grid: key === 'GRID-LOCATOR' ? value : 'OL72', rstSent: '', rstReceived: '' });
          const issues = validateQsoInput(candidate);
          if (Object.keys(issues).length) throw new TypeError(`Invalid ${key} value.`);
          if (key === 'CALLSIGN') {
            if (station.callsign && station.callsign !== candidate.callsign) throw new TypeError('Every station callsign must match the CALLSIGN header.');
            station.callsign = candidate.callsign;
          } else {
            if (station.grid && station.grid !== candidate.grid) throw new TypeError('Every station grid must match the GRID-LOCATOR header.');
            station.grid = candidate.grid;
          }
        } else if (key === 'NAME' || key === 'EMAIL' || key === 'CLUB') station[key.toLowerCase() as 'name' | 'email' | 'club'] = value;
        else if (key === 'OPERATORS') station.operators = [...(station.operators ?? []), ...value.split(/[\s,]+/).filter(Boolean)];
        else if (key === 'CATEGORY-OPERATOR') {
          if (value.toUpperCase() !== 'CHECKLOG') throw new TypeError('Only the CHECKLOG category is supported.');
          profile = 'checklog';
        }
      }
    } catch (caught) { error = caught; }
    if (error) throw new TypeError(`Cabrillo line ${number}: ${error instanceof Error ? error.message : 'Invalid data.'}`);
  }
  if (!station.callsign || !station.grid) throw new TypeError('Add both CALLSIGN and GRID-LOCATOR before importing generic RST + grid records.');
  return {
    station, profile, records,
    warnings: [
      'Cabrillo stores UTC only to the minute here, so imported QSOs use :00.000Z; original milliseconds cannot be reconstructed.',
      'DG remains a generic digital mode. Internal record IDs are assigned on import, not recovered from Cabrillo.',
    ],
  };
}
