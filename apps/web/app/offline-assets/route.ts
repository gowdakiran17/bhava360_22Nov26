import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { catalogues } from '@bhava360/i18n';

// Installation requests only this public dictionary and build asset names.
// Personal pages and their HTML never enter CacheStorage.
export const dynamic = 'force-dynamic';
export async function GET() {
  const manifest = await readFile(
    path.join(process.cwd(), 'offline-assets.generated.json'),
    'utf8',
  ).catch((error: NodeJS.ErrnoException) => {
    // next dev does not run the production manifest generator.
    if (error.code === 'ENOENT' && process.env.NODE_ENV === 'development')
      return null;
    throw error;
  });
  const assets = manifest
    ? (JSON.parse(manifest) as {
        icons: string[];
        fonts: string[];
        styles: string[];
      })
    : { icons: ['/favicon.ico'], fonts: [], styles: [] };
  const copy = Object.fromEntries(
    Object.entries(catalogues).map(([lang, c]) => [
      lang,
      {
        title: c.stateOfflineTitle,
        body: c.stateOfflineEmpty,
        home: c.homeLiveRetry,
        brand: process.env.APP_DISPLAY_NAME || c.appName,
      },
    ]),
  );
  return Response.json({ copy, ...assets });
}
