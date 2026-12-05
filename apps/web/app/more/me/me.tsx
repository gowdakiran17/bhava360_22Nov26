'use client';

import { useId, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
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
  | (typeof reminderRows)[number]['label']
  | 'meImprove'
  | 'meAccountDetails'
  | 'meQuestions'
  | 'meDownload'
  | 'meDelete'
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

function Section({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="me-section" aria-labelledby={id}>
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
        <span>{detail}</span>
      </span>
    </>
  );
}

function ActionRow({
  onClick, badge, chevron = true, ...content
}: RowArt & {
  onClick: () => void;
  title: string;
  detail: string;
  badge?: ReactNode;
  chevron?: boolean;
}) {
  return (
    <button type="button" className="me-row" onClick={onClick}>
      <RowContent {...content} />
      {badge && <span className="me-count">{badge}</span>}
      {chevron && <GlyphIcon name="chev" size={17} />}
    </button>
  );
}

function SwitchRow({
  on, onChange, placeholder, ...content
}: RowArt & { title: string; detail: string; on: boolean; onChange: () => void; placeholder?: boolean }) {
  return (
    <button type="button" className="me-row" role="switch" aria-checked={on}
      aria-haspopup={placeholder ? 'dialog' : undefined}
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
  locale, profiles, active, status, retry, select, changeLocale, signOut, sample,
}: {
  locale: Locale;
  profiles: readonly MeProfile[];
  active: string | null;
  status: Status;
  retry: () => void;
  select: (id: string) => void;
  changeLocale: (value: Locale) => void;
  signOut?: () => void;
  sample?: Sample;
}) {
  const c = catalogue(locale);
  const hasLanguageQuery = useSearchParams().has('lang');
  const { choice, choose } = useTheme();
  const profile = profiles.find(({ id }) => id === active);
  const [sheet, setSheet] = useState<SheetKey>();
  const [reminders, setReminders] = useState(() => sample?.reminderDefaults ?? []);
  const [consent, setConsent] = useState(false);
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
          <h2 id="me-profile-name" lang={sample ? 'en' : undefined}>{profile?.name ?? c.devGalleryProfile}</h2>
          {profile && <p>{profile.birth}</p>}
          <AccountStatus status={status} locale={locale} retry={retry} />
          <div className="me-chips">
            {about ? (
              <>
                <Chip>{c.meTaurusRising}</Chip>
                <Chip>{c.meAquariusMoon}</Chip>
                <Chip>{c.meShatabhishaStar}</Chip>
              </>
            ) : <Chip>{c.comingSoon}</Chip>}
          </div>
          <Button className="me-outline" onClick={() => setSheet('meEditBirth')}>
            <GlyphIcon name="edit" size={18} />{c.meEditBirth}
          </Button>
        </section>

        <section className="me-card me-about" aria-labelledby="me-about-title">
          <header>
            <MeOrb />
            <h2 id="me-about-title">{c.meAbout}</h2>
            {about && <AIBadge label={c.aiBadge} />}
          </header>
          <p>{about ? c.meAboutReading : c.comingSoon}</p>
          <dl className="me-stats">
            {[
              [c.meRising, c.meTaurus, c.meRisingDetail],
              [c.meMoonStar, c.meShatabhisha, c.meMoonDetail],
              [c.mePeriod, c.meJupiterMars, c.mePeriodUntil],
            ].map(([label, value, detail]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd><strong>{about ? value : c.comingSoon}</strong>
                  {about && <span>{detail}</span>}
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
              <ActionRow key={item.label} title={c[item.label]} detail={sample ? c[item.detail] : c.comingSoon}
                icon={item.icon} tint={item.tint} badge={sample?.savedCounts[index] ?? c.meSoon}
                chevron={item.chevron} onClick={() => setSheet(item.label)} />
            ))}
          </div>
        </Section>

        <Section title={c.meReminders}>
          <div className="me-card me-rows">
            {reminderRows.map((item, index) => (
              <SwitchRow key={item.label} title={c[item.label]} detail={sample ? c[item.detail] : c.comingSoon}
                icon={item.icon} tint={item.tint} on={reminders[index] ?? false}
                onChange={() => sample
                  ? setReminders((values) => values.map((value, position) => position === index ? !value : value))
                  : setSheet(item.label)}
                placeholder={!sample} />
            ))}
          </div>
        </Section>

        <Section title={c.settingsLanguage}>
          <Segments label={c.settingsLanguage} value={locale} onChange={changeLocale}
            options={[
              { key: 'en', lang: 'en', label: catalogue('en').english },
              { key: 'kn', lang: 'kn', label: catalogue('kn').kannada },
              { key: 'hi', lang: 'hi', label: c.meHindi },
            ]} />
          <p className="me-language-note">{c.meLanguageNote}</p>
        </Section>

        <Section title={c.meTheme}>
          <Segments label={c.meTheme} value={choice} onChange={choose}
            options={[
              { key: 'light', label: c.themeLight, icon: <GlyphIcon name="sun" size={16} /> },
              { key: 'dark', label: c.themeDark, icon: <GlyphIcon name="moon" size={16} /> },
              { key: 'system', label: c.themeSystem, icon: <MonitorIcon /> },
            ]} />
        </Section>

        <Section title={c.meQuestions}>
          <div className="me-card me-row me-questions">
            <span className="me-dots" aria-hidden="true">{sample && <><i /><i /><i /><i /><i /></>}</span>
            <span className="me-row-copy">
              <strong>{sample ? c.meQuestionCount : c.comingSoon}</strong>
              {sample && <span>{c.meQuestionReset}</span>}
            </span>
          </div>
        </Section>

        <Section title={c.mePrivacy}>
          <div className="me-card me-rows">
            <ActionRow title={c.meDownload} detail={c.meDownloadDetail} icon="download" tint="info"
              onClick={() => setSheet('meDownload')} />
            <SwitchRow title={c.meImprove} detail={sample ? (consent ? c.meImproveOn : c.meImproveOff) : c.comingSoon}
              icon="shield" tint="health" on={consent} onChange={() => sample ? setConsent((value) => !value) : setSheet('meImprove')} placeholder={!sample} />
            <ActionRow title={c.meDelete} detail={c.meDeleteDetail} icon="erase" tint="lilac"
              onClick={() => setSheet('meDelete')} />
            <ConsentNote>{c.mePrivacyConsent}</ConsentNote>
          </div>
        </Section>

        <div className="me-card">
          <button type="button" className="me-row me-locked" aria-disabled="true">
            <RowContent title={c.meTechnical} detail={c.meTechnicalDetail} icon="lockx" tint="neutral" />
            <span className="me-admin">{c.meAdminOnly}</span>
          </button>
        </div>

        <footer className="me-footer">
          <Button className="me-outline" onClick={signOut ?? (() => setSheet('meSignOut'))}>
            <GlyphIcon name="out" size={17} />{c.meSignOut}
          </Button>
          <p>{sample ? c.meSignedIn.replace('{email}', sample.email) : (
            <a href="#me-account-details" aria-label={c.meAccountDetails + ' · ' + c.comingSoon}
              onClick={(event) => { event.preventDefault(); setSheet('meAccountDetails'); }}>
              {c.comingSoon}
            </a>
          )}</p>
          <p>{c.footer}</p>
        </footer>
        </>}
      </div>
      <BottomNav floating active="more" hrefs={hrefs} label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
      <div className={switching ? 'me-switcher' : undefined}>
        <Sheet open={!!sheet && !unavailable} title={sheet ? c[sheet] : ''} closeLabel={c.closeSheet}
          onClose={() => setSheet(undefined)}>
          {switching ? (
            <ProfileOptions c={c} profiles={profiles} selected={active} onSelect={selectProfile}
              onAdd={addProfile} namesLang={sample ? 'en' : undefined} addDetail={sample ? c.meAddDetail
                : placesLeft === 1 ? c.meLiveOnePlace
                : c.meLivePlaces.replace('{n}', String(placesLeft))} />
          ) : sheet && !unavailable && <p>{sheet === 'meAddProfile' && !sample && !placesLeft ? c.profileCap : c.comingSoon}</p>}
        </Sheet>
      </div>
    </main>
  );
}
