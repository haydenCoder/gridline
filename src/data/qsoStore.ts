import type { QsoRecord } from '../domain/qso';

const DATABASE_NAME = 'gridline';
const STORE_NAME = 'qsos';
const LEGACY_KEY = 'gridline.qsos.v1';
const MIGRATION_KEY = 'gridline.idb.migrated.v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function legacyRecords(): QsoRecord[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LEGACY_KEY) || '[]');
    return Array.isArray(value) ? value as QsoRecord[] : [];
  } catch { return []; }
}

function sorted(records: QsoRecord[]): QsoRecord[] {
  return records.sort((a, b) => b.timestamp.localeCompare(a.timestamp) || a.id.localeCompare(b.id));
}

function readFromDb(): Promise<QsoRecord[]> {
  return openDatabase().then(db => new Promise<QsoRecord[]>((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
    request.onsuccess = () => { db.close(); resolve(sorted(request.result)); };
    request.onerror = () => { db.close(); reject(request.error); };
  }));
}

function writeAll(records: readonly QsoRecord[], removeId?: string): Promise<void> {
  return openDatabase().then(db => new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    if (removeId) store.delete(removeId); else {
      store.clear();
      records.forEach(record => store.put(record));
    }
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(transaction.error); };
  }));
}

export function loadMigratedQsos(): Promise<QsoRecord[]> {
  return openDatabase().then(db => new Promise<QsoRecord[]>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const read = store.getAll();
    read.onsuccess = () => {
      if (localStorage.getItem(MIGRATION_KEY) === 'true') return;
      const ids = new Set(read.result.map(record => record.id));
      legacyRecords().forEach(record => { if (!ids.has(record.id)) store.add(record); });
    };
    transaction.oncomplete = () => {
      try {
        localStorage.setItem(MIGRATION_KEY, 'true');
        db.close();
        resolve(readFromDb());
      } catch (error) {
        db.close();
        reject(error);
      }
    };
    transaction.onerror = transaction.onabort = () => { db.close(); reject(transaction.error); };
  })).then(records => records);
}

export const putQsos = (records: readonly QsoRecord[]) => writeAll(records);
export const deleteQso = (id: string) => writeAll([], id);
