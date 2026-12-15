'use client';

import { useState, type ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, ProfileSwitcher } from '@bhava360/ui';
import type { AreaReportDTO } from '../../../../api/src/consumer/reports-areas';
import { ToolsShell, toolsHref } from '../tools-shell';

type Tool = 'numerology' | 'western';
const numberPlanets = ['Sun', 'Moon', 'Jupiter', 'Rahu', 'Mercury', 'Venus', 'Ketu', 'Saturn', 'Mars'] as const;
type ToolData = Extract<AreaReportDTO, { kind: Tool }>;

export function toolReportDisplay(data: ToolData | null, locale: Locale) {
  const c = catalogue(locale);
  const format = new Intl.NumberFormat(locale);
  function number(value: number | null | undefined) {
    return value == null ? undefined : format.format(value);
  }
  function numberWithPlanet(value: number | null | undefined) {
    if (value == null) return undefined;
    const planet = numberPlanets[value - 1];
    return planet ? c.toolsNumberWithPlanet.replace('{number}', format.format(value)).replace('{planet}', c[`chart${planet}`])
      : format.format(value);
  }
  if (data?.kind === 'numerology') {
    const birthday = data.feed?.find(row => row.key === 'birthday');
    const lifePath = data.feed?.find(row => row.key === 'life-path');
    return { kind: data.kind, birth: number(birthday?.value), life: number(lifePath?.value),
      birthWithPlanet: numberWithPlanet(birthday?.value), lifeWithPlanet: numberWithPlanet(lifePath?.value),
      nameWithPlanet: numberWithPlanet('nameNumber' in data ? data.nameNumber : null),
      birthDate: 'birthDate' in data ? data.birthDate : undefined,
      lines: [...birthday?.lines ?? [], ...lifePath?.lines ?? []] };
  }
  const sun = data?.feed?.find(row => row.key === 'sun');
  return { kind: 'western' as const, sun: sun?.value, moon: data?.feed?.find(row => row.key === 'moon')?.value,
    rising: data?.feed?.find(row => row.key === 'ascendant')?.value, lines: sun?.lines ?? [] };
}

export function ToolReport({ locale, kind, name, data, status, profiles }: {
  locale: Locale; kind: Tool; name: string; data: ToolData | null; status?: ReactNode;
  profiles: { list: { id: string; name: string }[]; active: string | null; onSelect: (id: string) => void; onAdd: () => void };
}) {
  const c = catalogue(locale);
  const [switcher, setSwitcher] = useState(false);
  const display = toolReportDisplay(data, locale);
  const href = (path: string) => toolsHref(path, locale);
  const title = kind === 'numerology' ? c.compatNumerology : c.toolsWesternView;
  const row = (label: string, value?: string | null) => <div className="more-support-row" key={label}>
    <dt>{label}</dt><dd>{value ?? c.readingMissing}</dd>
  </div>;
  const edit = <a href={href('/more/me')}>{c.homeV13AddTime}</a>;
  return <>
    <ToolsShell title={title} locale={locale} back="/more" action={name && <button type="button"
      aria-label={c.reportsProfileSwitch} onClick={() => setSwitcher(true)}><GlyphIcon name="swap" size={20} /></button>}>
      {status}
      {data?.kind === 'numerology' && data.reason === 'flag' ? <section className="tools-result"><h2>{c.toolsNumbers}</h2><p>{c.reportLiveNumbersOff}</p></section> : kind === 'numerology' ? <>
        <section className="tools-result tools-hero">
          {display.kind === 'numerology' && display.birthDate && <p>{c.toolsFromBirth
            .replace('{date}', new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(display.birthDate)))
            .replace('{name}', () => name)}</p>}
          {display.kind === 'numerology' && display.birth && display.life ? <>
            <h2>{c.toolsNumberSummary.replace('{birth}', display.birth).replace('{life}', display.life)}</h2>
            <p>{display.lines.join(' ') || c.readingMissing}</p>
          </> : <h2>{c.readingMissing}</h2>}
        </section>
        <section>
          <h2>{c.toolsNumbers}</h2>
          <dl className="more-support-card">
            {row(c.namesBirthNumber, display.kind === 'numerology' ? display.birthWithPlanet : null)}
            {row(c.reportLiveLifePath, display.kind === 'numerology' ? display.lifeWithPlanet : null)}
            {row(c.toolsNameNumberLabel.replace('{name}', () => name || c.dsName), display.kind === 'numerology' ? display.nameWithPlanet : null)}
          </dl>
        </section>
        <section className="tools-result">
          <h2>{c.toolsKua}</h2>
          <p>{c.toolsKuaInfo}</p>
          <a href={href('/more/me')}>{c.toolsAddInProfile}</a>
        </section>
        <a href={href('/planning/decisions/mobile')}>{c.toolsCheckMobile}</a>
      </> : <>
        <section className="tools-result tools-info"><h2>{c.toolsDifferentZodiac}</h2><p>{c.toolsTropical}</p></section>
        <section>
          <h2>{c.toolsWesternSigns}</h2>
          <dl className="more-support-card">
            {row(c.homeSun, display.kind === 'western' ? display.sun : null)}
            {row(c.chartMoon, display.kind === 'western' ? display.moon : null)}
            {display.kind === 'western' && (display.rising ? row(c.meRising, display.rising)
              : data && <div className="more-support-row"><dt>{c.meRising}</dt><dd>{edit}</dd></div>)}
          </dl>
        </section>
        <section className="tools-result">
          <h2>{display.kind === 'western' && display.sun ? c.toolsSunSign.replace('{sign}', display.sun) : c.homeSun}</h2>
          <p>{display.lines.join(' ') || c.readingMissing}</p>
        </section>
      </>}
    </ToolsShell>
    <ProfileSwitcher locale={locale} open={switcher} onClose={() => setSwitcher(false)}
      profiles={profiles.list} selected={profiles.active ?? ''} onSelect={profiles.onSelect} onAdd={profiles.onAdd} addLabel={c.addProfile} />
  </>;
}
