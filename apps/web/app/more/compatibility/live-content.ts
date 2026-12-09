import { localizedDateTime } from '../../../lib/time-range';
import { catalogue, type Locale } from '@bhava360/i18n';
import { optionalDate } from '../../../lib/optional-date';
import type { CompatibilityDTO } from '../../../../api/src/consumer/compatibility';
import type { CompatibilityContent } from './compatibility-view';

export function liveCompatibilityContent(
  data: CompatibilityDTO,
  locale: Locale,
  birthInstants: Readonly<Record<string, string>> = {},
): CompatibilityContent {
  const c = catalogue(locale);
  const { feed } = data;
  const person = ({ id, name, city, timeZone, birthInstantUtc, timePrecision, birthStar }: CompatibilityDTO['partners'][number]) => {
    const date = optionalDate(birthInstantUtc) ?? optionalDate(birthInstants[id]);
    const fields = { day: 'numeric', month: 'short', year: 'numeric', timeZone } as const;
    const day = date && (locale === 'hi' ? localizedDateTime(locale, fields)(date)
      : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, fields).format(date));
    const time = !date || timePrecision === 'unknown' ? null : new Intl.DateTimeFormat(locale, {
      hour: 'numeric', minute: '2-digit', timeZone, hour12: locale === 'en',
    }).format(date);
    return {
      id, name, initial: Array.from(name)[0],
      birth: [day, time, city].filter(Boolean).join(' · '),
      moon: birthStar ? c.compatBirthStar.replace('{star}', birthStar) : null,
    };
  };
  const people = [person(data.partners[0]), person(data.partners[1])] as const;
  const title = new Intl.ListFormat(locale, { style: 'short', type: 'conjunction' })
    .format(people.map(({ name }) => name));
  const missing = data.partners.filter(person => person.timePrecision === 'unknown').map(person => person.name);
  const timeNote = missing.length ? c.compatBirthTimeNeeded.replace('{pair}', () =>
    new Intl.ListFormat(locale, { type: 'conjunction' }).format(missing)) : undefined;
  const chip = (item: { band: string; tone: 'natural' | 'good' | 'care' }) => ({
    label: item.band, tone: item.tone,
  });
  const titles = [
    c.compatSharedValues, c.compatFamilyGrowth, c.compatEnergy, c.compatMutualPull,
    c.compatWellbeing, c.compatCloseness, c.compatFriendship, c.compatTemperament,
  ];
  const ideas = {
    conversation: { icon: 'chat', title: c.compatConversation },
    calendar: { icon: 'calday', title: c.compatCalendarIdea },
    pause: { icon: 'pause', title: c.compatPauseWord },
    sunMoon: { icon: 'sun', title: c.compatSunMoonIdea },
  } as const;

  return {
    people,
    title,
    systems: [c.compatVedicSystem, feed?.western && c.compatWestern, feed?.numerology && c.compatNumerology]
      .filter(Boolean).join(' · '),
    ask: c.compatAskLive.replace('{pair}', () => title),
    glance: feed?.band && feed.tone ? {
      title: feed.band,
      overview: feed.overview ?? '',
      chips: [chip({ band: feed.band, tone: feed.tone })],
      note: c.compatLiveBandNote,
      ai: Boolean(feed.aiLine),
    } : undefined,
    timeNote,
    checks: (feed?.checks ?? []).map((item, index) => ({
      title: titles[index], summary: item.sentence ?? '', band: chip(item),
    })),
    mars: feed?.additional ? { together: feed.additional.sentence ?? '', band: chip(feed.additional) } : undefined,
    western: feed?.western?.map((item, index) => ({
      title: [c.compatSun, c.compatMoon, c.compatVenus][index],
      summary: item ? '' : timeNote ?? '',
      band: item ? chip(item) : undefined,
    })) ?? [],
    life: feed?.numerology ? { band: chip(feed.numerology) } : undefined,
    ideas: (feed?.ideas ?? []).map(({ kind, sentence, ai }) => ({ ...ideas[kind], summary: sentence, ai })),
  };
}
