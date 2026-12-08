let pendingRegistration: Promise<boolean> | undefined;

export function registerAppServiceWorker({
  isProduction,
  serviceWorker,
}: {
  isProduction: boolean;
  serviceWorker?: { register: (scriptURL: string) => Promise<unknown> };
}): Promise<boolean> {
  if (!isProduction || !serviceWorker) return Promise.resolve(false);
  pendingRegistration ??= serviceWorker.register('/sw.js').then(() => true);
  return pendingRegistration;
}
