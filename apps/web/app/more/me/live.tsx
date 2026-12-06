'use client';

import { localizedDateTime } from '../../../lib/time-range';
import { useEffect, useState } from 'react';
import type { Locale } from '@bhava360/i18n';
import type { ChartDTO } from '../../../../api/src/consumer/chart';
import type { DashaDTO } from '../../../../api/src/consumer/dasha';
import type { AskHistory } from '../../../../api/src/consumer/ask-extras';
import { consumer } from '../../signin/consumer';
import { useAccount } from '../account';
import { clearMeDevice, downloadMe } from './data';
import { Me } from './me';
import { formatProfile, type EditableBirth } from './profile';

type Consent = { purpose: string; version: string; required: boolean; granted: boolean };
type Session = { active_profile_id: string | null; method?: string; expires?: string };
type Details = {
  profile: string | null;
  locale: Locale;
  chart?: ChartDTO;
  dasha?: DashaDTO;
  usage?: AskHistory['daily'];
  session?: Session;
  consents?: Consent[];
};

export type MeLiveDetails = {
  raw?: EditableBirth;
  city?: string;
  rising?: string | null;
  moon?: string | null;
  star?: string | null;
  period?: string;
  until?: string;
  reading?: string;
  ai?: boolean;
  usage?: AskHistory['daily'];
  session?: Session;
  consent?: boolean;
  toggleConsent?: () => Promise<void>;
  download?: () => void;
  clear: () => Promise<void>;
};

export function LiveMe({ locale }: { locale: Locale }) {
  const account = useAccount(locale, true);
  const { locale: language, active, status } = account;
  const [loaded, setLoaded] = useState<Details>();
  useEffect(() => {
    if (status !== 'ready' && status !== 'empty') return;
    const controller = new AbortController();
    const { signal } = controller;
    const read = <T,>(path: string) => consumer<T>(language, path, { signal }).catch(() => undefined);
    const publish = (patch: Partial<Details>) => {
      if (!signal.aborted) setLoaded(previous => ({
        ...(previous?.profile === active && previous.locale === language ? previous : undefined),
        profile: active, locale: language, ...patch,
      }));
    };
    void read<Session>('session?details=1').then(session => {
      if (session?.active_profile_id === active) publish({ session });
    });
    void read<Consent[]>('consents').then(consents => publish({ consents }));
    if (active) {
      void read<ChartDTO>('chart').then(chart => {
        if (chart?.profileId === active) publish({ chart });
      });
      void read<DashaDTO>('dasha').then(dasha => {
        if (dasha?.profileId === active) publish({ dasha });
      });
      void read<AskHistory>('ask/history?usage=1').then(history => {
        if (history?.profileId === active) publish({ usage: history.daily });
      });
    }
    return () => controller.abort();
  }, [active, language, status]);

  const data = loaded?.profile === active && loaded.locale === language ? loaded : undefined;
  const raw = account.profiles.find(profile => profile.id === active);
  const chart = data?.chart?.chart;
  const dasha = data?.dasha?.feed;
  const moon = chart?.placements.find(placement => placement.key === 'Moon');
  const end = dasha?.sub?.end ?? dasha?.main?.end;
  const endDate = typeof end === 'string' ? new Date(end) : end && new Date(end.month + '-01T12:00:00Z');
  const until = endDate && localizedDateTime(language, {
    day: typeof end === 'string' ? 'numeric' : undefined,
    month: 'short', year: 'numeric', timeZone: typeof end === 'string' ? data?.dasha?.timeZone : 'UTC',
  })(endDate);
  const consents = data?.consents;
  const analytics = consents?.filter(record => record.purpose === 'analytics').at(-1);
  async function toggleConsent() {
    const updated = await consumer<Consent[]>(language, 'consents', {
      body: { consent_version: analytics?.version ?? 'me-analytics-v1', analytics: !analytics?.granted },
    });
    setLoaded(previous => previous && { ...previous, consents: updated });
  }
  const details: MeLiveDetails = {
    raw, city: account.city, rising: chart?.lagna?.sign.name, moon: moon?.sign.name, star: moon?.nakshatra,
    period: [dasha?.main?.lord, dasha?.sub?.lord].filter(Boolean).join('–'),
    until: until || undefined,
    reading: chart?.identity.aiLine ?? [chart?.identity.rising, chart?.identity.moon, chart?.identity.sun].filter(Boolean).join(' '),
    ai: Boolean(chart?.identity.aiLine), usage: data?.usage, session: data?.session,
    consent: consents && Boolean(analytics?.granted),
    toggleConsent: consents && toggleConsent,
    download: raw && consents ? () => downloadMe(raw, consents, raw.id) : undefined,
    clear: async () => {
      await consumer(language, 'logout-all', { body: {} });
      clearMeDevice();
      window.location.assign('/signin');
    },
  };
  const profiles = account.profiles.map((profile, index) =>
    formatProfile(profile, language, index, profile.id === active ? account.city : undefined),
  );
  return (
    <Me
      locale={language}
      profiles={profiles}
      active={active}
      status={status}
      retry={account.refresh}
      select={account.select}
      changeLocale={account.changeLocale}
      signOut={account.signOut}
      live={details}
    />
  );
}
