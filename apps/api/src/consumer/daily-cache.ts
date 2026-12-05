/** Cache serialized public projections within a fixed byte budget. */
export function dailyCache(maxBytes: number, maxEntries = 128) {
  const entries = new Map<string, { body: string; bytes: number; expiresAt: number }>();
  const pending = new Map<string, Promise<string>>();
  let bytes = 0;
  return async (key: string, build: () => Promise<Response>, expiresAt = Infinity) => {
    const hit = entries.get(key);
    if (hit) {
      entries.delete(key);
      if (Date.now() < hit.expiresAt) {
        entries.set(key, hit);
        return hit.body;
      }
      bytes -= hit.bytes;
    }
    const running = pending.get(key);
    if (running) return running;
    const result = Promise.resolve().then(async () => {
      const response = await build();
      if (!response.ok) throw new Error('Expected a successful consumer projection');
      const body = await response.text();
      const size = Buffer.byteLength(body) + Buffer.byteLength(key);
      if (Date.now() < expiresAt && size <= maxBytes && maxEntries > 0) {
        entries.set(key, { body, bytes: size, expiresAt });
        bytes += size;
        for (const [oldest, entry] of entries) {
          if (bytes <= maxBytes && entries.size <= maxEntries) break;
          bytes -= entry.bytes;
          entries.delete(oldest);
        }
      }
      return body;
    }).finally(() => pending.delete(key));
    pending.set(key, result);
    return result;
  };
}
