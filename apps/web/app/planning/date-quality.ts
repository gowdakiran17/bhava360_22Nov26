import type { catalogue } from '@bhava360/i18n';

export function steadyWindowLabel(c: ReturnType<typeof catalogue>, longestMs: number) {
  return longestMs >= 90 * 60_000 ? c.datesLongerWindow : c.datesCompactWindow;
}
