import { Platform } from 'react-native';

/**
 * What this browser tab has open. sessionStorage survives a reload and is
 * not shared between tabs. Does nothing on native.
 */
const storage = () => (Platform.OS === 'web' ? window.sessionStorage : null);

export function readTabSession(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeTabSession(key: string, value: string | null): void {
  try {
    // Removed first, so a failed write can't leave an outdated value behind.
    storage()?.removeItem(key);
    if (value !== null) storage()?.setItem(key, value);
  } catch {
    // Full or blocked storage: better silent than a crash.
  }
}
