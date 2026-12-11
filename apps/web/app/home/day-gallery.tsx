'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, ProfileSwitcher, Sheet } from '@bhava360/ui';
import { useNotifications } from '../notifications/sheet';
import { onboardingLinks } from '../welcome/navigation';
import { profiles } from './sample';
import { DayView, type DayViewModel } from './day-view';
import { HomePicker } from './picker';
import { areaOptions, type Area, type HomeChoice } from './choice';
import { fill } from './chrome';
import { ReminderSet, ShareToday, TimingLocation, type ReminderLead } from './home-sheets';
import { NowTimes } from './now';
import { HomeStory } from './story';

export function DayGallery({ locale, models, state, initialArea, story }: {
  locale: Locale;
  models: Partial<Record<Area | 'general', DayViewModel>>;
  state?: string;
  story?: boolean;
  initialArea?: Area;
}) {
  const c = catalogue(locale);
  const notices = useNotifications(locale, null);
  const [overlay, setOverlay] = useState<'now' | 'change' | 'location' | 'share' | 'reminder' | undefined>(() => state === 'now' ? 'now' : undefined);
  const [lead, setLead] = useState<ReminderLead>(20);
  const close = () => setOverlay(undefined);
  const [name, setName] = useState('Asha');
  const [switching, setSwitching] = useState(false);
  const [firstRun, setFirstRun] = useState(state === 'picker');
  const [area, setArea] = useState(initialArea);
  const [choice, setChoice] = useState<HomeChoice>(() => ({
    areas: state === 'picker' ? ['work', 'family'] : initialArea ? [initialArea, 'money'] : [],
    topics: state === 'picker' ? ['Boss', 'Interview'] : [],
  }));
  const sample = models[area ?? 'general'];
  const model = name === 'Asha' && sample ? sample : { area };
  const date = new Date('2026-12-07T03:10:00Z');
  const display = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    dateStyle: 'full', timeZone: 'Asia/Kolkata',
  }).format(date);
  const formattedDay = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata',
  }).format(date);
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: 'numeric', timeZone: 'Asia/Kolkata' }).format(date);
  const galleryProfiles = profiles.map((profile, index) => ({
    ...profile,
    relation: [c.peopleSelf, c.peoplePartner, c.peopleSibling, c.peopleChild, c.peopleFriend][index],
    detail: index === 0
      ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { dateStyle: 'medium', timeZone: 'UTC' })
        .format(new Date('1999-01-20T12:00:00Z')) + ' · ' + c.meBengaluru
      : [undefined, c.meMysuru, c.homeFigDelhi, c.homeFigMumbai, c.homeFigChennai][index],
  }));
  const add = () => window.location.assign(onboardingLinks(locale).add);
  if (overlay === 'now') {
    return <NowTimes locale={locale} model={{ ...model.nowTimes,
      meta: [formattedDay, time, model.city].filter(Boolean).join(' · '),
    }} back={close} />;
  }
  return <div className="home-feed today-home v14-home" data-picker={firstRun || undefined}>
    {(!story || firstRun || area !== 'work') && <div className="today-sample">{c.homeV13Sample.replace('v13', 'v14')}</div>}
    {firstRun ? <HomePicker locale={locale} initial={choice} onSave={next => {
      setChoice(next);
      setArea(next.areas[0]);
      setFirstRun(false);
    }} /> : <>
      {story && area === 'work' ? <HomeStory locale={locale} name={name} area={area} areas={choice.areas}
        recent={profiles.filter(profile => profile.name !== name).slice(0, 2).map(profile => ({ ...profile, id: profile.name }))}
        onProfile={() => setSwitching(true)} onSwitch={setName} onAdd={add} onBell={notices.onBell}
        onArea={setArea} onChange={() => setOverlay('change')} onRemind={() => setOverlay('reminder')}
        onShare={() => setOverlay('share')} /> : <>
      <header className="v14-header">
        <h1 className="sr-only">{c.navHome}</h1>
        <div className="v14-bar" data-testid="AppBar">
          <button type="button" className="v14-profile" onClick={() => setSwitching(true)}>
            <b>{name[0]}</b> {name} <GlyphIcon name="down" size={14} />
          </button>
          {profiles.filter(profile => profile.name !== name).slice(0, 2).map(profile =>
            <button type="button" key={profile.id} className="v14-avatar" onClick={() => setName(profile.name)}
              aria-label={fill(c.homeV14SwitchTo, { name: profile.name })}>{profile.name[0]}</button>)}
          <button type="button" className="v14-add" onClick={add} aria-label={c.peopleAdd}><GlyphIcon name="plus" size={16} /></button>
          <button type="button" className="v14-bell" onClick={notices.onBell} aria-label={c.settingsNotifications}>
            <GlyphIcon name="bell" size={18} />
          </button>
        </div>
        <p><time dateTime={date.toISOString()} title={display}>{formattedDay}</time>
          {' · '}{model.city} · {time}{model.chips?.[0] && ' · 🌘 ' + model.chips[0]}</p>
        <div className="v14-area-chips" role="group" aria-label={c.homeV14ChipsAria}>
          {choice.areas.map(item => <button type="button" key={item} className="v14-chip" aria-pressed={area === item}
            onClick={() => setArea(item)}>{c[`homeV14Chip${areaOptions[item].label}`]}</button>)}
          <button type="button" className="v14-chip v14-change" onClick={() => setOverlay('change')}><span aria-hidden="true">✎ </span>{c.homeV14Change}</button>
        </div>
      </header>
      <DayView locale={locale} model={model} onChoose={() => setFirstRun(true)}
        onNow={() => setOverlay('now')} onLocation={() => setOverlay('location')}
        share={area ? () => setOverlay('share') : undefined}
        remind={area && model.day?.verdict ? {
          label: fill(c.homeV14RemindOn, {
            day: new Intl.DateTimeFormat(locale, { weekday: locale === 'kn' ? 'long' : 'short', timeZone: 'UTC' }).format(new Date('2026-12-09T12:00:00Z')),
            time: new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date('2026-12-09T03:30:00Z')),
          }),
          onClick: () => setOverlay('reminder'),
        } : undefined} />
      </>}
      <Sheet open={overlay === 'change'} title={c.homeFigChangeTitle} closeLabel={c.closeSheet} onClose={close}>
        {overlay === 'change' && <HomePicker editing locale={locale} initial={choice} onSave={next => {
          setChoice(next); setArea(next.areas[0]); close();
        }} />}
      </Sheet>
      <TimingLocation open={overlay === 'location'} close={close} locale={locale} city={model.city} />
      <ShareToday open={overlay === 'share'} close={close} locale={locale} heading={c.appName + ' · ' + formattedDay}
        line={model.day?.verdict} next={model.hold} onShare={close} />
      <ReminderSet open={overlay === 'reminder'} close={close} locale={locale} title={model.actions?.[0]?.title}
        when={formattedDay + ' · ' + time} window={model.times?.rows[0]?.time}
        lead={lead} setLead={setLead} save={close} remove={close} />
      {(!story || area !== 'work') && <footer>{c.footer}<br />{c.homeTimesPlace}</footer>}
      <ProfileSwitcher locale={locale} profiles={galleryProfiles} showDetails manageHref={'/more/me/family?lang=' + locale} selected={name} open={switching} onSelect={setName}
        onClose={() => setSwitching(false)} onAdd={add} addLabel={c.peopleAdd} />
      {notices.sheet}
    </>}
  </div>;
}
