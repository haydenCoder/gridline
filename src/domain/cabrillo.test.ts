import { describe, expect, it } from 'vitest';
import type { QsoInput } from './qso';
import { parseCabrillo, serializeCabrillo } from './cabrillo';

const station = {
  callsign: 'VR2XLM',
  grid: 'OL72',
};

const qso: QsoInput = {
  callsign: 'K1ABC',
  timestamp: '2026-12-08T14:30:59.999Z',
  frequencyMHz: 14.074,
  mode: 'FT8',
  grid: 'JO62',
  rstSent: '-07',
  rstReceived: '-10',
};

function sourceWithLateHeaders(headers: readonly string[]): string {
  return serializeCabrillo([qso], { station })
    .replace('CALLSIGN: VR2XLM\n', '')
    .replace('GRID-LOCATOR: OL72\n', '')
    .replace('END-OF-LOG:', `${headers.join('\n')}\nEND-OF-LOG:`);
}

describe('Cabrillo serialization', () => {
  it('writes a Cabrillo v3 envelope for an empty generic log', () => {
    expect(serializeCabrillo([], { station })).toBe(
      'START-OF-LOG: 3.0\n' +
        'CALLSIGN: VR2XLM\n' +
        'CREATED-BY: Gridline\n' +
        'GRID-LOCATOR: OL72\n' +
        'END-OF-LOG:\n',
    );
  });

  it('marks the checklog profile without inventing a contest or claimed score', () => {
    const output = serializeCabrillo([], { station, profile: 'checklog' });

    expect(output).toContain('\nCATEGORY-OPERATOR: CHECKLOG\n');
    expect(output).not.toContain('\nCONTEST:');
    expect(output).not.toContain('\nCLAIMED-SCORE:');
  });

  it('emits supplied operator and station contact metadata', () => {
    const output = serializeCabrillo([], {
      station: {
        ...station,
        name: 'Example Operator',
        email: 'operator@example.org',
        club: 'Example Radio Club',
        operators: ['VR2XLM', '@K1ABC'],
      },
    });

    expect(output.split('\n')).toEqual([
      'START-OF-LOG: 3.0',
      'CALLSIGN: VR2XLM',
      'CREATED-BY: Gridline',
      'NAME: Example Operator',
      'EMAIL: operator@example.org',
      'GRID-LOCATOR: OL72',
      'CLUB: Example Radio Club',
      'OPERATORS: VR2XLM @K1ABC',
      'END-OF-LOG:',
      '',
    ]);
  });

  it('writes the generic RST and grid exchange layout in kHz and minute-precision UTC', () => {
    const output = serializeCabrillo([qso], { station });

    expect(output).toBe(
      'START-OF-LOG: 3.0\n' +
        'CALLSIGN: VR2XLM\n' +
        'CREATED-BY: Gridline\n' +
        'GRID-LOCATOR: OL72\n' +
        'QSO: 14074 DG 2026-12-08 1430 VR2XLM -07 OL72 K1ABC -10 JO62 0\n' +
        'END-OF-LOG:\n',
    );
  });

  it('maps supported modes to the generic Cabrillo abbreviations', () => {
    for (const [mode, expected] of Object.entries({ SSB: 'PH', RTTY: 'RY', FT4: 'DG', FT8: 'DG', JS8: 'DG', PSK31: 'PK', CW: 'CW', FM: 'FM' })) {
      expect(serializeCabrillo([{ ...qso, mode }], { station })).toContain(`QSO: 14074 ${expected} `);
    }
  });

  it('normalizes station identity and removes metadata line breaks', () => {
    const output = serializeCabrillo([], { station: { callsign: ' vr2xlm\nOPS ', grid: 'ol72', club: ' Radio Club\nEXTRA: no ' } });
    expect(output).toContain('CALLSIGN: VR2XLM OPS');
    expect(output).toContain('GRID-LOCATOR: OL72');
    expect(output).toContain('CLUB: Radio Club EXTRA: no');
  });
});

