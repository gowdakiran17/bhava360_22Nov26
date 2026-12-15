'use client';

import { useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card } from '@bhava360/ui';
import { savedConsumer } from '../../lib/consumer-device';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { StateMessage } from '../global-states';
import { offlinePanchang } from './display';

export function Offline({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [saved, setSaved] = useState<PanchangDTO>();
  useEffect(() => setSaved(savedConsumer<PanchangDTO>('panchang', locale)), [locale]);
  const model = offlinePanchang(saved, locale);
  return <div className="shell-content">
    <StateMessage icon="globe" title={c.stateOfflineTitle} body={model ? c.stateOfflineBody : c.stateOfflineEmpty}>
      <Button onClick={() => location.assign('/?lang=' + locale)}>{c.homeLiveRetry}</Button>
    </StateMessage>
    {model && <Card title={c.stateSavedDate.replace('{date}', () => model.date).replace('{city}', () => model.city)}>
      <dl className="state-offline-rows">
        <div><dt>{c.stateSun}</dt><dd>{model.sun ?? c.homeV15Unavailable}</dd></div>
        <div><dt>{c.homeTithi}</dt><dd>{model.tithi}</dd></div>
        <div><dt>{c.panRahu}</dt><dd>{model.rahu ?? c.homeV15Unavailable}</dd></div>
      </dl>
    </Card>}
  </div>;
}
