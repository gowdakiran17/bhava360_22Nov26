import { LegalRoute, type LegalRouteProps } from '../legal/legal-route';

export default function Page({ searchParams }: LegalRouteProps) {
  return <LegalRoute name="terms" searchParams={searchParams} />;
}
