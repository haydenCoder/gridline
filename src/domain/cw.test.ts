import { describe, expect, it } from 'vitest';
import { encodeCwSequence } from './cw';

describe('CW sequence', () => {
  it('encodes the default CQ call with dit, dah and gap durations', () => {
    const sequence = encodeCwSequence('cq', 20);
    expect(sequence.normalizedText).toBe('CQ');
    expect(sequence.symbols.map(symbol => symbol.code)).toEqual(['-.-.', '--.-']);
    expect(sequence.unitMs).toBe(60);
    expect(sequence.segments.filter(segment => segment.tone).map(segment => segment.units)).toEqual([3, 1, 3, 1, 3, 3, 1, 3]);
    expect(sequence.segments.filter(segment => !segment.tone).map(segment => segment.units)).toEqual([1, 1, 1, 3, 1, 1, 1, 7]);
    expect(sequence.durationMs).toBe(2040);
  });

  it('keeps PARIS and its final word gap at 50 reference units', () => {
    const sequence = encodeCwSequence('PARIS', 20);
    expect(sequence.segments.reduce((total, segment) => total + segment.units, 0)).toBe(50);
    expect(sequence.segments.at(-1)).toEqual({ tone: false, units: 7 });
    expect(sequence.durationMs).toBe(3000);
  });

  it('rejects whitespace-only or unsupported text', () => {
    expect(() => encodeCwSequence('   ', 20)).toThrow(/practice text/);
    expect(() => encodeCwSequence('%', 20)).toThrow(/unsupported/i);
    expect(() => encodeCwSequence('ß', 20)).toThrow(/ASCII/);
    expect(() => encodeCwSequence('<BR>', 20)).toThrow(/supported CW prosign/i);
  });

  it.each([4, 51, NaN])('rejects unsupported speed %s WPM', (wpm) => {
    expect(() => encodeCwSequence('CQ', wpm)).toThrow(/5 to 50 WPM/);
  });

  it('joins bracketed prosigns without an extra letter gap', () => {
    const ar = encodeCwSequence('<AR>', 20);
    expect(ar.symbols).toEqual([{ label: '<AR>', code: '.-.-.' }]);
    expect(ar.segments.reduce((sum, segment) => sum + segment.units, 0)).toBe(20);
    expect(ar.durationMs).toBe(1200);
    const end = encodeCwSequence('<AR> <SK>', 20);
    expect(end.symbols.map(symbol => symbol.label)).toEqual(['<AR>', '<SK>']);
    expect(end.durationMs).toBe(2520);
  });
});
