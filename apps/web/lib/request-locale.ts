import { headers } from 'next/headers';
import { resolveLocale } from './locale';
export async function requestLocale() {
  return resolveLocale((await headers()).get('x-bhava-locale'));
}
