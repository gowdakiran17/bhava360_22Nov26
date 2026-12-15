'use client';

import { consumerFetch } from '../../../lib/consumer-fetch';
import { consumerStorageKey, deviceEpoch, deviceSession, invalidateDevice } from '../../../lib/consumer-device';
import { useDailyView } from '../../../lib/use-daily-view';
import { useEffect, useRef, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { EmptyState, Skeleton } from '@bhava360/ui';
import type { ReportsHubDTO, YearAheadDTO } from '../../../../api/src/consumer/reports';
import { SignInCard } from '../../signin/sign-in-card';
import type { AreaReportDTO, ReportArea, ReportKind } from '../../../../api/src/consumer/reports-areas';
import { hubAreas, hubDisplay, yearDisplay } from './display';
import { Reports } from './reports';
import { ToolReport } from './tool-report';

type Teasers = Partial<Record<ReportArea, { text: string; ready: boolean }>>;

type View = {
  state: 'loading' | 'empty' | 'error' | 'ready';
  data: ReportsHubDTO | YearAheadDTO | AreaReportDTO | null;
  profiles: { id: string; name: string }[];
  active: string | null;
  signedOut?: boolean;
  teasers?: Teasers;
};
const initial: View = { state: 'loading', data: null, profiles: [], active: null };

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await consumerFetch(path, { cache: 'no-store', signal });
  if (!response.ok) throw response.status;
  return response.json();
}

export function LiveReports({ locale, year = false, date, kind }: { locale: Locale; year?: boolean; date?: string; kind?: ReportKind }) {
  const viewId = 'reports:' + (kind ?? String(year)) + ':' + (date ?? '');
  const [view, setView] = useDailyView<View>(initial, viewId, locale);
  const [revision, refresh] = useState(0);
  const request = useRef<AbortController | null>(null);
  const switching = useRef<AbortController | null>(null);

  function failure(error: unknown) {
    setView(previous => error === 401
      ? { ...initial, state: 'empty', signedOut: true }
      : { ...previous, data: null, state: error === 409 ? 'empty' : 'error' });
  }

  useEffect(() => {
    if (switching.current) return;
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    async function load() {
      setView(previous => ({ ...previous, state: 'loading', data: null, teasers: undefined }));
      try {
        const query = new URLSearchParams({ lang: locale });
        if (year) query.set('year', '2027');
        if (date) query.set('date', date);
        if (kind) query.set('area', kind);
        const path = (kind ? 'report-area' : year ? 'year-ahead' : 'reports') + '?' + query;
        // Retry when the active profile changes between the session and report reads.
        for (let attempt = 0; attempt < 2; attempt++) {
          const session = await get<{ active_profile_id: string | null }>('session', signal);
          const rows = await get<{ id: string; display_name: string }[]>('profiles', signal);
          if (signal.aborted) return;
          const base = {
            active: session.active_profile_id,
            profiles: rows.map(row => ({ id: row.id, name: row.display_name })),
          };
          setView({ ...base, data: null, state: base.active ? 'loading' : 'empty' });
          if (!base.active) return;
          const data = await get<ReportsHubDTO | YearAheadDTO | AreaReportDTO>(path, signal);
          if (signal.aborted) return;
          if (data.profileId !== base.active) {
            invalidateDevice();
            continue;
          }
          setView(previous => ({
            ...base, data, state: data.feed || kind || !year ? 'ready' : 'empty',
            teasers: previous.active === base.active ? previous.teasers : undefined,
          }));
          if (!year && !kind && data.feed) {
            const c = catalogue(locale);
            const epoch = deviceEpoch();
            const update = (slug: ReportArea, text: string, ready: boolean) => {
              if (signal.aborted || deviceEpoch() !== epoch) return;
              setView(previous => previous.active === base.active && previous.data === data
                ? { ...previous, teasers: { ...previous.teasers, [slug]: { text, ready } } }
                : previous);
            };
            void Promise.all(hubAreas.map(async ({ slug }) => {
              const params = new URLSearchParams(query);
              params.set('area', slug);
              try {
                const report = await get<AreaReportDTO>('report-area?' + params, signal);
                if (signal.aborted) return;
                if (report.profileId !== base.active) throw new Error('Active profile changed');
                const feed = report.feed && !Array.isArray(report.feed) ? report.feed : null;
                const text = feed?.overview ?? (report.reason === 'time' ? c.reportLiveNeedsTime : c.reportLiveUnavailable);
                update(slug, text, Boolean(feed));
              } catch (error) {
                if (error === 401 && !signal.aborted) failure(error);
                else update(slug, c.homeLiveError, false);
              }
            }));
          }
          return;
        }
        failure(409);
      } catch (error) {
        if (!signal.aborted) failure(error);
      }
    }
    void load();
    return () => controller.abort();
  }, [revision, locale, year, date, kind, setView]);

  useEffect(() => () => switching.current?.abort(), []);

  useEffect(() => {
    function invalidate(event: StorageEvent) {
      if ((event.key === consumerStorageKey || event.key === null) &&
          deviceSession()?.active_profile_id !== view.active) {
        request.current?.abort();
        refresh(value => value + 1);
      }
    }
    window.addEventListener('storage', invalidate);
    return () => window.removeEventListener('storage', invalidate);
  }, [view.active]);

  async function select(id: string) {
    if (switching.current || id === view.active) return;
    request.current?.abort();
    const controller = new AbortController();
    switching.current = controller;
    invalidateDevice();
    setView(previous => ({ ...previous, active: null, data: null, teasers: undefined, state: 'loading' }));
    try {
      const result = await consumerFetch('profiles/' + encodeURIComponent(id) + '/switch', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
      });
      if (!result.ok) throw result.status;
      if (!controller.signal.aborted) refresh(value => value + 1);
    } catch (error) {
      if (!controller.signal.aborted) failure(error);
    } finally {
      switching.current = null;
    }
  }

  const c = catalogue(locale);
  const name = view.profiles.find(profile => profile.id === view.active)?.name ?? '';
  const data = view.data;
  const addPath = (view.signedOut ? '/signin' : '/more/me/family') + '?lang=' + locale;
  const status = view.signedOut ? <SignInCard locale={locale} /> : view.state === 'loading'
    ? <Skeleton locale={locale} label={year ? c.reportsYear : c.reportsReports} retry={() => refresh(value => value + 1)} />
    : view.state === 'error'
      ? <EmptyState title={c.homeLiveError}>
          <button type="button" className="reports-control" onClick={() => refresh(value => value + 1)}>
            {c.homeLiveRetry}
          </button>
        </EmptyState>
      : view.state === 'empty'
        ? <EmptyState title={c.dsEmpty}>
            {!data && <a className="reports-control" href={addPath}>{c.addProfile}</a>}
          </EmptyState>
        : undefined;

  const profiles = {
    list: view.profiles, active: view.active, onSelect: select,
    onAdd: () => window.location.assign(addPath),
  };
  const props = { locale, status, city: data && 'city' in data ? data.city : undefined, profiles };
  if (kind === 'numerology' || kind === 'western') return <ToolReport locale={locale} kind={kind} name={name}
    data={data && 'kind' in data && (data.kind === 'numerology' || data.kind === 'western') ? data : null}
    status={status} profiles={profiles} />;
  if (kind) return <Reports {...props} kind={kind} detail={data && 'kind' in data ? data : null} />;
  return year
    ? <Reports {...props} year={yearDisplay(c, locale, name, data && 'year' in data ? data : null)} />
    : <Reports {...props} teasers={view.teasers} hub={hubDisplay(c, locale, name, data && !('year' in data) && !('kind' in data) ? data : null)} />;
}
