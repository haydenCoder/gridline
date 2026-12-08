import { describe, expect, it } from 'vitest';
import {
  distanceBetweenLocatorsKm,
  initialBearingBetweenLocators,
  isValidMaidenheadLocator,
  maidenheadCenter,
} from './grid';

describe('isValidMaidenheadLocator', () => {
  it('accepts valid four-character locators', () => {
    expect(isValidMaidenheadLocator('FN31')).toBe(true);
    expect(isValidMaidenheadLocator('JO62')).toBe(true);
  });

  it('accepts valid six-character locators', () => {
    expect(isValidMaidenheadLocator('FN31PR')).toBe(true);
    expect(isValidMaidenheadLocator('JO62QX')).toBe(true);
  });

  it('accepts locators regardless of letter case', () => {
    expect(isValidMaidenheadLocator('fn31')).toBe(true);
    expect(isValidMaidenheadLocator('jo62qx')).toBe(true);
    expect(isValidMaidenheadLocator('Fn31pR')).toBe(true);
  });

  it('rejects malformed four-character codes', () => {
    for (const locator of ['1234', 'SN31', 'FS31', 'FN3A', 'FN31 ', 'FN3']) {
      expect(isValidMaidenheadLocator(locator), locator).toBe(false);
    }
  });
});

describe('maidenheadCenter', () => {
  it('returns the centers of four-character locators', () => {
    expect(maidenheadCenter('FN31')).toEqual({ latitude: 41.5, longitude: -73 });
    expect(maidenheadCenter('JO62')).toEqual({ latitude: 52.5, longitude: 13 });
  });

  it('returns six-character subsquare centers, including edge locators', () => {
    const fn31pr = maidenheadCenter('FN31pr');
    expect(fn31pr.latitude).toBeCloseTo(41.729166666666664, 12);
    expect(fn31pr.longitude).toBeCloseTo(-72.70833333333333, 12);

    expect(maidenheadCenter('AA00aa')).toEqual({
      latitude: -89.97916666666667,
      longitude: -179.95833333333334,
    });
    expect(maidenheadCenter('RR99xx')).toEqual({
      latitude: 89.97916666666667,
      longitude: 179.95833333333334,
    });
  });

  it('rejects invalid locators', () => {
    for (const locator of ['', 'FN3', 'FN31P', 'FN31YZ']) {
      expect(() => maidenheadCenter(locator), locator).toThrow(/invalid maidenhead locator/i);
    }
  });
});

describe('distanceBetweenLocatorsKm', () => {
  it('computes the same great-circle distance in either direction', () => {
    expect(distanceBetweenLocatorsKm('FN31', 'JO62')).toBeCloseTo(6239.9538379105215, 6);
    expect(distanceBetweenLocatorsKm('JO62', 'FN31')).toBeCloseTo(6239.9538379105215, 6);
  });
});

describe('initialBearingBetweenLocators', () => {
  it('computes bearings clockwise from north in the [0, 360) range', () => {
    expect(initialBearingBetweenLocators('FN31', 'JO62')).toBeCloseTo(47.01252034796545, 9);
    expect(initialBearingBetweenLocators('JO62', 'FN31')).toBeCloseTo(295.8467134663018, 9);
  });
});
