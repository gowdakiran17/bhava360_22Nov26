'use client';

import { useEffect, useState } from 'react';

const key = 'bhava360.reminder.dasha';
const changed = 'bhava360:chart-reminder';

export function useChartReminder(sample: boolean) {
  const [enabled, setEnabled] = useState(sample);
  useEffect(() => {
    if (sample) return;
    function sync() {
      try {
        setEnabled(window.localStorage.getItem(key) === 'true');
      } catch {
        setEnabled(false);
      }
    }
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener(changed, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(changed, sync);
    };
  }, [sample]);

  function toggle() {
    if (sample) {
      setEnabled(value => !value);
      return;
    }
    try {
      window.localStorage.setItem(key, String(!enabled));
      window.dispatchEvent(new Event(changed));
    } catch {
      setEnabled(!enabled);
    }
  }
  return [enabled, toggle] as const;
}
