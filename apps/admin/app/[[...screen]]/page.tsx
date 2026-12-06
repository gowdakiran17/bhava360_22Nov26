import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { staffProxy } from '../../lib/staff-proxy';
import { Portal } from '../portal';

const routes = ['dashboard', 'users', 'inspector', 'ask', 'kb', 'kb/KB-214', 'brands', 'flags', 'audit'];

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
  return <Portal screen={screen} session={{ role, csrf }} />;
}
