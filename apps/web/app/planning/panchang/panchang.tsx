'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { asha, profiles, sampleDisplay } from './sample';
import { PanchangView } from './view';

export function Panchang({ locale, keepLocale, initialProfile = asha.id }: {
  locale: Locale;
  keepLocale?: boolean;
  initialProfile?: string;
}) {
  const [active, select] = useState(initialProfile);
  const display = active === asha.id ? sampleDisplay(catalogue(locale), locale) : null;
  return <PanchangView locale={locale} keepLocale={keepLocale} display={display}
    profiles={profiles} active={active} select={select} sample />;
}
