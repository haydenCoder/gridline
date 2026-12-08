import type { QsoExtraField, QsoInput } from './qso';

const ADIF_HEADER =
  'Gridline ADIF export\n' +
  '<ADIF_VER:5:S>3.1.8\n' +
  '<PROGRAMID:8:S>Gridline\n' +
  '<EOH>\n';

const GRIDLINE_FIELDS = new Set([
  'CALL', 'QSO_DATE', 'TIME_ON', 'FREQ', 'MODE', 'GRIDSQUARE', 'RST_SENT', 'RST_RCVD',
]);

interface ReadField extends QsoExtraField {}
interface ReadResult {
  fields: Map<string, string>;
  ordered: ReadField[];
  end: number;
}

function dataSpecifier(name: string, value: string, type?: string): string {
  return `<${name}:${value.length}${type === undefined ? '' : `:${type}`}>${value}`;
}

function serializeRecord(qso: QsoInput): string {
  const timestamp = new Date(qso.timestamp).toISOString();
  const fields = [
    dataSpecifier('CALL', qso.callsign, 'S'),
    dataSpecifier('QSO_DATE', timestamp.slice(0, 10).replaceAll('-', ''), 'D'),
    dataSpecifier('TIME_ON', timestamp.slice(11, 19).replaceAll(':', ''), 'T'),
    dataSpecifier('FREQ', String(qso.frequencyMHz), 'N'),
    dataSpecifier('MODE', qso.mode, 'E'),
    dataSpecifier('GRIDSQUARE', qso.grid),
    dataSpecifier('RST_SENT', qso.rstSent, 'S'),
    dataSpecifier('RST_RCVD', qso.rstReceived, 'S'),
    ...(qso.extraFields ?? []).map((field) => dataSpecifier(field.name, field.value, field.type)),
  ];

  return fields.join('\n') + '\n<EOR>\n';
}

/** Serialize QSOs to ADIF's ADI text format (UTC, with ADIF second precision). */
export function serializeAdif(qsos: readonly QsoInput[]): string {
  return ADIF_HEADER + qsos.map(serializeRecord).join('');
}

function readRecord(input: string, start: number): ReadResult {
  const fields = new Map<string, string>();
  const ordered: ReadField[] = [];
  let cursor = start;

  while (cursor < input.length) {
    const tagStart = input.indexOf('<', cursor);
    if (tagStart === -1) break;
    const tagEnd = input.indexOf('>', tagStart);
    if (tagEnd === -1) throw new Error('Unterminated ADIF tag');

    const tag = input.slice(tagStart + 1, tagEnd);
    if (tag.toUpperCase() === 'EOR') return { fields, ordered, end: tagEnd + 1 };

    const match = /^([A-Z_]+):(\d+)(?::([A-Z]))?$/i.exec(tag);
    if (match === null) throw new Error(`Malformed ADIF data specifier: <${tag}>`);
    const length = Number(match[2]);
    const valueStart = tagEnd + 1;
    const value = input.slice(valueStart, valueStart + length);
    const name = match[1].toUpperCase();
    const type = match[3]?.toUpperCase();
    fields.set(name, value);
    ordered.push({ name, value, ...(type ? { type } : {}) });
    cursor = valueStart + length;
  }

  throw new Error('Expected <EOR> to terminate ADIF record');
}

function toQsoInput(fields: Map<string, string>, ordered: ReadField[]): QsoInput {
  const date = fields.get('QSO_DATE') ?? '';
  const time = fields.get('TIME_ON') ?? '';
  const dateWithSeparators = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
  const timeWithSeparators = `${time.slice(0, 2)}:${time.slice(2, 4)}:${time.slice(4, 6).padStart(2, '0')}`;
  const extraFields = ordered.filter((field) => !GRIDLINE_FIELDS.has(field.name));

  return {
    callsign: fields.get('CALL') ?? '',
    timestamp: `${dateWithSeparators}T${timeWithSeparators}.000Z`,
    frequencyMHz: Number(fields.get('FREQ')),
    mode: fields.get('MODE') ?? '',
    grid: fields.get('GRIDSQUARE') ?? '',
    rstSent: fields.get('RST_SENT') ?? '',
    rstReceived: fields.get('RST_RCVD') ?? '',
    ...(extraFields.length ? { extraFields } : {}),
  };
}

/** Parse every ADIF QSO record into Gridline's QSO input shape. */
export function parseAdif(adif: string): QsoInput[] {
  const headerEnd = /<EOH>/i.exec(adif);
  const source = headerEnd === null ? adif : adif.slice(headerEnd.index + headerEnd[0].length);
  const records: QsoInput[] = [];
  let cursor = 0;

  while (cursor < source.length) {
    const recordStart = source.indexOf('<', cursor);
    if (recordStart === -1) break;
    const { fields, ordered, end } = readRecord(source, recordStart);
    records.push(toQsoInput(fields, ordered));
    cursor = end;
  }

  return records;
}
