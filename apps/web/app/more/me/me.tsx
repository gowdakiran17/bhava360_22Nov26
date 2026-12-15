'use client';

import { localizedDateTime, timeRangeFormatter } from '../../../lib/time-range';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import {
  AIBadge,
  Avatar,
  BottomNav,
  Button,
  Chip,
  Diya,
  GlyphIcon,
  Sheet,
  useTheme,
  type GlyphName,
  type NavItem,
} from '@bhava360/ui';
import { AccountStatus } from '../account-status';
import type { AccountStatus as Status } from '../account';
import { MeMandala, MeOrb, MonitorIcon } from './illustrations';
import { removeSaved } from '../../saved/store';
import { savedHref, savedKinds, useMeDevice } from './data';
import { legalHref } from '../../legal/links';
import { BirthForm } from './birth-form';
import { SavedToast } from '../../global-states';
import type { MeLiveDetails } from './live';
import { profileLimit, type MeProfile } from './profile';

const reminderRows = [
  { label: 'meToday', detail: 'meTodayTime', icon: 'bell', tint: 'inner' },
  { label: 'meGoodTime', detail: 'meGoodTimeNext', icon: 'calday', tint: 'health' },
  { label: 'meWeekly', detail: 'meWeeklyTime', icon: 'sun', tint: 'work' },
  { label: 'meFestival', detail: 'meFestivalTime', icon: 'diya', tint: 'love' },
] as const;
const savedRows = [
  { label: 'meSavedAnswers', detail: 'meSavedLatest', icon: 'bookmark', tint: 'family', chevron: true },
  { label: 'meSavedDates', detail: 'meSavedDatesDetail', icon: 'calday', tint: 'health', chevron: true },
  { label: 'meReports', detail: 'meReportsSoon', icon: 'doc', tint: 'money', chevron: false },
] as const;

type Copy = ReturnType<typeof catalogue>;
type SheetKey =
  | 'dsSwitch'
  | 'meEditBirth'
  | 'meAddProfile'
  | (typeof savedRows)[number]['label']
  | 'meAccountDetails'
  | 'meDownload'
  | 'meDelete'
  | 'meLaneClear'
  | 'meSignOut';
type RowArt = {
  icon: GlyphName | 'diya';
  tint: 'family' | 'health' | 'money' | 'inner' | 'work' | 'love' | 'info' | 'lilac' | 'neutral';
};

const routes = { home: '/', chart: '/chart', planning: '/planning', ask: '/ask', more: '/more' };

function ProfileAvatar({ profile, size }: { profile: MeProfile; size: 'sm' | 'md' | 'xl' }) {
  return (
    <span className="me-avatar" data-profile={profile.avatar}>
      <Avatar name={profile.name} size={size} />
    </span>
  );
}

