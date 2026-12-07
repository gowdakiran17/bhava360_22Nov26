import { consumerFetch } from '../../lib/consumer-fetch';
import type { Locale } from '@bhava360/i18n';

export class ConsumerError extends Error {
  constructor(
    readonly status: number,
    readonly key?: string,
    message?: string,
    readonly remaining?: number,
  ) {
    super(message);
  }
}

export async function consumer<T>(
  locale: Locale,
  path: string,
  options: { signal?: AbortSignal; body?: object } = {},
): Promise<T> {
  const response = await consumerFetch(path, {
    cache: 'no-store',
    signal: options.signal,
    method: options.body ? 'POST' : 'GET',
    headers: {
      'accept-language': locale,
      ...(options.body && { 'content-type': 'application/json' }),
    },
    body: options.body && JSON.stringify(options.body),
  }, locale);
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new ConsumerError(response.status, data?.error, data?.message,
      typeof data?.remaining === 'number' ? data.remaining : undefined);
  return data;
}
