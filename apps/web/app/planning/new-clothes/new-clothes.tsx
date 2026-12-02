'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { CompactPanchang } from './compact';
import { ClothesPlan } from './plan';
import type { CompactView } from './sample';
import './new-clothes.css';

export function NewClothes({ locale, keepLocale = false, view, unavailableDay = false }: {
  locale: Locale;
  keepLocale?: boolean;
  view: 'plan' | CompactView;
  unavailableDay?: boolean;
}) {
  const c = catalogue(locale);
  const [soon, setSoon] = useState(unavailableDay);
  const openSoon = () => setSoon(true);
  const plan = view === 'plan';
  const href = (path: string) => keepLocale ? path + '?lang=' + locale : path;
  return (
    <main className="phone-shell clothes-shell" lang={locale} data-clothes-view={view}>
      <header className="clothes-header">
        <a href={href(plan ? '/planning' : '/more')} aria-label={c.dsBack}>
          <GlyphIcon name="back" size={17} />
        </a>
        <h1>{plan ? c.clothesTitle : c.panTitle}</h1>
      </header>

      <div className="clothes-content">
        {plan
          ? <ClothesPlan c={c} openSoon={openSoon} />
          : <CompactPanchang c={c} view={view} planHref={href('/planning/new-clothes')} openSoon={openSoon} />}
        <footer className="clothes-footer">
          <p>{c.footer}</p>
          <p>{plan ? c.homeTimesPlace : c.clothesPanchangPlace}</p>
        </footer>
      </div>

      <BottomNav
        floating
        active={plan ? 'planning' : 'more'}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
      <Sheet open={soon} title={c.comingSoon} closeLabel={c.closeSheet} onClose={() => setSoon(false)}>
        {null}
      </Sheet>
    </main>
  );
}
