import { NextResponse, type NextRequest } from 'next/server';
import { resolvePageLocale } from './lib/locale';
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(
    'x-bhava-locale',
    resolvePageLocale(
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
  // Leave route handlers and static assets to Next.js.
  matcher: ['/((?!consumer(?:/|$)|health$|offline-assets$|_next/|.*\\.[^/]+$).*)'],
};
