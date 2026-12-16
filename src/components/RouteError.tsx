import { useRouteError } from 'react-router-dom';

const CHUNK_ERROR = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Loading chunk|ChunkLoadError/i;
const RELOAD_KEY = 'mobelea.chunkReloadAt';

/** After a new deploy, an open tab may request code files that no longer exist. Reload once to get the new version. */
export function reloadForNewVersion(): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 15_000) return false; // already tried: avoid a reload loop
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
}

export function isChunkError(error: unknown): boolean {
  return CHUNK_ERROR.test(String((error as { message?: string })?.message ?? error));
}

export default function RouteError() {
  const error = useRouteError();
  if (isChunkError(error) && reloadForNewVersion()) return null;
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 560, margin: '15vh auto', padding: 24, textAlign: 'center', color: '#343434' }}>
      <h1 style={{ color: '#d9534f', fontSize: 22 }}>حدث خطأ / Something went wrong</h1>
      <p>من فضلك حدّث الصفحة. / Please reload the page.</p>
      <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#d9534f', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
        تحديث / Reload
      </button>
    </div>
  );
}
