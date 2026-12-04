'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { profiles } from '../../../chart/sample';
import { PlannerView } from '../../../planning/planner';
import { samplePlanner } from '../../../planning/sample';

export function SamplePlanner({
  locale,
  initialProfile = 'Asha',
}: {
  locale: Locale;
  initialProfile?: string;
}) {
  const [profile, select] = useState(initialProfile);
  const ready = profile === 'Asha';
  return (
    <PlannerView
      locale={locale}
      active={profile}
      profile={profile}
      profiles={profiles}
      data={ready ? samplePlanner(catalogue(locale), locale) : null}
      select={select}
      state={ready ? 'ready' : 'empty'}
      sample
    />
  );
}
