import { describe, expect, it } from 'vitest';
import type { QsoInput } from './qso';
import { parseAdif, serializeAdif } from './adif';

const qso: QsoInput = {
  callsign: 'VR2XLM',
  timestamp: '2026-12-08T14:30:00.000Z',
  frequencyMHz: 14.074,
  mode: 'FT8',
  grid: 'JO62',
  rstSent: '-07',
  rstReceived: '-10',
};

describe('ADIF serialization', () => {
  it('serializes a complete QSO as a typed ADIF 3.1.8 record', () => {
    expect(serializeAdif([qso])).toBe(
      'Gridline ADIF export\n' +
        '<ADIF_VER:5:S>3.1.8\n' +
        '<PROGRAMID:8:S>Gridline\n' +
        '<EOH>\n' +
        '<CALL:6:S>VR2XLM\n' +
        '<QSO_DATE:8:D>20261208\n' +
        '<TIME_ON:6:T>143000\n' +
        '<FREQ:6:N>14.074\n' +
        '<MODE:3:E>FT8\n' +
        '<GRIDSQUARE:4>JO62\n' +
        '<RST_SENT:3:S>-07\n' +
        '<RST_RCVD:3:S>-10\n' +
        '<EOR>\n',
    );
  });

  it('serializes every QSO as its own EOR-terminated record', () => {
    const output = serializeAdif([
      qso,
      { ...qso, callsign: 'K1ABC', timestamp: '2026-12-09T01:02:03.000Z' },
    ]);

    expect(output.match(/<EOR>/g)).toHaveLength(2);
    expect(output).toContain('<CALL:5:S>K1ABC\n');
    expect(output).toContain('<QSO_DATE:8:D>20261209\n');
  });
});

describe('ADIF parsing', () => {
  it('round-trips every QsoInput field through a headered ADIF file', () => {
    expect(parseAdif(serializeAdif([qso]))).toEqual([qso]);
  });

  it('parses records without a header', () => {
    const adif =
      '<CALL:6:S>VR2XLM<QSO_DATE:8:D>20261208<TIME_ON:6:T>143000' +
      '<FREQ:6:N>14.074<MODE:3:E>FT8<GRIDSQUARE:4>JO62' +
      '<RST_SENT:3:S>-07<RST_RCVD:3:S>-10<EOR>';

    expect(parseAdif(adif)).toEqual([qso]);
  });

  it('treats field names, type indicators, and record markers case-insensitively', () => {
    const adif = serializeAdif([qso]).replace(/<[^>]+>/g, (tag) => tag.toLowerCase());

    expect(parseAdif(adif)).toEqual([qso]);
  });

  it('parses every EOR-terminated record in file order', () => {
    const second = { ...qso, callsign: 'K1ABC', timestamp: '2026-12-09T01:02:03.000Z' };

    expect(parseAdif(serializeAdif([qso, second]))).toEqual([qso, second]);
  });

  it('preserves unfamiliar fields and their declared types through a round trip', () => {
    const source = serializeAdif([qso]).replace(
      '<EOR>',
      '<BAND:3:E>20M\n<APP_GRIDNOTE:6:S>custom\n<EOR>',
    );
    const imported = parseAdif(source);

    expect(imported[0].extraFields).toEqual([
      { name: 'BAND', value: '20M', type: 'E' },
      { name: 'APP_GRIDNOTE', value: 'custom', type: 'S' },
    ]);
    expect(serializeAdif(imported)).toContain('<BAND:3:E>20M');
    expect(serializeAdif(imported)).toContain('<APP_GRIDNOTE:6:S>custom');
  });
});
