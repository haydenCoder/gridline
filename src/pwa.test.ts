import { describe, expect, it, vi } from 'vitest';
import { registerAppServiceWorker } from './pwa';

describe('offline application shell', () => {
  it('registers /sw.js in production when the browser supports service workers', async () => {
    const register = vi.fn((_script: string) => Promise.resolve());
    await expect(registerAppServiceWorker({ isProduction: true, serviceWorker: { register } })).resolves.toBe(true);
    expect(register).toHaveBeenCalledWith('/sw.js');
  });

  it('supports a relative service-worker script for repository-subpath hosting', async () => {
    const register = vi.fn((_script: string) => Promise.resolve());
    await registerAppServiceWorker({ isProduction: true, serviceWorker: { register }, scriptURL: './sw.js' });
    expect(register).toHaveBeenCalledWith('./sw.js');
  });

  it('does not register in development or unsupported browsers', async () => {
    const register = vi.fn((_script: string) => Promise.resolve());
    await expect(registerAppServiceWorker({ isProduction: false, serviceWorker: { register } })).resolves.toBe(false);
    await expect(registerAppServiceWorker({ isProduction: true })).resolves.toBe(false);
    expect(register).not.toHaveBeenCalled();
  });
});
