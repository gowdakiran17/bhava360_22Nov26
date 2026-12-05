import { useEffect, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import type { AreaReportDTO, ReportArea } from '../../../../api/src/consumer/reports-areas';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { hubAreas } from '../reports/display';
import type { ReportsHubDTO, YearAheadDTO } from '../../../../api/src/consumer/reports';

type Screen = 'hub' | 'preview' | 'success' | 'year-2027';
export type PremiumFeed = ReportsHubDTO | YearAheadDTO;

export function premiumEndpoint(screen: Screen, locale: Locale) {
  return screen === 'hub' || screen === 'success'
    ? 'reports?lang=' + locale
    : 'year-ahead?year=2027&lang=' + locale;
}

export function premiumDisplay(data: PremiumFeed | null, locale: Locale) {
  if (!data?.feed) return null;
  if (!('year' in data)) return {
    kind: 'hub' as const, city: data.city, western: data.feed.western, numerologyEnabled: data.feed.numerologyEnabled,
  };
  const { feed } = data;
  const date = new Intl.DateTimeFormat(locale, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: data.timeZone,
  });
  const month = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' });
  function stamp(value: string | { month: string } | null) {
    if (typeof value === 'string') return date.format(new Date(value));
    return value ? month.format(new Date(value.month + '-01T12:00:00Z')) : '';
  }
  const range = (start: string | null, end: string | null) => start && end
    ? date.formatRange(new Date(start), new Date(end)) : '';
  return {
    kind: 'year' as const,
    city: data.city,
    year: data.year,
    summary: feed.summary,
    tips: feed.tips,
    periods: feed.periods.flatMap(period => period?.text ? [{
      title: period.title, dates: [stamp(period.start), stamp(period.end)].filter(Boolean).join(' – '), text: period.text,
    }] : []),
    shifts: feed.shifts.flatMap(shift => shift.text ? [{
      date: date.format(new Date(shift.atUtc)), text: shift.text,
    }] : []),
    windows: feed.windows.flatMap(window => window.text ? [{
      title: window.title, dates: range(window.startUtc, window.endUtc), text: window.text,
    }] : []),
    areas: feed.areas.flatMap(({ area, text, ai }) => text ? [{ area, text, ai }] : []),
  };
}

export type YearPreview = Extract<NonNullable<ReturnType<typeof premiumDisplay>>, { kind: 'year' }>;


type AreaPreview = { area: ReportArea; text: string };

export function usePremiumAreas(profileId: string | null, locale: Locale) {
  const [view, setView] = useState<{ profileId: string; locale: Locale; areas: AreaPreview[] }>();
  useEffect(() => {
    if (!profileId) return;
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.allSettled(hubAreas.map(async ({ slug: area }) => {
      const query = new URLSearchParams({ area, lang: locale });
      const response = await consumerFetch('report-area?' + query, { signal });
      if (!response.ok) return [];
      const report: AreaReportDTO = await response.json();
      if (report.profileId !== profileId || report.kind !== area || !report.feed || Array.isArray(report.feed)) return [];
      return report.feed.overview ? [{ area, text: report.feed.overview }] : [];
    })).then(results => {
      if (!signal.aborted) setView({ profileId, locale, areas: results.flatMap(result => result.status === 'fulfilled' ? result.value : []) });
    });
    return () => controller.abort();
  }, [profileId, locale]);
  return view?.profileId === profileId && view.locale === locale ? view.areas : [];
}
