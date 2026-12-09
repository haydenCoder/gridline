import type { QsoInput, QsoRecord } from './qso';
import { isValidMaidenheadLocator } from './grid';

export type QsoFieldErrors = Partial<Record<'callsign' | 'timestamp' | 'frequencyMHz' | 'grid', string>>;

/** Lightweight offline identifier checks, not a regulatory callsign lookup. */
export function validateQsoInput(input: QsoInput): QsoFieldErrors {
  const issues: QsoFieldErrors = {};
  const callsign = input.callsign.replace(/\s+/g, '').toUpperCase();
  if (callsign.length > 32 || !/^[A-Z0-9]+(?:\/[A-Z0-9]+){0,2}$/.test(callsign) || !/[A-Z]/.test(callsign) || !/[0-9]/.test(callsign)) {
    issues.callsign = 'Use letters and digits, including at least one digit. Optional / groups are supported.';
  }
  if (!input.timestamp.trim() || Number.isNaN(Date.parse(input.timestamp))) {
    issues.timestamp = 'Use a valid timestamp, for example 2026-12-08T14:30:00Z.';
  }
  if (!Number.isFinite(input.frequencyMHz) || input.frequencyMHz <= 0) {
    issues.frequencyMHz = 'Frequency must be a positive number in MHz.';
  }
  if (input.grid.trim() && !isValidMaidenheadLocator(input.grid.trim())) {
    issues.grid = 'Use a valid four- or six-character Maidenhead locator, such as JO62 or JO62AA, or leave the grid blank.';
  }
  return issues;
}

/** Canonical identity uses ADIF second precision, callsign, UTC time, MHz and mode. */
export function qsoIdentity(input: QsoInput): string {
  const timestamp = Date.parse(input.timestamp);
  return JSON.stringify([
    input.callsign.replace(/\s+/g, '').toUpperCase(),
    Number.isNaN(timestamp) ? input.timestamp.trim() : `${new Date(timestamp).toISOString().slice(0, 19)}Z`,
    input.frequencyMHz,
    input.mode.trim().toUpperCase(),
  ]);
}

export function findDuplicateContact(
  contacts: readonly QsoRecord[],
  candidate: QsoInput,
  ignoreId?: string,
): QsoRecord | null {
  const identity = qsoIdentity(candidate);
  return contacts.find(contact => contact.id !== ignoreId && qsoIdentity(contact) === identity) ?? null;
}
