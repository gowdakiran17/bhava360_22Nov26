'use client';

import { useRef, useState, type MouseEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, AppBar, BottomNav, Button, GlyphIcon, Hero, Sheet } from '@bhava360/ui';
import { CompatibilityArt } from '../illustrations';
import { Gana } from './gana';
import { AskOrb, CompatibilitySky, MarsIcon, PairRings, PauseIcon, SendIcon } from './illustrations';
import { checks, ideas, pair, western } from './sample';
import { Band, BandIcon, Initial, LockedRow, type Copy } from './sections';

type OnAction = (title: string) => void;
type Panel = { kind: 'gana' } | { kind: 'soon'; title: string };

function Pair({ c, onAction }: { c: Copy; onAction: OnAction }) {
  return (
    <section className="compat-card compat-pair" aria-label={c.compatPair}>
      <div className="compat-people">
        {pair.map((profile) => (
          <div key={profile.id}>
            <Initial profile={profile} large />
            <strong>{c[profile.name]}</strong>
            <p>{c[profile.birth]}</p>
            <p className="compat-person-moon">{c[profile.moon]}</p>
          </div>
        ))}
        <PairRings />
      </div>
      <div className="compat-pair-actions">
        <Button className="compat-button" onClick={() => onAction(c.compatChangeProfiles)}>
          {c.compatChangeProfiles}
        </Button>
        <Button className="compat-button" onClick={() => onAction(c.compatSwap)}>
          <GlyphIcon name="swap" size={17} />
          {c.compatSwap}
        </Button>
      </div>
    </section>
  );
}

function Glance({ c }: { c: Copy }) {
  return (
    <section className="compat-card compat-glance" aria-labelledby="compat-glance">
      <div className="compat-glance-heading">
        <div className="compat-glance-copy">
          <div className="compat-eyebrow">{c.compatGlance} <AIBadge label={c.aiBadge} /></div>
          <h2 id="compat-glance">{c.compatMatch}</h2>
        </div>
        <div className="compat-medallion"><CompatibilityArt /></div>
      </div>
      <p>{c.compatOverview}</p>
      <div className="compat-chips">
        <Band tone="natural">{c.compatValuesFamily}</Band>
        <Band tone="natural">{c.compatEnergy}</Band>
        <Band tone="good">{c.compatFriendlyThinking}</Band>
        <Band tone="care">{c.compatPaceCare}</Band>
      </div>
      <p className="compat-band-note"><GlyphIcon name="info" size={14} />{c.compatBandNote}</p>
    </section>
  );
}

