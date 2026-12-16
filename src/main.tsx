import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { reloadForNewVersion } from './components/RouteError';

// Vite fires this when a lazily loaded file from an older deploy is gone: reload to the new version.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewVersion()) event.preventDefault();
});

// Drop the static SEO fallbacks from index.html; pages render their own tags via <Seo />.
document.querySelectorAll('head [data-static]').forEach((el) => el.remove());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
