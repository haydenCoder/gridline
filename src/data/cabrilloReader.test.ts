import { describe, expect, it } from 'vitest';
import { readCabrilloTextFile } from './fileReader';

describe('bounded Cabrillo file reading', () => {
  it('reads supported .cbr and .cab files as UTF-8 text without truncating line endings', async () => {
    const source = '\ufeffSTART-OF-LOG: 3.0\r\nQSO: 14074 DG 2026-12-08 1430 VR2XLM -07 OL72 K1ABC -10 JO62 0\r\n';
    const decoded = source.replace(/^\ufeff/, '');
    await expect(readCabrilloTextFile(new File([source], 'Sample.CBR', { type: 'text/plain' })).promise).resolves.toBe(decoded);
    await expect(readCabrilloTextFile(new File([source], 'sample.cab', { type: 'text/plain' })).promise).resolves.toBe(decoded);
  });

  it('rejects the wrong extension and files over 2 MiB before reading', () => {
    expect(() => readCabrilloTextFile(new File(['not audio'], 'sample.png', { type: 'image/png' }))).toThrow(/\.cbr|\.cab/);
    expect(() => readCabrilloTextFile(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'oversize.cbr'))).toThrow(/2 MiB/);
  });
});
