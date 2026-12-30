import { currentPosition, type Point } from './places';

export interface PhonePosition extends Point { accuracy_m: number | null }
const EVERY_MS = 15_000;

/**
 * Reads the phone's position again and again until the returned function is called.
 * A web page can do this only while it is open. The Android and iOS apps will replace this file with one that also works in the background.
 */
export function followPhone(onPosition: (p: PhonePosition) => Promise<unknown>, onError: (e: unknown) => void): () => void {
  let stopped = false, busy = false;
  let lock: WakeLockSentinel | null = null;
  const read = async () => {
    if (stopped || busy) return;
    busy = true;
    try { const p = await currentPosition(true); if (!stopped) await onPosition(p); } catch (e) { if (!stopped) onError(e); }
    busy = false;
  };
  // Keeps the screen on, because most phones stop web pages when the screen is off.
  const stayAwake = () => navigator.wakeLock?.request('screen').then((l) => { if (stopped) void l.release(); else lock = l; }, () => {});
  const onShow = () => { if (!document.hidden) { void stayAwake(); void read(); } };
  void stayAwake();
  void read();
  const timer = setInterval(read, EVERY_MS);
  document.addEventListener('visibilitychange', onShow);
  return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', onShow); void lock?.release().catch(() => {}); };
}
