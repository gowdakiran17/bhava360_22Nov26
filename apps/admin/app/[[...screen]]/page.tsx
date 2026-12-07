import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { staffProxy } from '../../lib/staff-proxy';
import { brandCatalogue } from '../../../api/src/consumer/brands-data';
import { carNakshatraName, resolveCarNakshatra } from '../../../api/src/consumer/brand-sounds';
import { Portal } from '../portal';
import { operationScreens } from '../operations-view';

const routes = ['dashboard', 'users', 'inspector', 'ask', 'kb', 'kb/KB-214', 'brands', 'flags', 'audit', ...operationScreens];

export default async function Page({ params }: { params: Promise<{ screen?: string[] }> }) {
  const screen = ((await params).screen ?? []).join('/');
  if (!screen) return <Portal screen="" />;
  if (screen === 'signin/otp') redirect('/');
  if (!routes.includes(screen)) notFound();

  const incoming = await headers();
  if (!incoming.get('cookie')?.split(/;\s*/).some(value => value.startsWith('__Host-bhava-staff=')))
    redirect('/');
  const reply = await staffProxy('/staff/dashboard', 'GET', incoming);
  const role = reply.headers.get('X-Staff-Role');
  const csrf = reply.headers.get('X-Staff-CSRF');
  await reply.body?.cancel();
  if (!reply.ok || !role || !csrf) redirect('/');
  const carTechnical = screen === 'brands' && (role === 'owner' || role === 'admin')
    ? brandCatalogue.cars.flatMap(({ row }) => {
        const origin = resolveCarNakshatra(row);
        return origin ? [{ name: row[0], slug: row[2]!, nakshatra: carNakshatraName(origin.star, 'en'), pada: origin.pada }] : [];
      })
    : undefined;
  return <Portal screen={screen} session={{ role, csrf }} carTechnical={carTechnical} />;
}
