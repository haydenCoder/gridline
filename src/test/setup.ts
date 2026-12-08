import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { beforeEach, afterEach } from 'vitest';
import 'fake-indexeddb/auto';

beforeEach(async () => {
  await new Promise<void>((resolve) => {
    const request = indexedDB.deleteDatabase('gridline');
    request.onsuccess = request.onerror = request.onblocked = () => resolve();
  });
});

afterEach(cleanup);
