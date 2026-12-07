import { catalogue, type Locale } from '@bhava360/i18n';
import { glossaryMeaning } from '@bhava360/interpretation';

export function learnTopics(locale: Locale) {
  const c = catalogue(locale);
  const duration = (count: number) => c.toolsMinutes.replace('{count}', new Intl.NumberFormat(locale).format(count));
  return [
    { title: c.toolsNakshatra, subtitle: duration(3), body: glossaryMeaning('nakshatra', locale) },
    { title: c.toolsRahuKalam, subtitle: duration(2), body: glossaryMeaning('rahu-kalam', locale) },
    { title: c.toolsDasha, subtitle: duration(4), body: c.moreLearnDasha },
    { title: c.toolsZodiacDifference, subtitle: duration(3), body: c.toolsTropical },
    { title: c.toolsMethod, subtitle: c.toolsOurMethod, body: c.toolsBirthMethod },
  ];
}
