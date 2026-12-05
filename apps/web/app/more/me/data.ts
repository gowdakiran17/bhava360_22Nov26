'use client';

import { useEffect, useState } from 'react';
import { listSaved, savedChangeEvent } from '../../saved/store';
import { hubAreas } from '../reports/display';

export const savedKinds = ['answer', 'date', 'report'] as const;
const reminderPrefix = 'bhava360:me-reminders:';
export const meReminderChange = 'bhava360:me-reminders-change';

export function getSaved(profile: string) {
  return {
    answer: listSaved('answer', profile), date: listSaved('date', profile),
    report: listSaved('report', profile), name: listSaved('name', profile), event: listSaved('event', profile),
  };
}

export function readMeReminders(profile: string) {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(reminderPrefix + profile) ?? '[]');
    if (Array.isArray(value)) return value.map(item => item === true);
  } catch {
    // Storage can be unavailable or contain an older value.
  }
  return [];
}

export function useMeDevice(profile: string | null) {
  const [state, setState] = useState<{ profile: string; reminders: boolean[]; saved: ReturnType<typeof getSaved> }>();
  useEffect(() => {
    if (!profile) return;
    const id = profile;
    function sync() {
      setState({ profile: id, reminders: readMeReminders(id), saved: getSaved(id) });
    }
    sync();
    for (const event of ['storage', savedChangeEvent, meReminderChange])
      window.addEventListener(event, sync);
    return () => {
      for (const event of ['storage', savedChangeEvent, meReminderChange])
        window.removeEventListener(event, sync);
    };
  }, [profile]);
  const current = state?.profile === profile ? state : undefined;
  function toggle(index: number) {
    if (!profile) return;
    const reminders = Array.from({ length: 4 }, (_, position) =>
      position === index ? !current?.reminders[position] : Boolean(current?.reminders[position]));
    try {
      localStorage.setItem(reminderPrefix + profile, JSON.stringify(reminders));
      window.dispatchEvent(new Event(meReminderChange));
    } catch {
      if (current) setState({ ...current, reminders });
    }
  }
  return { ...current, toggle };
}

export function clearMeDevice() {
  for (const key of Object.keys(localStorage)) {
    if (/^(bhava-|bhava360[:.])/.test(key)) localStorage.removeItem(key);
  }
}

export function downloadMe(profile: object, consents: readonly object[], id: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ profile, consents, saved: getSaved(id) }, null, 2)], {
    type: 'application/json',
  }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'bhava360-data.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const reportIds = new Set([...hubAreas.map(area => area.slug), 'year-2027', 'numerology', 'western']);

export function savedHref(kind: (typeof savedKinds)[number], id: string, locale: string) {
  const routes = { answer: '/ask', date: '/planning', report: '/more/reports' };
  const report = kind === 'report' && reportIds.has(id) ? '/' + id : '';
  return routes[kind] + report + '?lang=' + locale;
}
