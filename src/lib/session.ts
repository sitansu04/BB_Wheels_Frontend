/** The key of the signed-in session, kept in this browser. The backend stores only its hash. */
const NAME = 'bbw-session';
const CHANGED = 'bbw-session-changed';

export function sessionKey(): string | null {
  try { return window.localStorage.getItem(NAME); } catch { return null; }
}
export function setSessionKey(key: string | null) {
  try { if (key) window.localStorage.setItem(NAME, key); else window.localStorage.removeItem(NAME); } catch { /* storage is blocked, so the login lasts only as long as the page */ }
  window.dispatchEvent(new Event(CHANGED));
}
/** Also runs when someone logs in or out in another tab. */
export function onSessionChange(tell: () => void): () => void {
  const other = (e: StorageEvent) => { if (e.key === NAME || e.key === null) tell(); };
  window.addEventListener(CHANGED, tell);
  window.addEventListener('storage', other);
  return () => { window.removeEventListener(CHANGED, tell); window.removeEventListener('storage', other); };
}