function VedicChecks({
  c, ganaOpen, onGana, onAction,
}: {
  c: Copy;
  ganaOpen: boolean;
  onGana: (event: MouseEvent<HTMLButtonElement>) => void;
  onAction: OnAction;
}) {
  const labels = { natural: c.compatNatural, good: c.compatGood, care: c.compatCare };
  return (
    <section className="compat-section" aria-labelledby="compat-vedic">
      <h2 id="compat-vedic">{c.compatVedic}</h2>
      <p className="compat-section-intro">{c.compatVedicIntro}</p>
      <div className="compat-card compat-checks">
        {checks.map((check) => {
          const isGana = check.name === 'compatGana';
          return (
            <button type="button" className="compat-check" key={check.name}
              aria-haspopup="dialog" aria-expanded={isGana ? ganaOpen : undefined}
              onClick={isGana ? onGana : () => onAction(c[check.title])}>
              <span className="compat-check-icon" data-band={check.band}>
                <BandIcon tone={check.band} size={20} />
              </span>
              <span className="compat-check-copy">
                <span className="compat-eyebrow">{c[check.name]}</span>
                <strong>{c[check.title]}</strong>
                <span className="compat-check-summary">{c[check.summary]}</span>
                <Band tone={check.band}>{labels[check.band]}</Band>
              </span>
              <GlyphIcon name="chev" size={16} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MarsCheck({ c, onAction }: { c: Copy; onAction: OnAction }) {
  return (
    <section className="compat-section" aria-labelledby="compat-mars">
      <h2 id="compat-mars">{c.compatMars}</h2>
      <div className="compat-card compat-mars">
        <button type="button" className="compat-mars-heading" onClick={() => onAction(c.compatManglik)}>
          <span className="compat-mars-icon"><MarsIcon /></span>
          <strong>{c.compatManglik}</strong>
          <Band tone="natural">{c.compatBalanced}</Band>
        </button>
        {pair.map((profile) => (
          <div key={profile.id} className="compat-mars-person">
            <Initial profile={profile} />
            <div>
              <strong>{c[profile.mars]}</strong>
              <p>{c[profile.marsSummary]}</p>
            </div>
          </div>
        ))}
        <p className="compat-mars-together">{c.compatMarsTogether}</p>
      </div>
    </section>
  );
}

function Western({ c, onAction }: { c: Copy; onAction: OnAction }) {
  return (
    <section className="compat-section" aria-labelledby="compat-western">
      <header className="compat-section-heading">
        <h2 id="compat-western">{c.compatWesternHeading}</h2>
        <span className="compat-system" data-system="western">{c.compatWestern}</span>
      </header>
      <div className="compat-card compat-western">
        {western.map((entry) => (
          <button type="button" key={entry.name} className="compat-western-row"
            onClick={() => onAction(c[entry.name])}>
            <span className="compat-western-label">
              <span className="compat-eyebrow">{c[entry.name]}</span>
              <Band tone={entry.band}>{entry.band === 'good' ? c.compatFriendly : c.compatLively}</Band>
            </span>
            <strong className="compat-western-signs">
              <Initial profile={pair[0]} />{c[entry.signs[0]]}
              <span className="compat-sign-join" aria-hidden="true">&amp;</span>
              <Initial profile={pair[1]} />{c[entry.signs[1]]}
            </strong>
            <span className="compat-western-summary">{c[entry.summary]}</span>
            {entry.name === 'compatSun' && (
              <span className="compat-sun-note"><GlyphIcon name="info" size={17} />{c.compatSunNote}</span>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

function Numerology({ c, onAction }: { c: Copy; onAction: OnAction }) {
  return (
    <section className="compat-section" aria-labelledby="compat-life">
      <header className="compat-section-heading">
        <h2 id="compat-life">{c.compatLifePair}</h2>
        <span className="compat-system" data-system="numerology">{c.compatNumerology}</span>
      </header>
      <button type="button" className="compat-card compat-numerology" onClick={() => onAction(c.compatLifePair)}>
        <span className="compat-life-paths">
          {pair.map((profile) => (
            <span key={profile.id}>
              <span className="compat-eyebrow">{c[profile.life]}</span>
              <strong className="display">{profile.path}</strong>
              {profile.id === 'ravi' && <span>{c.compatLifeReduction}</span>}
            </span>
          ))}
          <GlyphIcon name="plus" size={14} />
        </span>
        <span className="compat-life-fit">
          <strong>{c.compatBuilderCarer}</strong>
          <Band tone="natural">{c.compatNatural}</Band>
        </span>
        <span className="compat-life-summary">{c.compatLifeSummary}</span>
      </button>
    </section>
  );
}

function Ideas({ c }: { c: Copy }) {
  return (
    <section className="compat-section">
      <div className="compat-ai-heading">
        <h2>{c.compatHelp}</h2>
        <AIBadge label={c.aiBadge} />
      </div>
      <p className="compat-section-intro">{c.compatHelpIntro}</p>
      <div className="compat-card compat-ideas">
        {ideas.map((idea) => (
          <div key={idea.title}>
            <span className="compat-idea-icon">
              {idea.icon === 'pause' ? <PauseIcon /> : <GlyphIcon name={idea.icon} size={18} />}
            </span>
            <div><strong>{c[idea.title]}</strong><p>{c[idea.summary]}</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Compatibility({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const query = useSearchParams();
  const [panel, setPanel] = useState<Panel>();
  const sheet = useRef<HTMLDivElement>(null);
  const ganaOpen = panel?.kind === 'gana';
  const language = query.has('lang') ? '?lang=' + locale : '';
  const hrefs = {
    home: '/' + language,
    chart: '/chart' + language,
    planning: '/planning' + language,
    ask: '/ask' + language,
    more: '/more' + language,
  };
  const [titleBefore, titleAfter] = c.compatTitle.split('{pair}');

  function openSoon(title: string) {
    setPanel({ kind: 'soon', title });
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

  return (
    <main className="phone-shell compat-shell" lang={locale}>
      <Hero bar={<AppBar profile={c.compatAsha} initial={pair[0].initial}
          addLabel={c.addProfile} bellLabel={c.settingsNotifications}
          onProfile={() => openSoon(c.compatChangeProfiles)}
          onAdd={() => openSoon(c.addProfile)} onBell={() => openSoon(c.settingsNotifications)} />}
        greeting={<>{titleBefore}<em>{c.compatPair}</em>{titleAfter}</>}
        detail={c.compatSystems} art={<CompatibilitySky />} />

      <div className="compat-content">
        <a className="compat-button compat-back" href={hrefs.more}>
          <GlyphIcon name="back" size={16} />{c.navMore}
        </a>
        <p className="compat-intro">{c.compatIntro}</p>
        <Pair c={c} onAction={openSoon} />
        <Glance c={c} />
        <VedicChecks c={c} ganaOpen={ganaOpen} onGana={openGana} onAction={openSoon} />
        <MarsCheck c={c} onAction={openSoon} />
        <Western c={c} onAction={openSoon} />
        <Numerology c={c} onAction={openSoon} />
        <Ideas c={c} />
        <button type="button" className="compat-card compat-ask" onClick={() => openSoon(c.compatAskPair)}>
          <AskOrb />
          <span className="compat-ask-copy">
            <strong>{c.compatAskPair}</strong> <AIBadge label={c.aiBadge} />
            <span>{c.compatAskQuestion}</span>
          </span>
          <span className="compat-ask-send"><SendIcon /></span>
        </button>
        <LockedRow title={c.moreTechnical} summary={c.compatTechnicalSummary} label={c.meAdminOnly} />
        <footer className="compat-footer">
          <p>{c.compatFooter}</p>
          <p>{c.compatFooterDetail}</p>
        </footer>
      </div>

      <BottomNav floating active="more" hrefs={hrefs} label={c.navigation} labels={{
        home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore,
      }} />
      <div className={ganaOpen ? 'compat-gana' : 'compat-soon'} ref={sheet}>
        <Sheet open={Boolean(panel)} onClose={() => setPanel(undefined)} closeLabel={c.closeSheet}
          title={ganaOpen ? c.compatDifferentPace : panel?.kind === 'soon' ? panel.title : ''}>
          {ganaOpen ? <Gana c={c} onAction={openSoon} /> : <p>{c.comingSoon}</p>}
        </Sheet>
      </div>
    </main>
  );
}