function Section({ title, aside, children, anchor }: { title: string; aside?: string; children: ReactNode; anchor?: string }) {
  const id = useId();
  return (
    <section id={anchor} className="me-section" aria-labelledby={id}>
      <div className="me-section-heading">
        <h2 id={id}>{title}</h2>
        {aside && <span>{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function RowContent({ icon, tint, title, detail }: RowArt & { title: string; detail: string }) {
  return (
    <>
      <span className="me-row-icon" data-tint={tint}>
        {icon === 'diya' ? <Diya /> : <GlyphIcon name={icon} size={19} />}
      </span>
      <span className="me-row-copy">
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </span>
    </>
  );
}

function ActionRow({
  badge, chevron = true, ...props
}: RowArt & {
  title: string;
  detail: string;
  badge?: ReactNode;
  chevron?: boolean;
} & ({ onClick: () => void; href?: never } | { href: string; onClick?: never })) {
  const { href, onClick, ...content } = props;
  const children = (
    <>
      <RowContent {...content} />
      {badge != null && <span className="me-count">{badge}</span>}
      {chevron && <GlyphIcon name="chev" size={17} />}
    </>
  );
  return href
    ? <a className="me-row me-row-link" href={href}>{children}</a>
    : <button type="button" className="me-row" onClick={onClick}>{children}</button>;
}

function SwitchRow({
  on, onChange, disabled, ...content
}: RowArt & { title: string; detail: string; on: boolean; onChange: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="me-row" role="switch" aria-checked={on}
      disabled={disabled}
      aria-label={content.title} onClick={onChange}>
      <RowContent {...content} />
      <span className="me-switch" aria-hidden="true" />
    </button>
  );
}

function Segments<T extends string>({
  label, value, onChange, options,
}: {
  label: string;
  value: T;
  onChange: (key: T) => void;
  options: readonly { key: T; label: string; icon?: ReactNode; lang?: Locale }[];
}) {
  const name = useId();
  return (
    <div className="segments me-segments" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label key={option.key} lang={option.lang}>
          <input type="radio" name={name} checked={value === option.key}
            onChange={() => onChange(option.key)} />
          <span>{option.icon}{option.label}</span>
        </label>
      ))}
    </div>
  );
}

function ConsentNote({ children }: { children: ReactNode }) {
  return (
    <p className="me-consent">
      <GlyphIcon name="info" size={16} />
      <span>{children}</span>
    </p>
  );
}

function ProfileOptions({
  c, profiles, selected, onSelect, onAdd, addDetail, namesLang,
}: {
  c: Copy;
  profiles: readonly MeProfile[];
  selected: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  addDetail: string;
  namesLang?: Locale;
}) {
  return (
    <>
      <p className="me-sheet-intro">{c.meSwitchIntro}</p>
      <div className="me-sheet-options">
        {profiles.map((profile) => (
          <button type="button" key={profile.id}
            aria-pressed={profile.id === selected} onClick={() => onSelect(profile.id)}>
            <ProfileAvatar profile={profile} size="md" />
            <span className="me-row-copy">
              <strong lang={namesLang}>{profile.name}</strong>
              <span>{profile.detail}</span>
            </span>
            <span className="me-radio" aria-hidden="true">
              {profile.id === selected && <GlyphIcon name="check2" size={17} />}
            </span>
          </button>
        ))}
        <button type="button" className="me-add-option" onClick={onAdd}>
          <span className="me-plus"><GlyphIcon name="plus" size={19} /></span>
          <span className="me-row-copy">
            <strong>{c.meAddProfile}</strong>
            <span>{addDetail}</span>
          </span>
        </button>
      </div>
      <ConsentNote>{c.meSwitchConsent}</ConsentNote>
    </>
  );
}

type Sample = {
  aboutProfile: string;
  email: string;
  reminderDefaults: readonly boolean[];
  savedCounts: readonly (number | null)[];
};

export function Me({
  locale, profiles, active, status, retry, select, changeLocale, signOut, sample, live, pendingLocale,
}: {
  locale: Locale;
  profiles: readonly MeProfile[];
  active: string | null;
  status: Status;
  retry: () => void;
  select: (id: string) => void;
  changeLocale: (value: Locale) => void;
  pendingLocale?: Locale;
  signOut?: () => void;
  sample?: Sample;
  live?: MeLiveDetails;
}) {
  const c = catalogue(locale);
  const hasLanguageQuery = useSearchParams().has('lang');
  const { choice, choose } = useTheme();
  const profile = profiles.find(({ id }) => id === active);
  const [sheet, setSheet] = useState<SheetKey>();
  const [birthSavedAt, setBirthSavedAt] = useState(0);
  useEffect(() => {
    if (!birthSavedAt) return;
    const timeout = window.setTimeout(() => setBirthSavedAt(0), 4500);
    return () => window.clearTimeout(timeout);
  }, [birthSavedAt]);
  const [reminders, setReminders] = useState(() => sample?.reminderDefaults ?? []);
  const [consent, setConsent] = useState(false);
  const device = useMeDevice(sample ? null : active);
  const [opened, setOpened] = useState<string>();
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState(false);
  const savedKind = savedKinds[savedRows.findIndex(row => row.label === sheet)];
  const saved = savedKind && device.saved?.[savedKind];
  const savedHelp = { answer: c.meSavedAnswersHelp, date: c.meSavedDatesHelp, report: c.meSavedReportsHelp };
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  function open(key?: SheetKey) {
    setOpened(undefined);
    setActionError(false);
    setSheet(key);
  }
  async function act(action?: () => void | Promise<void>) {
    if (!action || pending) return;
    setPending(true);
    setActionError(false);
    try {
      await action();
    } catch {
      setActionError(true);
    } finally {
      setPending(false);
    }
  }
  const about = Boolean(sample && profile?.id === sample.aboutProfile);
  const placesLeft = Math.max(0, profileLimit - profiles.length);
  const switching = sheet === 'dsSwitch';
  const unavailable = status === 'loading' || status === 'error' || status === 'signed-out';

  const hrefs = { ...routes };
  if (hasLanguageQuery) {
    for (const key of Object.keys(hrefs) as NavItem[]) hrefs[key] += '?lang=' + locale;
  }

  function switchProfile() {
    window.scrollTo(0, 0);
    setSheet('dsSwitch');
  }

  function selectProfile(id: string) {
    select(id);
    setSheet(undefined);
    requestAnimationFrame(() => window.scrollTo(0, 0));
  }

  function addProfile() {
    if (sample || !placesLeft) setSheet('meAddProfile');
    else window.location.assign('/more/me/family' + (hasLanguageQuery ? '?lang=' + locale : ''));
  }

  return (
    <main className="phone-shell me-shell" lang={locale}>
      <header className="me-header">
        <a href={hrefs.more} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
        <h1>{c.meTitle}</h1>
        <a href={hrefs.ask} aria-label={c.meAsk}><MeOrb /></a>
      </header>
      <div className="me-content">
        {unavailable ? (
          <section className="me-card me-hero">
            <MeMandala />
            <AccountStatus status={status} locale={locale} retry={retry} />
          </section>
        ) : <>
        <section className="me-card me-hero" aria-labelledby="me-profile-name">
          <MeMandala />
          {profile && <ProfileAvatar profile={profile} size="xl" />}
          <h2 id="me-profile-name" lang={sample ? 'en' : undefined}>{profile?.name ?? (sample ? c.devGalleryProfile : c.addProfile)}</h2>
          {profile && <p>{profile.birth}</p>}
          <AccountStatus status={status} locale={locale} retry={retry} />
          <div className="me-chips">
            {about ? (
              <>
                <Chip>{c.meTaurusRising}</Chip>
                <Chip>{c.meAquariusMoon}</Chip>
                <Chip>{c.meShatabhishaStar}</Chip>
              </>
            ) : [live?.rising, live?.moon, live?.star].filter(Boolean).map((label, index) => <Chip key={index}>{label}</Chip>)}
          </div>
          {(sample || live?.raw) && <Button className="me-outline" onClick={() => open('meEditBirth')}>
            <GlyphIcon name="edit" size={18} />{c.meEditBirth}
          </Button>}
        </section>

        <section className="me-card me-about" aria-labelledby="me-about-title">
          <header>
            <MeOrb />
            <h2 id="me-about-title">{c.meAbout}</h2>
            {(about || live?.ai && live.reading) && <AIBadge label={c.aiBadge} />}
          </header>
          {(about || live?.reading) && <p>{about ? c.meAboutReading : live?.reading}</p>}
          {!profile && <p>{c.addProfile}</p>}
          <dl className="me-stats">
            {[
              [c.meRising, about ? c.meTaurus : live?.rising, about ? c.meRisingDetail : undefined],
              [c.meMoonStar, about ? c.meShatabhisha : live?.star, about ? c.meMoonDetail : undefined],
              [c.mePeriod, about ? c.meJupiterMars : live?.period, about ? c.mePeriodUntil : live?.until && c.homeUntil.replace('{date}', live.until)],
              ...(!sample && profile?.birth ? [[c.meLaneBirth, profile.birth]] : []),
            ].filter(([, value]) => value).map(([label, value, detail]) => (
              <div key={label} className={label === c.meLaneBirth ? 'me-birth-details' : undefined}>
                <dt>{label}</dt>
                <dd><strong>{value}</strong>
                  {detail && <span>{detail}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <Section title={c.meProfiles} aside={sample ? c.meProfileCount
          : status === 'ready' || status === 'empty' ? c.meLiveProfileCount.replace('{n}', String(profiles.length))
          : undefined}>
          <div className="me-card me-profiles">
            <div className="me-profile-list">
              {profiles.map((person) => (
                <button type="button" key={person.id} aria-pressed={person.id === active}
                  onClick={() => selectProfile(person.id)}>
                  <ProfileAvatar profile={person} size="md" />
                  <strong lang={sample ? 'en' : undefined}>{person.name}</strong>
                  <small>{person.relation}</small>
                </button>
              ))}
              <button type="button" onClick={addProfile} disabled={status !== 'ready' && status !== 'empty'}>
                <span className="me-plus"><GlyphIcon name="plus" size={20} /></span>
                <strong>{c.meAdd}</strong>
                <small>{c.meFamily}</small>
              </button>
            </div>
            <Button className="me-outline" onClick={switchProfile} disabled={!profiles.length}>
              <GlyphIcon name="swap" size={16} />{c.dsSwitch}
            </Button>
          </div>
        </Section>

        <Section title={c.meSaved}>
          <div className="me-card me-rows">
            {savedRows.map((item, index) => (
              <ActionRow key={item.label} title={c[item.label]} detail={sample ? c[item.detail] : ''}
                icon={item.icon} tint={item.tint} badge={sample ? sample.savedCounts[index] ?? c.meSoon : device.saved && number(device.saved[savedKinds[index]].length)}
                chevron={sample ? item.chevron : true} onClick={() => open(item.label)} />
            ))}
          </div>
        </Section>

        <Section title={c.meReminders} anchor="me-reminders">
          <div className="me-card me-rows">
            {reminderRows.map((item, index) => (
              <SwitchRow key={item.label} title={c[item.label]} detail={sample ? c[item.detail] : ''}
                icon={item.icon} tint={item.tint} on={(sample ? reminders[index] : device.reminders?.[index]) ?? false}
                onChange={() => sample
                  ? setReminders((values) => values.map((value, position) => position === index ? !value : value))
                  : device.toggle(index)}
                disabled={!sample && !active} />
            ))}
            {!sample && <ConsentNote>{c.meLaneReminders}</ConsentNote>}
          </div>
        </Section>

        <Section title={c.settingsLanguage}>
          <Segments label={c.settingsLanguage} value={pendingLocale ?? locale} onChange={changeLocale}
            options={[
              { key: 'en', lang: 'en', label: catalogue('en').english },
              { key: 'kn', lang: 'kn', label: catalogue('kn').kannada },
              { key: 'hi', lang: 'hi', label: c.meHindi },
            ]} />
          {pendingLocale && <p role="status">{c.changingLanguage}</p>}
        </Section>

        <Section title={c.meTheme}>
          <Segments label={c.meTheme} value={choice} onChange={choose}
            options={[
              { key: 'light', label: c.themeLight, icon: <GlyphIcon name="sun" size={16} /> },
              { key: 'dark', label: c.themeDark, icon: <GlyphIcon name="moon" size={16} /> },
              { key: 'system', label: c.themeSystem, icon: <MonitorIcon /> },
            ]} />
        </Section>

        {(sample || live?.usage) && <Section title={c.meQuestions}>
          <div className="me-card me-row me-questions">
            <span className="me-dots" aria-hidden="true">{sample && <><i /><i /><i /><i /><i /></>}</span>
            <span className="me-row-copy">
              <strong>{sample ? c.meQuestionCount : live?.usage && c.meLaneQuestions
                .replace('{used}', number(live.usage.used)).replace('{limit}', number(live.usage.limit))}</strong>
              {sample && <span>{c.meQuestionReset}</span>}
            </span>
          </div>
        </Section>}

        <Section title={c.mePrivacy}>
          <div className="me-card me-rows">
            <ActionRow title={c['legal.privacy']} detail="" icon="shield" tint="info"
              href={legalHref('privacy', locale, 'settings')} />
            <ActionRow title={c['legal.terms']} detail="" icon="doc" tint="lilac"
              href={legalHref('terms', locale, 'settings')} />
            {(sample || live) && <ActionRow title={c.meDownload} detail={sample ? c.meDownloadDetail : ''} icon="download" tint="info"
              onClick={() => open('meDownload')} />}
            {(sample || live?.toggleConsent) && <SwitchRow title={sample ? c.meImprove : c.meLaneImprove}
              detail={(sample ? consent : live?.consent) ? c.meImproveOn : c.meImproveOff}
              icon="shield" tint="health" on={(sample ? consent : live?.consent) ?? false}
              onChange={() => sample ? setConsent(value => !value) : void act(live?.toggleConsent)} disabled={pending} />}
            <ActionRow title={sample ? c.meDelete : c.meLaneClear} detail={sample ? c.meDeleteDetail : c.meLaneClearDetail} icon="erase" tint="lilac"
              onClick={() => open(sample ? 'meDelete' : 'meLaneClear')} />
            {actionError && !sheet && <p role="alert">{c.meLaneRetry}</p>}
            <ConsentNote>{c.mePrivacyConsent}</ConsentNote>
          </div>
        </Section>

        <footer className="me-footer">
          {!sample && <a href={'/more/me?view=settings&lang=' + locale}>{accountPremiumCopy[locale]['me.title']}</a>}
          <Button className="me-outline" onClick={signOut ?? (() => setSheet('meSignOut'))}>
            <GlyphIcon name="out" size={17} />{c.meSignOut}
          </Button>
          <p>{sample ? c.meSignedIn.replace('{email}', sample.email) : (
            <a href="#me-account-details" onClick={(event) => { event.preventDefault(); open('meAccountDetails'); }}>
              {c.meAccountDetails}
            </a>
          )}</p>
          <p>{c.footer}</p>
        </footer>
        </>}
      </div>
      <BottomNav floating active="more" hrefs={hrefs} label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
      <div className={switching ? 'me-switcher' : undefined}>
        <Sheet open={!!sheet && !unavailable} title={sheet === 'meEditBirth' && live?.raw ? c.stateEdit.replace('{name}', () => live.raw!.display_name) : sheet ? c[sheet] : ''} closeLabel={c.closeSheet}
          onClose={() => open()}>
          {switching ? (
            <ProfileOptions c={c} profiles={profiles} selected={active} onSelect={selectProfile}
              onAdd={addProfile} namesLang={sample ? 'en' : undefined} addDetail={sample ? c.meAddDetail
                : placesLeft === 1 ? c.meLiveOnePlace
                : c.meLivePlaces.replace('{n}', String(placesLeft))} />
          ) : sheet === 'meDownload' ? <p role="status">{c.meDownloadPendingAvailability}</p>
          : sample && !savedKind ? <p>{c.meLaneSavedEmpty}</p>
          : sheet === 'meAddProfile' ? <p>{c.profileCap}</p>
          : sheet === 'meEditBirth' && live?.raw ? <BirthForm key={live.raw.id} profile={live.raw} locale={locale} savedCity={live.city}
              onSave={() => { setBirthSavedAt(Date.now()); open(); retry(); }} />
          : sheet === 'meAccountDetails' ? (
            <>
              {live?.session?.method === 'otp' && <p>{c.meLaneSignIn}</p>}
              {live?.session?.expires ? <p>{c.meLaneExpiry.replace('{date}', localizedDateTime(locale, {
                dateStyle: 'medium', timeStyle: 'short',
              })(new Date(live.session.expires)))}</p> : <p>{c.meLaneRetry}</p>}
            </>
          )
          : sheet === 'meLaneClear' ? (
            <><p>{c.meLaneClearDetail}</p><Button disabled={pending} onClick={() => void act(live?.clear)}>{c.meLaneClear}</Button></>
          ) : savedKind && (
            saved?.length ? <ul className="me-saved-list">{saved.map(item => (
              <li key={item.id}>
                <button type="button" aria-expanded={opened === item.id} onClick={() => setOpened(opened === item.id ? undefined : item.id)}>
                  {item.title}
                </button>
                {opened === item.id && <>
                  {'question' in item && <p>{item.question}</p>}
                  {'answer' in item && item.answer && (
                    <p>{item.answer.ai && <AIBadge label={c.aiBadge} />} {item.answer.text}</p>
                  )}
                  {'date' in item && <p>{localizedDateTime(locale, { dateStyle: 'medium', timeZone: 'UTC' })(new Date(item.date + 'T12:00:00Z'))}</p>}
                  {'windows' in item && item.windows?.map(({ startUtc, endUtc }) => {
                    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
                    return <p key={startUtc}>{timeRangeFormatter(locale, zone)({ startUtc, endUtc })}</p>;
                  })}
                  <a href={savedHref(savedKind, item.id, locale)}>{c.moreOpen}</a>
                  <Button onClick={() => { if (active && !removeSaved(savedKind, active, item.id)) setActionError(true); }}>{c.meLaneRemove}</Button>
                </>}
              </li>
            ))}</ul> : <>
              <p>{savedHelp[savedKind]}</p>
              <a href={savedHref(savedKind, '', locale)}>
                {{ answer: c.navAsk, date: c.datesTitle, report: c.meReports }[savedKind]}
              </a>
            </>
          )}
          {actionError && sheet && <p role="alert">{c.meLaneRetry}</p>}
        </Sheet>
      </div>
      <SavedToast locale={locale} visible={Boolean(birthSavedAt)} />
    </main>
  );
}
