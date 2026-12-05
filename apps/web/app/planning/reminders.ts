'use client';

import { useSyncExternalStore } from 'react';

export const planningPreferenceChange = 'bhava-planning-preference';
function subscribe(listener: () => void) {
  window.addEventListener(planningPreferenceChange, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(planningPreferenceChange, listener);
    window.removeEventListener('storage', listener);
  };
}

function preferenceKey(profile: string, name: string) {
  return 'bhava-planning:' + profile + ':' + name;
}

export function readPlanningPreference(profile: string, name: string, fallback: string) {
  try {
    return localStorage.getItem(preferenceKey(profile, name)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function usePlanningPreference(profile: string | null | undefined, name: string, fallback = '') {
  const value = useSyncExternalStore(subscribe,
    () => profile ? readPlanningPreference(profile, name, fallback) : fallback,
    () => fallback,
  );
  return [value, (next: string) => {
    if (!profile) return;
    try {
      localStorage.setItem(preferenceKey(profile, name), next);
      window.dispatchEvent(new Event(planningPreferenceChange));
    } catch {
      // Storage may be unavailable in private browsing.
    }
  }] as const;
}

export function usePlanningReminder(profile: string | null | undefined, reminder: string) {
  const [value, set] = usePlanningPreference(profile, 'reminder:' + reminder);
  return [value === 'on', () => set(value === 'on' ? '' : 'on')] as const;
}
