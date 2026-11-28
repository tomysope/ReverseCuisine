/** Cache mémoire + localStorage avec expiration, tolérant aux erreurs de stockage. */
const memory = new Map<string, unknown>();
const PREFIX = "rc.cache.";

export function cacheGet<T>(key: string, maxAgeDays: number): T | undefined {
  if (memory.has(key)) return memory.get(key) as T;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return undefined;
    const { at, data } = JSON.parse(raw) as { at: number; data: T };
    if (Date.now() - at > maxAgeDays * 864e5) return undefined;
    memory.set(key, data);
    return data;
  } catch {
    return undefined;
  }
}

export function cacheSet(key: string, data: unknown) {
  memory.set(key, data);
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // quota plein ou stockage désactivé : le cache mémoire suffit
  }
}
