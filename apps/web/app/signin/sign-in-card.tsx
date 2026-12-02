import { catalogue, type Locale } from '@bhava360/i18n';
import { Card } from '@bhava360/ui';
import './sign-in-card.css';

export function SignInCard({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  return (
    <Card title={c.loginToSeeDay}>
      <a className="login-card-link" href={'/signin?lang=' + locale}>
        {c.signIn}
      </a>
    </Card>
  );
}