describe('bounded Cabrillo import', () => {
  it('restores the supported QSO row without fabricating original milliseconds, digital subtypes or IDs', () => {
    const result = parseCabrillo(serializeCabrillo([qso], { station }));
    expect(result.profile).toBe('generic');
    expect(result.station).toMatchObject({ callsign: 'VR2XLM', grid: 'OL72' });
    expect(result.records).toEqual([{
      callsign: 'K1ABC',
      timestamp: '2026-12-08T14:30:00.000Z',
      frequencyMHz: 14.074,
      mode: 'DG',
      grid: 'JO62',
      rstSent: '-07',
      rstReceived: '-10',
    }]);
    expect(result.records[0]).not.toHaveProperty('id');
    expect(result.warnings.join(' ')).toMatch(/minute|milliseconds/i);
  });

  it('retains supported station metadata and the checklog profile', () => {
    const parsed = parseCabrillo(serializeCabrillo([qso], {
      station: { ...station, name: 'Test Operator', email: 'test@example.org', club: 'Test Club', operators: ['VR2XLM', '@K1ABC'] },
      profile: 'checklog',
    }));
    expect(parsed.profile).toBe('checklog');
    expect(parsed.station).toMatchObject({ name: 'Test Operator', email: 'test@example.org', club: 'Test Club', operators: ['VR2XLM', '@K1ABC'] });
  });

  it.each([
    { header: 'CALLSIGN: K9XYZ', error: /match.*CALLSIGN/i },
    { header: 'GRID-LOCATOR: FN31', error: /match.*GRID-LOCATOR/i },
  ])('rejects a late identity header that contradicts QSO station fields: $header', ({ header, error }) => {
    expect(() => parseCabrillo(sourceWithLateHeaders([header]))).toThrow(error);
  });

  it('accepts matching CALLSIGN and GRID-LOCATOR headers after QSO rows', () => {
    const parsed = parseCabrillo(sourceWithLateHeaders(['CALLSIGN: vr2xlm', 'GRID-LOCATOR: ol72']));
    expect(parsed.station).toMatchObject(station);
    expect(parsed.records).toHaveLength(1);
  });

  it('rejects rows that are not in chronological UTC order', () => {
    const input = [
      'START-OF-LOG: 3.0',
      'CALLSIGN: VR2XLM',
      'GRID-LOCATOR: OL72',
      'QSO: 14074 CW 2026-12-08 1431 VR2XLM 599 OL72 K1ABC 599 JO62 0',
      'QSO: 14074 CW 2026-12-08 1430 VR2XLM 599 OL72 K2DEF 599 JO62 0',
      'END-OF-LOG:',
    ].join('\n');
    expect(() => parseCabrillo(input)).toThrow(/chronological/i);
  });

  it('combines consecutive OPERATORS lines using documented separators', () => {
    const input = [
      'START-OF-LOG: 3.0',
      'CALLSIGN: VR2XLM',
      'GRID-LOCATOR: OL72',
      'OPERATORS: VR2XLM @K1ABC',
      'OPERATORS: K2DEF, K3GHI',
      'END-OF-LOG:',
    ].join('\n');
    expect(parseCabrillo(input).station.operators).toEqual(['VR2XLM', '@K1ABC', 'K2DEF', 'K3GHI']);
  });

  it('splits long operator lists into 75-character or shorter lines', () => {
    const operators = Array.from({ length: 12 }, (_, index) => `K${index}TEST`);
    const source = serializeCabrillo([], { station: { ...station, name: 'Example Operators', operators } });
    const operatorLines = source.split('\n').filter((line) => line.startsWith('OPERATORS: '));
    expect(operatorLines.length).toBeGreaterThan(1);
    expect(operatorLines.every((line) => [...line].length <= 75)).toBe(true);
    expect(parseCabrillo(source).station.operators).toEqual(operators);
  });

  it('rejects a NAME longer than the documented 75 characters', () => {
    expect(() => serializeCabrillo([], { station: { ...station, name: 'N'.repeat(76) } }))
      .toThrow(/NAME.*75/i);
  });

  it('rejects an impossible UTC calendar date and an unknown header', () => {
    const output = serializeCabrillo([qso], { station });
    expect(() => parseCabrillo(output.replace('2026-12-08', '2026-02-30'))).toThrow(/calendar date/);
    expect(() => parseCabrillo(output.replace('CREATED-BY: Gridline', 'CONTEST: UNSUPPORTED'))).toThrow(/Unsupported Cabrillo header/);
  });

  it('rejects ambiguous rows, missing grid values and extra records after the log end', () => {
    const output = serializeCabrillo([qso], { station });
    expect(() => parseCabrillo(output.replace(' -10 JO62 0', ' 0'))).toThrow(/fixed generic RST-and-grid/);
    expect(() => parseCabrillo(output.replace(' JO62 ', ' '))).toThrow(/fixed generic RST-and-grid/);
    expect(() => parseCabrillo(output + 'QSO: 07000 CW 2026-12-08 1431 VR2XLM -07 OL72 K1ABC -10 FN31 0\n')).toThrow(/final END-OF-LOG/);
  });
});
