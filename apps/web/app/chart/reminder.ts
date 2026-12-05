'use client';

import { useEffect, useState } from 'react';

const key = 'bhava360.reminder.dasha';
export const chartReminderChange = 'bhava360:chart-reminder';

function profileKey(profile: string) {
  return key + ':' + profile;
}

export function migrateChartReminder(profile: string) {
  try {
    const legacy = localStorage.getItem(key);
    if (legacy === null) return;
    if (localStorage.getItem(profileKey(profile)) === null) localStorage.setItem(profileKey(profile), legacy);
    localStorage.removeItem(key);
  } catch {
    // The reminder can still be used for the current visit.
  }
}

export function readChartReminder(profile: string) {
  try {
    return localStorage.getItem(profileKey(profile)) === 'true';
  } catch {
    return false;
  }
}

export function useChartReminder(sample: boolean, profile: string | null) {
  const [state, setState] = useState<{ profile: string | null; enabled: boolean }>({ profile, enabled: sample });
  const enabled = sample ? state.enabled : Boolean(profile && state.profile === profile && state.enabled);
  useEffect(() => {
    if (sample || !profile) return;
    migrateChartReminder(profile);
    const sync = () => setState({ profile, enabled: readChartReminder(profile) });
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener(chartReminderChange, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(chartReminderChange, sync);
    };
  }, [sample, profile]);

  function toggle() {
    if (sample) {
      setState(value => ({ ...value, enabled: !value.enabled }));
      return;
    }
    if (!profile) return;
    try {
      localStorage.setItem(profileKey(profile), String(!enabled));
      window.dispatchEvent(new Event(chartReminderChange));
    } catch {
      setState({ profile, enabled: !enabled });
    }
  }
  return [enabled, toggle] as const;
}
