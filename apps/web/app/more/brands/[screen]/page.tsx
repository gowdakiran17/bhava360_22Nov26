import { notFound } from 'next/navigation';
import { requestLocale } from '../../../../lib/request-locale';
import { Brands } from '../brands';

export default async function BrandScreenPage({
  params,
}: {
  params: Promise<{ screen: string }>;
}) {
  const { screen } = await params;
  if (screen !== 'cars' && screen !== 'mobiles' && screen !== 'toyota' && screen !== 'hyundai') {
    notFound();
  }
  return <Brands screen={screen} locale={await requestLocale()} />;
}
