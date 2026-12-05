import type { PhrasingPort } from '@bhava360/ai';
import { calendarDate, resolveBirth } from '@bhava360/core';
import type { Locale } from '@bhava360/i18n';
import { glossaryTerm, homeCopySelection, label } from '@bhava360/interpretation';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';

export function chartContext(
  profile: HomeProfile,
  locale: Locale,
  environment: string,
  pin: string | null,
  now: Date,
  screen: string,
  port?: PhrasingPort,
) {
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', profile.timeZone);
    } catch {
      return invalid();
    }
  }
  const { id: profileId, name, city, timeZone } = profile;
  const localDate = calendarDate({ instantUtc, timeZone });
  const rephrase = homePhrasing(port, profileId, localDate, screen, locale);
  return {
    meta: { profileId, name, city, timeZone, instantUtc, localDate },
    planet: (body: string) =>
      label('modules/home/composer.yaml#planet-forms/' + body + '/nominative', locale)
      ?? glossaryTerm(body, locale)
      ?? null,
    async reading(slot: string, lines: string[], areaLabels: string[] = []) {
      const select = homeCopySelection(locale, 'consumer');
      const approved = lines.flatMap(line => select(line) ?? []);
      const { text, aiLine } = await rephrase(slot, approved, {
        firstName: name.trim().split(/\s+/)[0], areaLabels,
      });
      return { text: text || null, aiLine };
    },
  };
}
