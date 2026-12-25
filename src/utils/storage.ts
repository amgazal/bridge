const PREFIX = 'bridge';

export function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${PREFIX}.${key}`);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    // Corrupt or unreadable storage should never break the app.
    return fallback;
  }
}

/** Returns false when the browser refused, so the app can tell the student. */
export function writeStorage<T>(key: string, value: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(`${PREFIX}.${key}`, JSON.stringify(value));
    return true;
  } catch {
    // Storage is full, or blocked in a private window.
    return false;
  }
}

export function clearStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${PREFIX}.${key}`);
  } catch {
    /* no-op */
  }
}
