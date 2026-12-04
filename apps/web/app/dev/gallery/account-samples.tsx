'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Me } from '../../more/me/me';
import { MoreHub } from '../../more/more';

const people = [
  { name: 'Asha', id: 'asha', relation: 'meYou', date: 'meAshaDate', time: 'meAshaTime', city: 'meBengaluru' },
  { name: 'Ravi', id: 'ravi', relation: 'mePartner', date: 'meRaviDate', time: 'meRaviTime', city: 'meMysuru' },
  { name: 'Meera', id: 'meera', relation: 'meSister', date: 'meMeeraDate', time: 'meMeeraTime', city: 'meHubballi' },
] as const;

const sample = {
  aboutProfile: 'asha',
  email: 'asha.sample@example.com',
  reminderDefaults: [true, true, true, false],
  savedCounts: [3, 2, null],
} as const;

function useSampleLanguage() {
  const router = useRouter();
  const query = useSearchParams();
  return (value: Locale) => {
    const next = new URLSearchParams(query);
    next.set('lang', value);
    router.replace('/dev/gallery?' + next);
  };
}

export function SampleMe({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const [active, select] = useState<string>(people[0].id);
  const changeLocale = useSampleLanguage();
  const profiles = people.map(({ id, name, relation, date, time, city }) => ({
    id, name, avatar: id,
    relation: c[relation],
    birth: c.meBorn.replace('{date}', c[date]).replace('{time}', c[time]).replace('{city}', c[city]),
    detail: c[relation] + ' · ' + c[date] + ', ' + c[time] + ' · ' + c[city],
  }));
  return <Me locale={locale} active={active} profiles={profiles} status="ready"
    select={select} retry={() => {}} changeLocale={changeLocale} sample={sample} />;
}

export function SampleMore({ locale }: { locale: Locale }) {
  const changeLocale = useSampleLanguage();
  return <MoreHub locale={locale} name={catalogue(locale).moreSampleName}
    avatarName={people[0].name} status="ready" retry={() => {}} changeLocale={changeLocale} />;
}
