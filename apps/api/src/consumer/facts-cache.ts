/** Process-local cache for deterministic facts. Concurrent misses share a computation. */
export function factsCache<T>(capacity: number) {
  const entries = new Map<string, Promise<T>>();
  return function get(key: unknown[], compute: () => T | Promise<T>): Promise<T> {
    const id = JSON.stringify(key);
    const hit = entries.get(id);
    if (hit) {
      entries.delete(id);
      entries.set(id, hit);
      return hit;
    }
    const pending = Promise.resolve().then(compute).catch(error => {
      if (entries.get(id) === pending) entries.delete(id);
      throw error;
    });
    entries.set(id, pending);
    if (entries.size > capacity) entries.delete(entries.keys().next().value!);
    return pending;
  };
}
