import { catalogue, type Locale } from '@bhava360/i18n';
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
    const instant = birthInstantUtc || birthInstants[id];
    const date = instant ? new Date(instant) : null;
    const day = date && new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
      day: 'numeric', month: 'short', year: 'numeric', timeZone,
    }).format(date);
    const time = !date || timePrecision === 'unknown' ? null : new Intl.DateTimeFormat(locale, {
      hour: 'numeric', minute: '2-digit', timeZone, hour12: true,
    }).format(date);
    return {
      id, name, initial: Array.from(name)[0],
      birth: [day, time, city].filter(Boolean).join(' · '),
      moon: birthStar ? c.compatBirthStar.replace('{star}', birthStar) : c.comingSoon,
    };
  };
  const people = [person(data.partners[0]), person(data.partners[1])] as const;
  const title = new Intl.ListFormat(locale, { style: 'short', type: 'conjunction' })
    .format(people.map(({ name }) => name));
  return {
    people,
    title,
    systems: c.compatLiveSystems,
    ask: c.compatAskLive.replace('{pair}', () => title),
    technicalSummary: c.compatLiveTechnical,
    glance: {
      title: feed?.band ?? c.comingSoon,
      overview: feed?.overview ?? '',
      chips: feed ? [{ label: feed.band, tone: feed.tone }] : [],
      note: c.compatLiveBandNote,
      ai: Boolean(feed?.aiLine),
    },
    checks: [
      c.compatSharedValues, c.compatFamilyGrowth, c.compatEnergy, c.compatMutualPull,
      c.compatWellbeing, c.compatCloseness, c.compatFriendship, c.compatTemperament,
    ].map((title) => ({ title, summary: c.comingSoon })),
    western: [c.compatSun, c.compatMoon, c.compatVenus]
      .map((title) => ({ title, summary: c.comingSoon })),
    ideas: (['pause', 'calday', 'chat', 'sun'] as const).map((icon, index) => ({
      icon,
      title: index === 0 && feed?.idea ? c.compatConversation : c.comingSoon,
      summary: index === 0 ? feed?.idea ?? '' : '',
    })),
  };
}
