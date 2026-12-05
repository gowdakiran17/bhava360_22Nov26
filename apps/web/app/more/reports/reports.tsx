'use client';

import { useNotifications } from '../../notifications/sheet';
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, ProfileSwitcher, Sheet } from '@bhava360/ui';
import { Badge } from './badges';
import { ReportsHub } from './hub';
import { ReportDetail } from './detail';
import type { AreaReportDTO, ReportArea, ReportKind } from '../../../../api/src/consumer/reports-areas';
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
  city?: string;
  profiles?: Profiles;
  sample?: boolean;
  teasers?: Partial<Record<ReportArea, { text: string; ready: boolean }>>;
} & ({ hub: HubDisplay; year?: never; kind?: never }
  | { hub?: never; year: YearDisplay; kind?: never }
  | { hub?: never; year?: never; kind: ReportKind; detail: AreaReportDTO | null });

export function Reports(props: Props) {
  const { locale, hub, year, status, city, profiles, teasers, sample = false } = props;
  const c = catalogue(locale);
  const notices = useNotifications(locale, hub && !sample ? profiles?.active ?? null : null);
  const query = useSearchParams();
  const [sheet, setSheet] = useState('');
  const [switcher, setSwitcher] = useState(false);
  function localized(path: string) {
    const target = sample && path.startsWith('/more/reports')
      ? path.replace('/more/reports', '/dev/gallery/reports') : path;
    return target + (query.has('lang') ? '?lang=' + locale : '');
  }

  const screen = { c, openNotice: setSheet, localized, sample, status };
  return (
    <main className="phone-shell reports-shell" lang={locale}>
      {props.kind ? <ReportDetail {...screen} locale={locale} kind={props.kind} data={props.detail} />
        : year ? <YearAhead {...screen} display={year} profileId={profiles?.active ?? undefined} /> : (
        <ReportsHub
          {...screen}
          display={hub!}
          onBell={notices.onBell}
          bellDescription={notices.bellDescription}
          teasers={teasers}
          profileId={profiles?.active ?? undefined}
          onProfile={() => profiles ? setSwitcher(true) : setSheet(c.reportsProfileSwitch)}
          onAdd={profiles?.onAdd ?? (() => setSheet(c.addProfile))}
        />
      )}
      <div className="reports-content reports-end">
        {sample && <div className="reports-panel reports-row reports-lock">
          <span className="reports-lock-icon">
            <GlyphIcon name="lockx" size={16} />
          </span>
          <div>
            <strong>{c.reportsTech}</strong>
            <p>{c.reportsTechCopy}</p>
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
      {notices.sheet}
      <Sheet
        open={Boolean(sheet)}
        title={sheet}
        onClose={() => setSheet('')}
        closeLabel={c.closeSheet}
      >
        {sheet && <p>{c.reportsSavedCopy}</p>}
      </Sheet>
    </main>
  );
}
