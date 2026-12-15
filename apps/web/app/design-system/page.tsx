import { notFound } from 'next/navigation';
import GalleryPage from '../dev/gallery/page';
import { galleryEnabled } from '../dev/gallery/access';

export { metadata } from '../dev/gallery/page';
export const dynamic = 'force-dynamic';

export default async function Page(props: Parameters<typeof GalleryPage>[0]) {
  if (!galleryEnabled(process.env.APP_ENV)) notFound();
  return GalleryPage(props);
}
