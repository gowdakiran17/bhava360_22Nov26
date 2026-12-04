'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Chart } from './chart';
import { profiles, sampleChart } from './sample';

export function SampleChart({
  locale,
  initialProfile = 'Asha',
}: {
  locale: Locale;
  initialProfile?: string;
}) {
  const c = catalogue(locale);
  const [active, select] = useState(initialProfile);
  const ready = active === 'Asha';
  return (
    <Chart
      locale={locale}
      view={{ state: ready ? 'ready' : 'empty', profiles, active }}
      data={ready ? sampleChart(c) : null}
      birth={ready ? c.chartBorn : undefined}
      convention={ready ? c.chartConvention : undefined}
      select={select}
    />
  );
}
