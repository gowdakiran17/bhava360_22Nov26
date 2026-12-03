import { notFound } from 'next/navigation';
import { Portal } from '../portal';

const routes = ['', 'signin/otp', 'dashboard', 'users', 'inspector', 'ask', 'kb', 'kb/KB-214', 'brands', 'flags', 'audit'];

export default async function Page({ params }: { params: Promise<{ screen?: string[] }> }) {
  const screen = ((await params).screen ?? []).join('/');
  if (!routes.includes(screen)) notFound();
  return <Portal screen={screen} />;
}
