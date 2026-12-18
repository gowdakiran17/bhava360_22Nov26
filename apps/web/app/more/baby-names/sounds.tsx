'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Chip } from '@bhava360/ui';
import { deviceEpoch } from '../../../lib/consumer-device';
import type { BabyNamesDTO } from '../../../../api/src/consumer/baby-names';
import { AccountStatus } from '../account-status';
import { useAccount } from '../account';
import { BirthForm } from '../me/birth-form';
import { ToolsShell, toolsHref, useToolsOffline } from '../tools-shell';

type SoundFeed = NonNullable<BabyNamesDTO['feed']>;
type Preview = Pick<BabyNamesDTO, 'feed'>;
type Filter = 'boy' | 'girl' | 'any';
const exampleFilters: Readonly<Record<string, Filter>> = { Varun: 'boy', Vasant: 'boy', Vasudha: 'girl', Vaani: 'girl' };
let preview: { epoch: string; locale: Locale; data: Preview } | undefined;

export function babySoundDisplay(feed: SoundFeed | null, locale: Locale, filter: Filter) {
  const c = catalogue(locale);
  const exact = feed?.exactSound;
  const choices = feed?.names?.filter(row => (exact ? row.exact : row.opening)
    && (filter === 'any' || row.gender === 'unisex' || (row.gender ?? exampleFilters[row.spelling]) === filter)) ?? [];
  return {
    heading: feed && exact && feed.pada ? c.toolsMoonSound.replace('{star}', feed.star)
      .replace('{pada}', c.namesPada.replace('{n}', new Intl.NumberFormat(locale).format(feed.pada)))
      .replace('{sound}', exact) : feed?.star,
    tradition: exact && c.toolsSoundTradition.replace('{sound}', exact),
    other: feed?.sounds?.filter(sound => sound !== exact) ?? [],
    choices: choices.map(row => ({ name: row.spelling, meaning: row.meanings[locale] })),
  };
}

export function BabyNamesInput({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const router = useRouter();
  const offline = useToolsOffline();
  const account = useAccount(locale);
  return <ToolsShell title={c.namesTitle} locale={locale} back="/more">
    <p>{c.toolsBabyIntro}</p>
    {account.status === 'ready' || account.status === 'empty' ? <section className="tools-result">
      <BirthForm locale={locale} preview={{
        endpoint: 'baby-names', offline,
        labels: { date: c.toolsBabyDate, time: c.toolsBabyTime, place: c.toolsBabyPlace, submit: c.toolsFindNameSounds },
        onResult(result) {
          preview = { epoch: deviceEpoch(), locale, data: result as Preview };
          router.push(toolsHref('/more/baby-names/profile?view=sounds', locale));
        },
      }} />
    </section> : <AccountStatus status={account.status} locale={locale} retry={account.refresh} />}
    <a href={toolsHref('/more/baby-names?view=saved', locale)}>{c.namesLiveChooseChild}</a>
  </ToolsShell>;
}

export function BabySounds({ locale, saved, fallback }: { locale: Locale; saved?: Preview; fallback?: React.ReactNode }) {
  const c = catalogue(locale);
  const [result, setResult] = useState<Preview>();
  const [filter, setFilter] = useState<Filter>('any');
  useEffect(() => {
    if (preview?.epoch === deviceEpoch() && preview.locale === locale) setResult(preview.data);
  }, [locale]);
  const data = result ?? saved;
  const display = babySoundDisplay(data?.feed ?? null, locale, filter);
  return <ToolsShell title={c.toolsNameSounds} locale={locale} back="/more/baby-names">
    <section className="tools-result tools-hero">
      <h2>{display.heading ?? c.readingMissing}</h2>
      {display.tradition && <p>{display.tradition}</p>}
      {data?.feed && !data.feed.exactSound && <p>{c.namesLiveUnknownTime}</p>}
    </section>
    {!data && fallback}
    <div className="more-language">
      {([['boy', c.namesBoy], ['girl', c.namesGirl], ['any', c.namesAny]] as const).map(([key, label]) =>
        <Chip key={key} selected={filter === key} onClick={() => setFilter(key)}>{label}</Chip>)}
    </div>
    <div className="more-support-card">
      {display.choices.length ? display.choices.map(({ name, meaning }) => <div className="more-support-row" key={name}>
        <span className="more-support-copy"><strong>{name}</strong><span className="more-description">{meaning ?? c.readingMissing}</span></span>
      </div>) : <p className="more-support-row">{c.dsEmpty}</p>}
    </div>
    {data?.feed && display.other.length > 0 && <p className="more-description">
      {c.namesLiveOtherSounds.replace('{star}', data.feed.star)}{' '}
      {new Intl.ListFormat(locale).format(display.other)}
    </p>}
  </ToolsShell>;
}
