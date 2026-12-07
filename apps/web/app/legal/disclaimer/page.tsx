import { LegalRoute, type LegalRouteProps } from '../legal-route';

export default function Page(props: LegalRouteProps) {
  return <LegalRoute name="disclaimer" {...props} />;
}
