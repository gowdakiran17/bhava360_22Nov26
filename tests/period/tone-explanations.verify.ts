import { expect, it } from 'vitest';
import { views } from '../../scripts/period-views';
import {
  label,
  message,
  reading,
} from '../../packages/interpretation/src/period-copy';

it('keeps the deciding evidence visible through a week of localized reading history', async () => {
  const days = new Map<string, string>();
  const devHeadlines = new Map<string, string>();
  let checked = 0;
  for await (const { name, date, period, locale, lines } of views('pack')) {
    const tone = lines.find((l) => l.path === 'tone')!.text;
    if (period === 'day') {
      days.set([name, date, locale].join('/'), tone);
      const key = (
        {
          // Lahiri Moon at birth 308.87°, at Bengaluru sunrise 289° (twelfth from Aquarius).
          Asha10: 'vedic.transits.moon-moon-house-12',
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
      if (name === 'Kabir' && date.endsWith('-10')) {
        const caution = lines.find(
          (l) =>
            l.evidence.messageKey === 'star-caution-1' &&
            l.path.endsWith('.text'),
        );
        expect(caution?.text).toBe(
          {
            en: 'Today may suit familiar tasks more than new beginnings.',
            kn: 'ಇಂದು ಹೊಸ ಆರಂಭಗಳಿಗಿಂತ ಪರಿಚಿತ ಕೆಲಸಗಳು ಹೆಚ್ಚು ಸೂಕ್ತವಾಗಬಹುದು.',
            hi: 'आज नई शुरुआत की बजाय जाने-पहचाने काम ज़्यादा सहज लग सकते हैं।',
          }[locale],
        );
      }
      if (name === 'Meera' && date.endsWith('-07')) {
        expect(
          lines.some(
            (l) =>
              l.text ===
              {
                en: "You can keep today's plans modest and leave room to adjust.",
                kn: 'ಇಂದಿನ ಯೋಜನೆಗಳನ್ನು ಸರಳವಾಗಿಟ್ಟುಕೊಂಡು, ಬದಲಾವಣೆಗಳಿಗೂ ಸ್ವಲ್ಪ ಜಾಗ ಬಿಡಬಹುದು.',
                hi: 'आज योजनाएँ थोड़ी सीमित रखने से बदलाव के लिए जगह बनी रह सकती है।',
              }[locale],
          ),
        ).toBe(true);
      }
      if (name === 'Dev') {
        const headline = lines.find((l) => l.path === 'headline.text')!.text;
        if (date.endsWith('-09')) devHeadlines.set(locale, headline);
        if (date.endsWith('-10'))
          expect(headline).not.toBe(devHeadlines.get(locale));
      }
      if (name === 'Meera' && date.endsWith('-08')) {
        const areaText = {
          en: 'Familiar themes around work and learning may come up again.',
          kn: 'ಇಂದು ಚಂದ್ರನು ನಿಮ್ಮ ಜನ್ಮ ಜಾತಕದಲ್ಲಿ ಸೂರ್ಯ, ಬುಧ, ಶುಕ್ರ ಮತ್ತು ಕೇತು ಇರುವ ರಾಶಿಯಲ್ಲಿ ಸಂಚರಿಸುತ್ತಿದ್ದಾನೆ. ಕೆಲಸ ಮತ್ತು ಕಲಿಕೆ ವಿಷಯದಲ್ಲಿ ಪರಿಚಿತ ವಿಚಾರಗಳು ಮತ್ತೆ ಗಮನಕ್ಕೆ ಬರಬಹುದು.',
          hi: 'आज चंद्रमा आपकी जन्म कुंडली में सूर्य, बुध, शुक्र और केतु वाली राशि से गुज़र रहा है। काम और पढ़ाई से जुड़ी कुछ जानी-पहचानी बातें फिर सामने आ सकती हैं।',
        };
        expect(lines.some((l) => l.text.includes(areaText[locale]))).toBe(true);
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
              l.text ===
                {
                  en: 'Mercury asks for balance with your birth Venus. You can ask about preferences before settling the menu together.',
                  kn: 'ಬುಧ ಮತ್ತು ನಿಮ್ಮ ಜನ್ಮದ ಶುಕ್ರನ ನಡುವೆ ಸಮತೋಲನ ಬೇಡುವ ಸಂಬಂಧ. ಜೊತೆಯಾಗಿ ಊಟದ ಪಟ್ಟಿ ಮಾಡುವ ಮುನ್ನ ಅಭಿರುಚಿಗಳನ್ನು ಕೇಳಬಹುದು.',
                  hi: 'बुध का आपकी जन्म-कुंडली के शुक्र से ऐसा संबंध बनता है जो संतुलन माँगता है। मिलकर खाने की सूची बनाने से पहले सबकी पसंद पूछ सकते हैं।',
                }[locale],
          ),
        ).toBe(true);
      }
    }
    if (period === 'week') {
      if (['Dev', 'Ravi'].includes(name))
        expect(
          lines.find((l) => l.path === 'headline.text')?.evidence.messageKey,
        ).toBe('easiest-week-day');
      for (const l of lines.filter((l) => /^bestDays\.\d+$/.test(l.path))) {
        expect(days.get([name, l.text, locale].join('/'))).toBe(
          label('tone/Supportive', locale),
        );
        if (name === 'Kabir') expect(l.text).toBe('2027-01-06');
      }
      if (['Meera', 'Ravi', 'Kabir'].includes(name)) {
        const best = lines.find((l) => l.path === 'bestDaysLine.text')!;
        expect(best.text).not.toContain(
          label('life-areas/catalog.yaml#spirituality', locale),
        );
        for (const source of best.evidence.sources)
          expect(
            source.lifeAreas.some((a) =>
              best.text.includes(
                label('life-areas/catalog.yaml#' + a, locale)!,
              ),
            ),
          ).toBe(true);
      }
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
