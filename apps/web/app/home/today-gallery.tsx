'use client';

import { useState } from 'react';
import { AppBar, Hero, ProfileSwitcher } from '@bhava360/ui';
import { catalogue, type Locale } from '@bhava360/i18n';
import { useNotifications } from '../notifications/sheet';
import { onboardingLinks } from '../welcome/navigation';
import { profiles, sampleToday } from './sample';
import { HeroChips, TodaySections } from './today';
import './home.css';

export function TodayGallery({ locale, unknown, fullDay }: { locale: Locale; unknown: boolean; fullDay: boolean }) {
  const c = catalogue(locale);
  const notices = useNotifications(locale, null);
  const [profile, setProfile] = useState('Asha');
  const [switching, setSwitching] = useState(false);
  const model = profile === 'Asha' ? sampleToday(locale, unknown) : {};
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    weekday: locale === 'hi' ? 'long' : 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(new Date('2026-12-07T04:40:00Z'));
  const time = new Intl.DateTimeFormat(locale, { ...(locale === 'en' ? {} : { hourCycle: 'h23' as const }), hour: 'numeric', minute: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date('2026-12-07T04:40:00Z'));
  const city = { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' }[locale];
  return <div className="home-feed today-home">
    <div className="today-sample">{c.homeV13Sample}</div>
    <Hero bar={<AppBar profile={profile} initial={profile[0]} onProfile={() => setSwitching(true)}
      onAdd={() => window.location.assign(onboardingLinks(locale).add)} onBell={notices.onBell}
      addLabel={c.peopleAdd} bellLabel={c.settingsNotifications} />}
      greeting={<>{c.homeGreeting}, <em>{profile}</em></>}
      detail={<>{date} · {city} · {time}<HeroChips chips={model.chips} /></>}
      art={<span className="today-sun" aria-hidden="true" />} />
    <TodaySections locale={locale} model={model} sheetOpen={fullDay} />
    <footer>{c.footer}<br />{c.homeTimesPlace}</footer>
    <ProfileSwitcher open={switching} onClose={() => setSwitching(false)} locale={locale}
      profiles={profiles} selected={profile} onSelect={setProfile} />
    {notices.sheet}
  </div>;
}
