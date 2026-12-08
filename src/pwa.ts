export function registerAppServiceWorker({
  isProduction,
  serviceWorker,
  scriptURL = '/sw.js',
}: {
  isProduction: boolean;
  serviceWorker?: { register: (scriptURL: string) => Promise<unknown> };
  scriptURL?: string;
}): Promise<boolean> {
  if (!isProduction || !serviceWorker) return Promise.resolve(false);
  return serviceWorker.register(scriptURL).then(() => true);
}
