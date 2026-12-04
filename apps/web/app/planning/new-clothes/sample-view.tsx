import { catalogue, type Locale } from '@bhava360/i18n';
import { NewClothes } from './new-clothes';
import { compactDay, planDays, sample, type CompactView } from './sample';

export function SampleNewClothes({ locale, keepLocale, view, unavailableDay }: {
  locale: Locale;
  keepLocale?: boolean;
  view: 'plan' | CompactView;
  unavailableDay?: boolean;
}) {
  const c = catalogue(locale);
  const props = { locale, keepLocale, unavailableDay, sample: true };
  if (view === 'plan') return <NewClothes {...props} view={view} place={c.homeTimesPlace} content={{
    date: c.clothesToday,
    title: c.clothesPlanTitle,
    verdict: c.clothesGoodDay,
    windows: [
      { label: c.clothesUttara, time: c.clothesUttaraTime, description: c.clothesHealth },
      { label: c.clothesHasta, time: c.clothesHastaTime, description: c.clothesSuccess },
    ],
    note: c.clothesWhyDetail,
    upcomingTitle: c.clothesNext,
    upcoming: planDays(c).map(day => ({ ...day, detail: c.clothesBothSupportive })),
  }} />;
  return <NewClothes {...props} view={view} place={c.clothesPanchangPlace} content={{
    ...compactDay(c, view), localDate: sample[view].date, city: c.meBengaluru,
  }} />;
}
