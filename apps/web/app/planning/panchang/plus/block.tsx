'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, Sheet, type GlyphName } from '@bhava360/ui';
import { useState, type ReactNode } from 'react';
import { EclipseDetails } from '../../eclipse-details';
import { summary, views } from './views';
import './plus.css';

export function panchangHref(path: string, locale: Locale, keepLocale: boolean) {
  return keepLocale ? path + (path.includes('?') ? '&lang=' : '?lang=') + locale : path;
}

export function PlusRow({ title, description, icon, tone, marker, href, onClick }: {
  title: string;
  description: string;
  icon?: GlyphName;
  tone?: string;
  marker?: ReactNode;
  href?: string;
  onClick?: () => void;
}) {
  const content = <>
    {icon && <span className="plus-icon" data-tone={tone}><GlyphIcon name={icon} size={19} /></span>}
    {marker}
    <span><strong>{title}</strong><small>{description}</small></span>
    {(href || onClick) && <GlyphIcon name="chev" size={16} />}
  </>;
  if (href) return <a className="plus-row" href={href}>{content}</a>;
  if (onClick) return <button className="plus-row" type="button" onClick={onClick}>{content}</button>;
  return <div className="plus-row">{content}</div>;
}

export function PanchangPlusBlock({ locale, keepLocale = false, profileId }: {
  locale: Locale;
  keepLocale?: boolean;
  profileId?: string;
}) {
  const c = catalogue(locale);
  const [open, setOpen] = useState(false);
  return <section className="plus plus-block" aria-labelledby="plus-today-title">
    <h2 id="plus-today-title">{c.plusMore}</h2>
    <div className="plus-card">
      {views.map((view) => {
        const [title, detail, icon] = summary[view];
        return <PlusRow key={view} title={c[title]} description={c[detail]} icon={icon}
          tone={view} href={panchangHref('/planning/panchang/' + view, locale, keepLocale)} />;
      })}
      <PlusRow title={c.figHoraExplorer} description={c.panLiveHoraSummary} icon="orbit"
        href={panchangHref('/planning/panchang/hora?explorer=1', locale, keepLocale)} />
    </div>
    {profileId && <div className="plus-card">
      <PlusRow title={c.plusEclipse} description={c.panEclipseIntro} icon="moon" onClick={() => setOpen(true)} />
      <Sheet open={open} onClose={() => setOpen(false)} title={c.plusEclipse} closeLabel={c.closeSheet}>
        {open && <EclipseDetails key={profileId} locale={locale} profileId={profileId} />}
      </Sheet>
    </div>}
  </section>;
}
