export const MIN_CW_WPM = 5;
export const MAX_CW_WPM = 50;
export const MAX_CW_TEXT_LENGTH = 160;

export type CwSymbol = { label: string; code: string };
export type CwSegment = { tone: true; units: 1 | 3 } | { tone: false; units: 1 | 3 | 7 };
export interface CwSequence {
  normalizedText: string;
  symbols: CwSymbol[];
  segments: CwSegment[];
  unitMs: number;
  durationMs: number;
}

const PRO_SIGNS: Record<string, string> = {
  AR: '.-.-.', AS: '...-', BT: '-...-', KA: '-.-.-', KN: '-.--.', SK: '...-.-',
};

const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....',
  '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '/': '-..-.', '=': '-...-', '+': '.-.-.',
  '-': '-....-', "'": '.----.', '@': '.--.-.', ':': '---...', ';': '-.-.-.',
  '(': '-.--.', ')': '-.--.-', '_': '..--.-', '!': '-.-.--', '&': '.-...',
};

/**
 * PARIS timing: one-unit dit, three-unit dah, one/three/seven-unit gaps.
 * Every word has a seven-unit closing gap, making one PARIS word 50 units.
 */
export function encodeCwSequence(text: string, wpm: number): CwSequence {
  if (/[^\x09\x0a\x0d\x20-\x7e]/.test(text)) throw new Error('CW practice supports plain ASCII letters, digits, punctuation and spaces.');
  const normalizedText = text.replace(/\s+/g, ' ').trim().toUpperCase();
  if (!normalizedText) throw new Error('Enter some CW practice text.');
  if (normalizedText.length > MAX_CW_TEXT_LENGTH) throw new Error('Keep CW practice text to 160 characters or fewer.');
  if (!Number.isFinite(wpm) || wpm < MIN_CW_WPM || wpm > MAX_CW_WPM) throw new Error('Choose a CW speed from 5 to 50 WPM.');

  const words = normalizedText.split(' ').map(word => {
    const tokens: CwSymbol[] = [];
    let cursor = 0;
    while (cursor < word.length) {
      if (word[cursor] === '<') {
        const match = /^<([A-Z]+)>/.exec(word.slice(cursor));
        if (!match || typeof PRO_SIGNS[match[1]] !== 'string') {
          throw new Error('Use a supported CW prosign: <AR>, <AS>, <BT>, <KA>, <KN> or <SK>.');
        }
        tokens.push({ label: match[0], code: PRO_SIGNS[match[1]] });
        cursor += match[0].length;
        continue;
      }
      const character = word[cursor];
      const code = MORSE[character];
      if (!code) throw new Error(`Unsupported CW character “${character}”.`);
      tokens.push({ label: character, code });
      cursor += 1;
    }
    return tokens;
  });
  const symbols = words.flat();
  const segments: CwSegment[] = [];
  const add = (segment: CwSegment) => { segments.push(segment); };

  for (const word of words) {
    word.forEach((symbol, symbolIndex) => {
      [...symbol.code].forEach((mark, markIndex) => {
        add({ tone: true, units: mark === '.' ? 1 : 3 });
        if (markIndex < symbol.code.length - 1) add({ tone: false, units: 1 });
      });
      add({ tone: false, units: symbolIndex === word.length - 1 ? 7 : 3 });
    });
  }
  const unitMs = 1200 / wpm;
  const totalUnits = segments.reduce((sum, segment) => sum + segment.units, 0);
  return { normalizedText, symbols, segments, unitMs, durationMs: totalUnits * unitMs };
}
