'use client';

import { useNotifications } from '../../notifications/sheet';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, AppBar, BottomNav, Button, GlyphIcon, Hero, Sheet } from '@bhava360/ui';
import { CompatibilityArt } from '../illustrations';
import { askHref } from '../../ask/prefill';
import { AskOrb, CompatibilitySky, MarsIcon, PairRings, PauseIcon, SendIcon } from './illustrations';
import { BandDetail } from './gana';
import { Band, BandIcon, Initial, LockedRow, type BandTone, type Copy } from './sections';

type Detail = { band?: Chip; summary?: string };
type OnAction = (title: string, detail?: Detail) => void;
type Panel = { kind: 'gana' } | { kind: 'detail'; title: string; detail?: Detail };

type Chip = { label: string; tone: BandTone };
type Person = {
  id: string;
  name: string;
  initial: string;
  birth: string;
  moon: string | null;
  mars?: { title: string; summary: string };
  life?: { title: string; path: number; reduction?: string };
};
type Check = { title: string; eyebrow?: string; summary: string; band?: Chip; gana?: boolean };
type WesternCheck = { title: string; signs?: readonly [string, string]; summary: string; band?: Chip };
export type CompatibilityContent = {
  people: readonly [Person, Person];
  title: string;
  systems: string;
  ask: string;
  askQuestion?: string;
  technicalSummary?: string;
  glance?: { title: string; overview: string; chips: Chip[]; note: string; ai?: boolean };
  timeNote?: string;
  checks: Check[];
  mars?: { together: string; band: Chip };
  western: WesternCheck[];
  sunNote?: string;
  life?: { title?: string; summary?: string; band: Chip };
  ideas: { icon: 'pause' | 'calday' | 'chat' | 'sun'; title: string; summary: string; ai?: boolean }[];
};

function Pair({ c, people, title, change, swap }: {
  c: Copy; people: CompatibilityContent['people']; title: string;
  change: () => void; swap: () => void;
}) {
  return (
    <section className="compat-card compat-pair" aria-label={title}>
      <div className="compat-people">
        {people.map((profile, index) => (
          <div key={profile.id}>
            <Initial profile={profile} alternate={index === 1} large />
            <strong>{profile.name}</strong>
            <p>{profile.birth}</p>
            {profile.moon && <p className="compat-person-moon">{profile.moon}</p>}
          </div>
        ))}
        <PairRings />
      </div>
      <div className="compat-pair-actions">
        <Button className="compat-button" onClick={change}>{c.compatChangeProfiles}</Button>
        <Button className="compat-button" onClick={swap}>
          <GlyphIcon name="swap" size={17} />
          {c.compatSwap}
        </Button>
      </div>
    </section>
  );
}

function Glance({ c, glance }: { c: Copy; glance: NonNullable<CompatibilityContent['glance']> }) {
  return (
    <section className="compat-card compat-glance" aria-labelledby="compat-glance">
      <div className="compat-glance-heading">
        <div className="compat-glance-copy">
          <div className="compat-eyebrow">{c.compatGlance} {glance.ai && <AIBadge label={c.aiBadge} />}</div>
          <h2 id="compat-glance">{glance.title}</h2>
        </div>
        <div className="compat-medallion"><CompatibilityArt /></div>
      </div>
      <p>{glance.overview}</p>
      <div className="compat-chips">
        {glance.chips.map(({ label, tone }) => <Band key={label} tone={tone}>{label}</Band>)}
      </div>
      <p className="compat-band-note"><GlyphIcon name="info" size={14} />{glance.note}</p>
    </section>
  );
}

