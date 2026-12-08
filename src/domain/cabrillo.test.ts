import { describe, expect, it } from 'vitest';
import type { QsoInput } from './qso';
import { serializeCabrillo } from './cabrillo';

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
