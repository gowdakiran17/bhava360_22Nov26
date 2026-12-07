import { catalogue } from '@bhava360/i18n';
import { requestLocale } from '../lib/request-locale';
import { StateLink, StateMessage } from './global-states';

export default async function NotFound() {
  const locale = await requestLocale();
  const c = catalogue(locale);
  return <main className="state-fullpage" lang={locale}>
    <StateMessage icon="compass" title={c.stateNotFoundTitle} body={c.stateNotFoundBody}>
      <StateLink href={`/?lang=${locale}`}>{c.screenErrorHome}</StateLink>
    </StateMessage>
  </main>;
}
