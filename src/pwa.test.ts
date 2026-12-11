import { beforeEach, describe, expect, it, vi } from 'vitest';
import { registerAppServiceWorker } from './pwa';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolve } from 'node:path';

let workerSource = '';
beforeEach(() => { workerSource = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8'); });

function workerHarness() {
  const origin = 'https://haydencoder.github.io/gridline/';
  const records = new Map<string, Response>();
  const listeners = new Map<string, Function>();
  let online = true;
  let nextResponse: Response | undefined;
  const html = '<script type="module" src="./assets/runtime-generated.js"></script><link rel="stylesheet" href="./assets/runtime-generated.css">';
  const cache = {
    put: async (path: string, value: Response) => { records.set(new URL(path, origin).href, value.clone()); },
    addAll: async (paths: string[]) => { for (const path of paths) records.set(new URL(path, origin).href, new Response(path)); },
  };
  const context = {
    URL, Request, Response, console,
    self: { location: new URL(origin), registration: { scope: origin }, clients: { claim: async () => {} }, skipWaiting: async () => {}, addEventListener: (name: string, fn: Function) => listeners.set(name, fn) },
    caches: {
      open: async () => cache,
      keys: async () => ['gridline-shell-old', 'another-application'],
      delete: async () => true,
      match: async (path: RequestInfo | URL) => records.get(new URL(typeof path === 'string' ? path : path instanceof URL ? path.href : path.url, origin).href),
    },
    fetch: async () => {
      if (!online) throw new Error('Simulated offline network');
      if (nextResponse) { const response = nextResponse; nextResponse = undefined; return response; }
      return new Response(html, { headers: { 'Content-Type': 'text/html;charset=utf-8' } });
    },
  };
  vm.runInNewContext(workerSource, context);
  return {
    listeners,
    offline: () => { online = false; },
    respondNext: (response: Response) => { nextResponse = response; },
    async fireFetch(url: string, mode = 'cors') {
      const request = new Request(url);
      Object.defineProperty(request, 'mode', { value: mode });
      let response: Promise<Response> | undefined;
      listeners.get('fetch')?.({ request, respondWith: (result: Promise<Response>) => { response = result; } });
      return response;
    },
    async install() {
      let waiting: Promise<unknown> | undefined;
      listeners.get('install')?.({ waitUntil: (promise: Promise<unknown>) => { waiting = promise; } });
      expect(waiting).toBeDefined();
      await waiting;
      let activated: Promise<unknown> | undefined;
      listeners.get('activate')?.({ waitUntil: (promise: Promise<unknown>) => { activated = promise; } });
      expect(activated).toBeDefined();
      await activated;
    },
  };
}

describe('Gridline offline worker', () => {
  it('keeps the complete HTML application after a navigated SVG and a cold offline reload', async () => {
    const app = workerHarness();
    await app.install();
    app.respondNext(new Response('<svg xmlns="http://www.w3.org/2000/svg"><rect /></svg>', { headers: { 'Content-Type': 'image/svg+xml' } }));
    await app.fireFetch('https://haydencoder.github.io/gridline/gridline-icon.svg', 'navigate');
    app.offline();
    const response = await app.fireFetch('https://haydencoder.github.io/gridline/', 'navigate');
    expect(response?.headers.get('content-type')).toContain('text/html');
    expect(await response?.text()).toContain('runtime-generated.js');
  });
});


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
