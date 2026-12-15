'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import type { MobileRow } from './display';

export function mobileDisplay(row: MobileRow, locale: Locale) {
  const c = catalogue(locale);
  const { text } = brandsCatalogue(locale);
  const { placement, group } = row;
  const house = placement?.house ? c[`chartOrdinal${placement.house}` as keyof typeof c] : null;
  return {
    house,
    label: group === 'good' ? c.supportive : group === 'neutral' ? c.steady : group === 'skip' ? c.takeCare : null,
    star: placement && placement.star + ' · ' + text('brandsPadaN').replace('{n}', new Intl.NumberFormat(locale).format(placement.pada)),
    subheading: placement && house ? c.toolsMobileHouse.replace('{star}', placement.star).replace('{house}', house) : null,
    why: placement?.house ? text('brandsHouseIntro').replace('{areas}', text(`brandsAreas${placement.house}` as BrandsKey)) : null,
  };
}

export function MobileList({ rows, locale, href }: { rows: readonly MobileRow[]; locale: Locale; href: (slug: string) => string }) {
  const c = catalogue(locale);
  const [search, setSearch] = useState('');
  const filtered = rows.filter(row => row.name.toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <div className="brands-search">
      <GlyphIcon name="search" size={19} />
      <input type="search" aria-label={c.toolsMobileSearch} placeholder={c.toolsMobileSearch} value={search}
        onChange={event => setSearch(event.target.value)} />
    </div>
    <div className="brands-panel brands-rows" aria-live="polite">
      {filtered.map(row => {
        const { label, subheading } = mobileDisplay(row, locale);
        return <a className="brands-row" key={row.slug} href={href(row.slug)}>
          <span className="brands-row-copy"><strong>{row.name}</strong>{subheading && <span>{subheading}</span>}</span>
          {label && <span className="brands-tag" data-tone={row.group}>{label}</span>}
          <GlyphIcon name="chev" />
        </a>;
      })}
      {!filtered.length && <p>{rows.length ? c.dsEmpty : c.comingSoon}</p>}
    </div>
  </>;
}

export function MobileDetail({ row, locale, edit }: { row: MobileRow; locale: Locale; edit?: string }) {
  const c = catalogue(locale);
  const { house, label, star, why } = mobileDisplay(row, locale);
  return <>
    {label && <p><span className="brands-tag" data-tone={row.group}>{label}</span></p>}
    <dl className="brands-panel brands-rows">
      {[[c.toolsFirstSound, row.sound], [c.toolsStar, star], [c.chartSign, row.placement?.sign], [c.toolsYourHouse, house]].map(([key, value]) =>
        <div className="brands-row" key={key}><dt>{key}</dt><dd>{value ?? c.comingSoon}</dd></div>)}
    </dl>
    <section className="brands-panel">
      <h2>{c.toolsWhy}</h2>
      <p>{why ?? c.comingSoon}</p>
      {!house && edit && <a href={edit}>{c.homeV13AddTime}</a>}
    </section>
    <p>{c.toolsBrandReflection}</p>
  </>;
}
