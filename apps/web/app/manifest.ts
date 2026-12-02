import type { MetadataRoute } from 'next';
import { catalogue } from '@bhava360/i18n';
import { light } from '../lib/palette';
export default function manifest(): MetadataRoute.Manifest {
  const name = process.env.APP_DISPLAY_NAME || catalogue('en').appName;
  return {
    name,
    short_name: name,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: light.page,
    theme_color: light.accent,
    icons: [
      {
        src: '/icons/app_icon_192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/app_icon_512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/app_icon_maskable_512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