function VedicChecks({ c, checks, ganaOpen, onGana, onAction }: {
  c: Copy; checks: Check[]; ganaOpen: boolean;
  onGana: (event: MouseEvent<HTMLButtonElement>) => void; onAction: OnAction;
}) {
  return (
    <section className="compat-section" aria-labelledby="compat-vedic">
      <h2 id="compat-vedic">{c.compatVedic}</h2>
      <p className="compat-section-intro">{c.compatVedicIntro}</p>
      <div className="compat-card compat-checks">
        {checks.map(({ title, eyebrow, summary, band, gana }) => (
          <button type="button" className="compat-check" key={title}
            aria-haspopup="dialog" aria-expanded={gana ? ganaOpen : undefined}
            onClick={gana ? onGana : () => onAction(title, { band, summary })}>
            <span className="compat-check-icon" data-band={band?.tone}>
              {band ? <BandIcon tone={band.tone} size={20} /> : <GlyphIcon name="info" size={20} />}
            </span>
            <span className="compat-check-copy">
              <span className="compat-eyebrow">{eyebrow}</span>
              <strong>{title}</strong>
              <span className="compat-check-summary">{summary}</span>
              {band && <Band tone={band.tone}>{band.label}</Band>}
            </span>
            <GlyphIcon name="chev" size={16} />
          </button>
        ))}
      </div>
    </section>
  );
}

function MarsCheck({ c, people, mars, onAction }: {
  c: Copy; people: CompatibilityContent['people']; mars: CompatibilityContent['mars']; onAction: OnAction;
}) {
  const heading = c.compatMars;
  const demo = people.some(person => person.mars);
  const title = demo ? c.compatManglik : c.compatAdditionalCheck;
  return (
    <section className="compat-section" aria-labelledby="compat-mars">
      <h2 id="compat-mars">{heading}</h2>
      <div className="compat-card compat-mars">
        <button type="button" className="compat-mars-heading" onClick={() => onAction(title, { band: mars?.band, summary: mars?.together })}>
          <span className="compat-mars-icon">{mars ? <MarsIcon /> : <GlyphIcon name="lockx" size={18} />}</span>
          <strong>{title}</strong>
          {mars && <Band tone={mars.band.tone}>{mars.band.label}</Band>}
        </button>
        {demo && people.map((profile, index) => (
          <div key={profile.id} className="compat-mars-person">
            <Initial profile={profile} alternate={index === 1} />
            <div>
              <strong>{profile.mars?.title ?? profile.name}</strong>
              <p>{profile.mars?.summary}</p>
            </div>
          </div>
        ))}
        <p className="compat-mars-together">{mars?.together ?? c.meAdminOnly}</p>
      </div>
    </section>
  );
}

