import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Card, GlyphIcon, Skeleton } from '@bhava360/ui';

export type NowModel = {
  meta?: string;
  hora?: string;
  choghadiya?: string;
  star?: string;
  rising?: string;
  rahu?: string;
  next?: string;
};

export function NowTimes({ locale, model, loading, retry, back, notice }: {
  locale: Locale;
  model: NowModel;
  loading?: boolean;
  retry?: () => void;
  back: () => void;
  notice?: ReactNode;
}) {
  const c = catalogue(locale);
  const rows = [
    [c.plusHora, model.hora], [c.plusChoghadiya, model.choghadiya],
    [c.homeV14PanchangStar, model.star], [c.homeFigRising, model.rising],
    [c.panRahu, model.rahu], [c.homeFigNext, model.next],
  ];
  return <div className="home-feed today-home v14-home">
    <div className="today-content v14-day">
      <header className="today-heading">
        <button type="button" className="v14-chip" aria-label={c.dsBack} onClick={back}><span className="v14-back-icon"><GlyphIcon name="chev" size={16} /></span></button>
        <h1>{c.chartRightNow}</h1>
      </header>
      {notice}
      {model.meta && <p>{model.meta}</p>}
      <Card title={c.chartNow}>
        {loading && <Skeleton locale={locale} label={c.chartNow} retry={retry} />}
        <dl className="v14-kv">{rows.map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value ?? c.comingSoon}</dd></div>)}</dl>
        {!loading && retry && <button type="button" className="today-action" onClick={retry}>{c.homeLiveRetry}</button>}
      </Card>
      <Card title={c.comingSoon}>
        <dl className="v14-kv">{[c.homeFigPakshi, c.homeFigPanchak, c.homeFigBhuta].map(label =>
          <div key={label}><dt>{label}</dt><dd>{c.comingSoon}</dd></div>)}</dl>
      </Card>
      <a className="today-action" href={'/planning/panchang?lang=' + locale}>{c.homeFigFullDay} <span aria-hidden="true">›</span></a>
    </div>
  </div>;
}
