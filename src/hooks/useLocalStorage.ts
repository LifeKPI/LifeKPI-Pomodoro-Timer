import { useEffect, useRef, useState } from 'react';

/**
 * A small, safe localStorage-backed state hook.
 *
 * Everything this app stores stays on the visitor's own device: there is no
 * server, no account, and nothing is ever sent anywhere. Reads/writes are
 * wrapped in try/catch because localStorage can throw (private browsing,
 * disabled storage, quota errors) and the app must keep working either way.
 */
export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage failures (quota exceeded, private mode, etc.)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, value]);

  return [value, setValue] as const;
}