function Western({ c, people, western, sunNote, onAction }: {
  c: Copy; people: CompatibilityContent['people']; western: WesternCheck[];
  sunNote?: string; onAction: OnAction;
}) {
  return (
    <section className="compat-section" aria-labelledby="compat-western">
      <header className="compat-section-heading">
        <h2 id="compat-western">{c.compatWesternHeading}</h2>
        <span className="compat-system" data-system="western">{c.compatWestern}</span>
      </header>
      <div className="compat-card compat-western">
        {western.map(({ title, signs, summary, band }, index) => (
          <button type="button" key={title} className="compat-western-row"
            onClick={() => onAction(title, { band, summary })}>
            <span className="compat-western-label">
              <span className="compat-eyebrow">{title}</span>
              {band && <Band tone={band.tone}>{band.label}</Band>}
            </span>
            <strong className="compat-western-signs">
              <Initial profile={people[0]} />{signs?.[0] ?? people[0].name}
              <span className="compat-sign-join" aria-hidden="true">&amp;</span>
              <Initial profile={people[1]} alternate />{signs?.[1] ?? people[1].name}
            </strong>
            {summary && <span className="compat-western-summary">{summary}</span>}
            {index === 0 && sunNote && (
              <span className="compat-sun-note"><GlyphIcon name="info" size={17} />{sunNote}</span>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

function Numerology({ c, people, life, onAction }: {
  c: Copy; people: CompatibilityContent['people']; life: NonNullable<CompatibilityContent['life']>; onAction: OnAction;
}) {
  return (
    <section className="compat-section" aria-labelledby="compat-life">
      <header className="compat-section-heading">
        <h2 id="compat-life">{c.compatLifePair}</h2>
        <span className="compat-system" data-system="numerology">{c.compatNumerology}</span>
      </header>
      <button type="button" className="compat-card compat-numerology" onClick={() => onAction(c.compatLifePair, life)}>
        <span className="compat-life-paths">
          {people.map((profile) => (
            <span key={profile.id}>
              <span className="compat-eyebrow">{profile.life?.title ?? profile.name}</span>
              {profile.life && <strong className="display">{profile.life.path}</strong>}
              {profile.life?.reduction && <span>{profile.life.reduction}</span>}
            </span>
          ))}
          <GlyphIcon name="plus" size={14} />
        </span>
        <span className="compat-life-fit">
          {life.title && <strong>{life.title}</strong>}
          <Band tone={life.band.tone}>{life.band.label}</Band>
        </span>
        {life.summary && <span className="compat-life-summary">{life.summary}</span>}
      </button>
    </section>
  );
}

function Ideas({ c, ideas, sample }: { c: Copy; ideas: CompatibilityContent['ideas']; sample: boolean }) {
  return (
    <section className="compat-section">
      <div className={sample ? 'compat-ai-heading' : 'compat-section-heading'}>
        <h2>{c.compatHelp}</h2>
      </div>
      <p className="compat-section-intro">{c.compatHelpIntro}</p>
      <div className="compat-card compat-ideas">
        {ideas.map((idea) => (
          <div key={idea.icon}>
            <span className="compat-idea-icon">
              {idea.icon === 'pause' ? <PauseIcon /> : <GlyphIcon name={idea.icon} size={18} />}
            </span>
            <div><strong>{idea.title}</strong><p>{idea.ai && <AIBadge label={c.aiBadge} />}{idea.summary}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function CompatibilityView({ locale, content, profile, profileId = null, onProfile, onChange, onSwap, onAdd, unavailable, children, gana }: {
  locale: Locale;
  content?: CompatibilityContent;
  profile?: Pick<Person, 'name' | 'initial'>;
  profileId?: string | null;
  onProfile?: () => void;
  onChange?: () => void;
  onSwap?: () => void;
  onAdd?: () => void;
  unavailable?: ReactNode;
  children?: ReactNode;
  gana?: (onAction: OnAction) => ReactNode;
}) {
  const c = catalogue(locale);
  const notices = useNotifications(locale, profileId);
  const query = useSearchParams();
  const [panel, setPanel] = useState<Panel>();
  const sheet = useRef<HTMLDivElement>(null);
  const ganaOpen = panel?.kind === 'gana';
  const language = query.has('lang') ? '?lang=' + locale : '';
  const hrefs = {
    home: '/' + language, chart: '/chart' + language, planning: '/planning' + language,
    ask: '/ask' + language, more: '/more' + language,
  };
  const [titleBefore, titleAfter] = c.compatTitle.split('{pair}');
  const name = profile ?? (!onProfile ? content?.people[0] : undefined);

  function openDetail(title: string, detail?: Detail) {
    setPanel({ kind: 'detail', title, detail });
    if (ganaOpen) {
      requestAnimationFrame(() => {
        const dialog = sheet.current?.querySelector('dialog');
        dialog?.scrollTo(0, 0);
        dialog?.querySelector('button')?.focus({ preventScroll: true });
      });
    }
  }

  function openGana(event: MouseEvent<HTMLButtonElement>) {
    const row = event.currentTarget;
    // Position the selected row just above the sheet, with the prior check still visible.
    window.scrollBy(0, row.getBoundingClientRect().bottom - window.innerHeight * 0.296 + 5);
    setPanel({ kind: 'gana' });
  }
  const bar = {
    addLabel: c.addProfile,
    bellLabel: c.settingsNotifications,
    onAdd: onAdd ?? (() => openDetail(c.addProfile)),
    onBell: notices.onBell,
    bellDescription: notices.bellDescription,
  };

  return (
    <main className="phone-shell compat-shell" lang={locale}>
      <Hero bar={name
        ? <AppBar {...bar} profile={name.name} initial={name.initial}
            onProfile={onProfile ?? (() => openDetail(c.compatChangeProfiles))} />
        : <AppBar {...bar} appName={c.appName} />}
        greeting={content
          ? <>{titleBefore}<em>{content.title}</em>{titleAfter}</>
          : c.moreCompatibility}
        detail={content?.systems ?? c.compatLiveSystems} art={<CompatibilitySky />} />

      <div className="compat-content">
        <a className="compat-button compat-back" href={hrefs.more}>
          <GlyphIcon name="back" size={16} />{c.navMore}
        </a>
        <p className="compat-intro">{c.compatIntro}</p>
        {content ? <>
          <Pair c={c} people={content.people} title={content.title}
            change={onChange ?? (() => openDetail(c.compatChangeProfiles))}
            swap={onSwap ?? (() => openDetail(c.compatSwap))} />
          {content.glance && <Glance c={c} glance={content.glance} />}
          {content.checks.length > 0
            ? <VedicChecks c={c} checks={content.checks} ganaOpen={ganaOpen} onGana={openGana} onAction={openDetail} />
            : <section className="compat-section">
                <h2>{c.compatVedic}</h2>
                <p className="compat-section-intro">{content.timeNote ?? c.compatReadingsEmpty}</p>
              </section>}
          {content.mars
            ? <MarsCheck c={c} people={content.people} mars={content.mars} onAction={openDetail} />
            : content.timeNote && <section className="compat-section">
                <h2>{c.compatMars}</h2>
                <p className="compat-section-intro">{content.timeNote}</p>
              </section>}
          {content.western.length > 0 && <Western c={c} people={content.people} western={content.western} sunNote={content.sunNote} onAction={openDetail} />}
          {content.life && <Numerology c={c} people={content.people} life={content.life} onAction={openDetail} />}
          {content.ideas.length > 0 && <Ideas c={c} ideas={content.ideas} sample={Boolean(gana)} />}
          <button type="button" className="compat-card compat-ask" onClick={() =>
            gana ? openDetail(content.ask) : window.location.assign(askHref(locale, c.askPairQuestion.replace('{pair}', () => content.title)))}>
            <AskOrb sample={Boolean(gana)} />
            <span className="compat-ask-copy">
              <strong>{content.ask}</strong>
              {content.askQuestion && <span>{content.askQuestion}</span>}
            </span>
            <span className="compat-ask-send"><SendIcon /></span>
          </button>
          <LockedRow title={c.moreTechnical} summary={content.technicalSummary} label={c.meAdminOnly} />
          <footer className="compat-footer">
            <p>{c.compatFooter}</p>
            <p>{c.compatFooterDetail}</p>
          </footer>
        </> : unavailable}
      </div>

      <BottomNav floating active="more" hrefs={hrefs} label={c.navigation} labels={{
        home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore,
      }} />
      <div className={ganaOpen || panel?.kind === 'detail' ? 'compat-gana' : undefined} ref={sheet}>
        <Sheet open={Boolean(panel)} onClose={() => setPanel(undefined)} closeLabel={c.closeSheet}
          title={ganaOpen ? c.compatDifferentPace : panel?.kind === 'detail' ? panel.title : ''}>
          {ganaOpen ? gana?.(openDetail) : panel?.kind === 'detail' &&
            <BandDetail band={panel.detail?.band} summary={panel.detail?.summary ?? c.compatReadingsEmpty} />}
        </Sheet>
      </div>
      {notices.sheet}
      {children}
    </main>
  );
}
