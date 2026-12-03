'use client';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { Badge } from './badges';
import { ReportsHub } from './hub';
import { YearAhead } from './year-ahead';
import './reports.css';

export function Reports({
  locale,
  year = false,
}: {
  locale: Locale;
  year?: boolean;
}) {
  const c = catalogue(locale);
  const query = useSearchParams();
  const [sheet, setSheet] = useState('');
  function localized(path: string) {
    return path + (query.has('lang') ? '?lang=' + locale : '');
  }

  const screen = { c, comingSoon: setSheet, localized };
  return (
    <main className="phone-shell reports-shell" lang={locale}>
      {year ? <YearAhead {...screen} /> : <ReportsHub {...screen} />}
      <div className="reports-content reports-end">
        <div className="reports-panel reports-row reports-lock">
          <span className="reports-lock-icon">
            <GlyphIcon name="lockx" size={16} />
          </span>
          <div>
            <strong>{c.reportsTech}</strong>
            <p>{c.reportsTechCopy}</p>
          </div>
          <Badge tone="outlined">{c.reportsAdmin}</Badge>
        </div>
        <footer className="reports-footer">
          <p>{c.footer}</p>
          <p>{c.reportsFixture}</p>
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
      <Sheet
        open={Boolean(sheet)}
        title={sheet}
        onClose={() => setSheet('')}
        closeLabel={c.closeSheet}
      >
        <p>{c.comingSoon}</p>
      </Sheet>
    </main>
  );
}
