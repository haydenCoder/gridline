import { createQsoRecord } from './qso';
import type { QsoRecord } from './qso';
import { validateQsoInput, qsoIdentity } from './qsoValidation';

export interface GridlineBackupDocument {
  kind: 'gridline-backup';
  version: 1;
  exportedAt: string;
  qsos: QsoRecord[];
}

function isUtcTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]{1,3})?)?Z$/i.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10);
}

function readRecord(value: unknown, index: number): QsoRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(`Backup record ${index + 1} must be an object.`);
  const candidate = value as Record<string, unknown>;
  if (typeof candidate.id !== 'string' || !candidate.id.trim()) throw Error(`Backup record ${index + 1} requires a record ID.`);
  const strings = ['callsign', 'timestamp', 'mode', 'grid', 'rstSent', 'rstReceived'] as const;
  if (strings.some(field => typeof candidate[field] !== 'string')) throw Error(`Backup record ${index + 1} is missing required fields.`);
  if (typeof candidate.frequencyMHz !== 'number' || !Number.isFinite(candidate.frequencyMHz) || candidate.frequencyMHz <= 0) throw Error(`Backup record ${index + 1} needs a positive frequency in MHz.`);
  if (!isUtcTimestamp(candidate.timestamp)) throw Error(`Backup record ${index + 1} needs an ISO UTC timestamp.`);
  if (candidate.extraFields !== undefined) {
    if (!Array.isArray(candidate.extraFields) || candidate.extraFields.some(field => {
      if (!field || typeof field !== 'object' || Array.isArray(field)) return true;
      const extra = field as Record<string, unknown>;
      return typeof extra.name !== 'string' || !extra.name.trim() || typeof extra.value !== 'string'
        || (extra.type !== undefined && typeof extra.type !== 'string');
    })) throw Error(`Backup record ${index + 1} has a malformed ADIF extension field.`);
  }
  const issues = validateQsoInput(candidate as unknown as import('./qso').QsoInput);
  if (Object.keys(issues).length > 0) throw Error(`Backup record ${index + 1}: ${Object.values(issues).join(' ')}`);
  const extras = (candidate.extraFields as { name: string; value: string; type?: string }[] | undefined)?.map(extra => ({ ...extra }));
  return createQsoRecord({
    callsign: candidate.callsign as string,
    timestamp: new Date(candidate.timestamp as string).toISOString(),
    frequencyMHz: candidate.frequencyMHz as number,
    mode: candidate.mode as string,
    grid: candidate.grid as string,
    rstSent: candidate.rstSent as string,
    rstReceived: candidate.rstReceived as string,
    ...(extras ? { extraFields: extras } : {}),
  }, candidate.id);
}

export function createBackupDocument(qsos: readonly QsoRecord[], exportedAt: string): GridlineBackupDocument {
  return {
    kind: 'gridline-backup', version: 1, exportedAt,
    qsos: qsos.map(qso => ({ ...qso })).sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id)),
  };
}

export function parseBackupDocument(text: string): GridlineBackupDocument {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw Error('Backup must be valid JSON.'); }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Backup must be a JSON object.');
  const parsed = raw as Record<string, unknown>;
  if (parsed.kind !== 'gridline-backup') throw Error('This is not a Gridline backup document.');
  if (parsed.version !== 1) throw Error('This backup is not a supported version. Gridline currently reads version 1.');
  if (!isUtcTimestamp(parsed.exportedAt)) throw Error('The backup export time must be an ISO UTC timestamp.');
  if (!Array.isArray(parsed.qsos)) throw Error('The backup QSO list must be an array.');
  return {
    kind: 'gridline-backup', version: 1,
    exportedAt: parsed.exportedAt,
    qsos: parsed.qsos.map(readRecord),
  };
}

export interface BackupRestorationPlan {
  total: number;
  newRecords: QsoRecord[];
  skippedExisting: number;
  matchingIds: number;
  matchingContacts: number;
}

/** Merge by app-specific ID and/or exact QSO identity, never changing the current log. */
export function planBackupRestore(incoming: readonly QsoRecord[], existing: readonly QsoRecord[]): BackupRestorationPlan {
  const ids = new Set(existing.map(qso => qso.id));
  const identities = new Set(existing.map(qsoIdentity));
  const newRecords: QsoRecord[] = [];
  let matchingIds = 0;
  let matchingContacts = 0;
  for (const qso of incoming) {
    if (ids.has(qso.id)) { matchingIds += 1; continue; }
    if (identities.has(qsoIdentity(qso))) { matchingContacts += 1; continue; }
    ids.add(qso.id);
    identities.add(qsoIdentity(qso));
    newRecords.push(qso);
  }
  return {
    total: incoming.length,
    newRecords,
    skippedExisting: incoming.length - newRecords.length,
    matchingIds,
    matchingContacts,
  };
}
