import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { catalogues } from '@bhava360/i18n';
import { GET } from './route';

it('serves the public manifest and localized copy without .next/static', async () => {
  const root = await mkdtemp(join(tmpdir(), 'offline-assets-'));
  const assets = {
    icons: ['/icons/app_icon_180.png', '/favicon.ico'],
    fonts: ['/_next/static/media/offline.woff2'],
    styles: ['/_next/static/css/offline.css'],
  };
  const cwd = vi.spyOn(process, 'cwd').mockReturnValue(root);
  try {
    await writeFile(
      join(root, 'offline-assets.generated.json'),
      JSON.stringify(assets),
    );
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(await response.json()).toEqual({
      copy: Object.fromEntries(
        Object.entries(catalogues).map(([lang, c]) => [
          lang,
          {
            title: c.stateOfflineTitle,
            body: c.stateOfflineEmpty,
            home: c.homeLiveRetry,
            brand: process.env.APP_DISPLAY_NAME || c.appName,
          },
        ]),
      ),
      ...assets,
    });
  } finally {
    cwd.mockRestore();
    await rm(root, { recursive: true, force: true });
  }
});
