import { expect, it } from 'vitest';
import { views } from '../../scripts/period-views';
import {
  label,
  message,
  reading,
} from '../../packages/interpretation/src/period-copy';

it('keeps the deciding evidence visible through a week of localized reading history', async () => {
  const days = new Map<string, string>();
  let checked = 0;
  for await (const { name, date, period, locale, lines } of views('pack')) {
    const tone = lines.find((l) => l.path === 'tone')!.text;
    if (period === 'day') {
      days.set([name, date, locale].join('/'), tone);
      const key = (
        {
          Asha10: 'vedic.transits.moon-moon-house-9',
          Dev10: 'vedic.transits.moon-moon-house-12',
          Meera07: 'star-caution',
          Kabir10: 'star-caution',
        } as Record<string, string>
      )[name + date.slice(-2)];
      if (key) {
        expect(tone).toBe(label('tone/Take care', locale));
        const cautions =
          key === 'star-caution'
            ? [1, 2].map((i) =>
                message(
                  'modules/home/copy.yaml#messages/star-caution-' + i,
                  locale,
                ),
              )
            : [reading('vedic', key, locale)!];
        expect(
          lines.some(
            (l) =>
              l.path.endsWith('.text') &&
              cautions.some((c) => l.text.includes(c)),
          ),
        ).toBe(true);
        expect(
          lines
            .filter((l) => l.path.endsWith('.text'))
            .flatMap((l) => l.evidence.sources)
            .some(
              (s) =>
                s.factor === 'sunrise-activity' &&
                s.evidence.at(-1)?.startsWith('good-'),
            ),
        ).toBe(false);
        checked++;
      }
      if (name === 'Meera' && date.endsWith('-08')) {
        const areaText = {
          en: 'Familiar themes around Career & work and Learning & growth may come up again.',
          kn: 'ವೃತ್ತಿ ಮತ್ತು ಕೆಲಸ, ಕಲಿಕೆ ಮತ್ತು ಬೆಳವಣಿಗೆ ಮುಂತಾದ ಪರಿಚಿತ ವಿಚಾರಗಳು ಮತ್ತೆ ಗಮನಕ್ಕೆ ಬರಬಹುದು.',
          hi: 'करियर और काम, पढ़ाई और प्रगति जैसी कुछ परिचित बातें फिर सामने आ सकती हैं।',
        };
        expect(lines.some(l => l.text.includes(areaText[locale]))).toBe(true);
      }
      if (name === 'Dev' && ['05', '08', '10'].includes(date.slice(-2)))
        expect(lines.some((l) => l.path === 'bySystem.vedic.0.text')).toBe(
          true,
        );
      if (name === 'Kabir' && date.endsWith('-08')) {
        const id = 'western.transit-pairs.mercury-venus-tension';
        expect(tone).toBe(label('tone/Steady', locale));
        expect(
          lines
            .find((l) => l.path === 'tone')!
            .evidence.sources.some(
              (s) => s.readingId === id && s.factor === 'opposition',
            ),
        ).toBe(true);
        expect(
          lines.some(
            (l) =>
              l.path.endsWith('.text') &&
              l.text.includes(reading('western', id, locale)!),
          ),
        ).toBe(true);
      }
    }
    if (period === 'week') {
      const strip = lines.filter((l) => /^strip\.\d\.tone$/.test(l.path));
      expect(strip).toHaveLength(7);
      for (const row of strip) {
        const date = lines.find(
          (l) => l.path === row.path.replace('.tone', '.date'),
        )!.text;
        expect(row.text).toBe(days.get([name, date, locale].join('/')));
      }
      if (['Kabir', 'Meera'].includes(name))
        expect(tone).toBe(label('tone/Steady', locale));
    }
  }
  expect(checked).toBe(12);
}, 60000);
