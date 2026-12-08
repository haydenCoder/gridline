import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerAppServiceWorker } from './pwa';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

void registerAppServiceWorker({ isProduction: import.meta.env.PROD, serviceWorker: navigator.serviceWorker, scriptURL: './sw.js' });
