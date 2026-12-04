import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { isStaffScreen } from '../../lib/staff-client';
import { Portal } from '../portal';

export default async function Page({ params }: { params: Promise<{ screen?: string[] }> }) {
  const parts = (await params).screen ?? [];
  const gallery = parts[0] === 'design-gallery';
  const screen = (gallery ? parts.slice(1) : parts).join('/');
  if (screen !== '' && screen !== 'signin/otp' && screen !== 'brands' && !isStaffScreen(screen)) notFound();
  if (gallery) {
    if (process.env.APP_ENV !== 'test') notFound();
    const fixtures = await import('../fixtures');
    return <Portal screen={screen} gallery={{ ...fixtures }} />;
  }
  const hasSession = (await cookies()).has('__Host-bhava-staff');
  return <Portal screen={screen} hasSession={hasSession} />;
}
