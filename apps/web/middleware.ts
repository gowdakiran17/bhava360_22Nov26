import { NextResponse, type NextRequest } from 'next/server';
import { resolveLocale } from './lib/locale';
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(
    'x-bhava-locale',
    resolveLocale(
      request.nextUrl.searchParams.get('lang'),
      request.cookies.get('bhava-lang')?.value,
      headers.get('accept-language') || '',
    ),
  );
  if (
    request.nextUrl.pathname === '/offline' &&
    headers.get('accept') === 'application/json'
  ) {
    return NextResponse.rewrite(new URL('/offline-assets', request.url), {
      request: { headers },
    });
  }
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: [
    '/',
    '/chart',
    '/planning',
    '/ask',
    '/practices',
    '/more',
    '/notifications',
    '/offline',
    '/dev/gallery',
    '/dev/gallery/home',
    '/dev/gallery/ask',
    '/dev/gallery/chart',
    '/design-system',
  ],
};
