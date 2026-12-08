export interface QsoInput {
  callsign: string;
  timestamp: string;
  frequencyMHz: number;
  mode: string;
  grid: string;
  rstSent: string;
  rstReceived: string;
}

/** Canonicalise the fields operators commonly type in different formats. */
export function normalizeQsoInput(input: QsoInput): QsoInput {
  if (!Number.isFinite(input.frequencyMHz) || input.frequencyMHz <= 0) {
    throw new RangeError('Frequency must be a positive number in MHz.');
  }

  return {
    ...input,
    callsign: input.callsign.replace(/\s+/g, '').toUpperCase(),
    mode: input.mode.trim().toUpperCase(),
    grid: input.grid.trim().toUpperCase(),
  };
}
