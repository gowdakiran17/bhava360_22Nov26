import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, type GlyphName } from '@bhava360/ui';
import type { ReactNode } from 'react';
import { summary, views } from './sample';
import './plus.css';

export function panchangHref(path: string, locale: Locale, keepLocale: boolean) {
  return keepLocale ? path + '?lang=' + locale : path;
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
  return <button className="plus-row" type="button" onClick={onClick}>{content}</button>;
}

export function PlusNotice({ title, description, label, icon }: {
  title: string;
  description?: string;
  label: string;
  icon: GlyphName;
}) {
  return <div className="plus-notice">
    <span className="plus-icon"><GlyphIcon name={icon} size={17} /></span>
    <span><strong>{title}</strong>{description && <small>{description}</small>}</span>
    <span className="plus-tag">{label}</span>
  </div>;
}

export function PanchangPlusBlock({ locale, keepLocale = false }: {
  locale: Locale;
  keepLocale?: boolean;
}) {
  const c = catalogue(locale);
  return <section className="plus plus-block" aria-labelledby="plus-today-title">
    <h2 id="plus-today-title">{c.plusMore}</h2>
    <div className="plus-card">
      {views.map((view) => {
        const [, title, detail, icon] = summary[view];
        return <PlusRow key={view} title={c[title]} description={c[detail]} icon={icon}
          tone={view} href={panchangHref('/planning/panchang/' + view, locale, keepLocale)} />;
      })}
    </div>
    <PlusNotice title={c.plusEclipse} description={c.plusEclipseDetail}
      label={c.comingSoon} icon="moon" />
  </section>;
}
