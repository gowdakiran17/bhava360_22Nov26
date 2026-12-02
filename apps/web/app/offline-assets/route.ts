import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { catalogues } from '@bhava360/i18n';

// Installation requests only this public dictionary and build asset names.
// Personal pages and their HTML never enter CacheStorage.
export const dynamic = 'force-dynamic';
export async function GET() {
  const root = path.join(process.cwd(), '.next', 'static');
  const media = await readdir(path.join(root, 'media'));
  const styles = await readdir(path.join(root, 'css')).catch(
    () => [] as string[],
  );
  const icons = (
    await readdir(path.join(process.cwd(), 'public', 'icons')).catch(
      () => [] as string[],
    )
  )
    .filter((name) => /^app_icon_(?:180|192|512|maskable_512)\.png$/.test(name))
    .map((name) => '/icons/' + name);
  const copy = Object.fromEntries(
    Object.entries(catalogues).map(([lang, c]) => [
      lang,
      {
        title: c.offlineTitle,
        body: c.offlineBody,
        home: c.navHome,
        brand: process.env.APP_DISPLAY_NAME || c.appName,
      },
    ]),
  );
  return Response.json({
    copy,
    icons: [...icons, '/favicon.ico'],
    fonts: media
      .filter((name) => name.endsWith('.woff2'))
      .map((name) => '/_next/static/media/' + name),
    styles: styles
      .filter((name) => name.endsWith('.css'))
      .map((name) => '/_next/static/css/' + name),
  });
}
