export const galleryPort = 3218;
export const galleryOrigin = 'http://127.0.0.1:' + galleryPort;

/** Next dev refreshes the gallery when another route compiles. */
export function isGalleryHotUpdate(url: string) {
  const { origin, pathname } = new URL(url);
  return origin === galleryOrigin && pathname.startsWith('/_next/static/webpack/') &&
    pathname.endsWith('.hot-update.json');
}
