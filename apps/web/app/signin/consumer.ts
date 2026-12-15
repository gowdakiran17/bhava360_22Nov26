import { consumerFetch } from '../../lib/consumer-fetch';
import type { Locale } from '@bhava360/i18n';

export class ConsumerError extends Error {
  constructor(
    readonly status: number,
    readonly key?: string,
    message?: string,
    readonly retryAfterSeconds?: number,
    readonly remaining?: number,
  ) {
    super(message);
  }
}

export async function consumer<T>(
  locale: Locale,
  path: string,
  options: { signal?: AbortSignal; body?: object; refreshDevice?: boolean } = {},
): Promise<T> {
  const response = await consumerFetch(path, {
    cache: 'no-store',
    signal: options.signal,
    refreshDevice: options.refreshDevice,
    method: options.body ? 'POST' : 'GET',
    headers: {
      'accept-language': locale,
      ...(options.body && { 'content-type': 'application/json' }),
    },
    body: options.body && JSON.stringify(options.body),
  }, locale);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const wait = Number(response.headers.get('retry-after')) || data?.retry_after_seconds;
    throw new ConsumerError(response.status, data?.error, data?.message,
      Number.isSafeInteger(wait) && wait > 0 ? wait : undefined,
      Number.isSafeInteger(data?.remaining) ? data.remaining : undefined);
  }
  return data;
}
