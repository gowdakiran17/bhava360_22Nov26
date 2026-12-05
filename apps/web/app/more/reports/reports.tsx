'use client';

import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, ProfileSwitcher, Sheet } from '@bhava360/ui';
import { Badge } from './badges';
import { ReportsHub } from './hub';
import { YearAhead } from './year-ahead';
import type { HubDisplay, YearDisplay } from './display';
import './reports.css';

type Profiles = {
  list: { id: string; name: string }[];
  active: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
};

type Props = {
  locale: Locale;
  status?: ReactNode;
  hideContent?: boolean;
  city?: string;
  profiles?: Profiles;
  sample?: boolean;
} & ({ hub: HubDisplay; year?: never } | { hub?: never; year: YearDisplay });

export function Reports({ locale, hub, year, status, hideContent = Boolean(status), city, profiles, sample = false }: Props) {
  const c = catalogue(locale);
  const query = useSearchParams();
  const [sheet, setSheet] = useState('');
  const [switcher, setSwitcher] = useState(false);
  function localized(path: string) {
    const target = sample && path.startsWith('/more/reports')
      ? path.replace('/more/reports', '/dev/gallery/reports') : path;
    return target + (query.has('lang') ? '?lang=' + locale : '');
  }

  const screen = { c, comingSoon: setSheet, localized, sample, status, hideContent };
  return (
    <main className="phone-shell reports-shell" lang={locale}>
      {year ? <YearAhead {...screen} display={year} /> : (
        <ReportsHub
          {...screen}
          display={hub}
          onProfile={() => profiles ? setSwitcher(true) : setSheet(c.reportsProfileSwitch)}
          onAdd={profiles?.onAdd ?? (() => setSheet(c.addProfile))}
        />
      )}
      <div className="reports-content reports-end">
        {!hideContent && <div className="reports-panel reports-row reports-lock">
          <span className="reports-lock-icon">
            <GlyphIcon name="lockx" size={16} />
          </span>
          <div>
            <strong>{c.reportsTech}</strong>
            <p>{sample ? c.reportsTechCopy : c.comingSoon}</p>
          </div>
          <Badge tone="outlined">{c.reportsAdmin}</Badge>
        </div>}
        <footer className="reports-footer">
          <p>{c.footer}</p>
          <p>{sample ? c.reportsFixture : city}</p>
        </footer>
      </div>
      <BottomNav
        floating
        active="more"
        label={c.navigation}
        hrefs={{
          home: localized('/'),
          chart: localized('/chart'),
          planning: localized('/planning'),
          ask: localized('/ask'),
          more: localized('/more'),
        }}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      {profiles && (
        <ProfileSwitcher
          open={switcher}
          onClose={() => setSwitcher(false)}
          profiles={profiles.list}
          selected={profiles.active ?? ''}
          onSelect={profiles.onSelect}
          onAdd={profiles.onAdd}
          addLabel={c.peopleAdd}
          locale={locale}
        />
      )}
      <Sheet
        open={Boolean(sheet) && !hideContent}
        title={sheet}
        onClose={() => setSheet('')}
        closeLabel={c.closeSheet}
      >
        {sheet && !hideContent && <p>{c.comingSoon}</p>}
      </Sheet>
    </main>
  );
}
