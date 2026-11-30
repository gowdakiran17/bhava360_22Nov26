import { expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs';
import { lintText, kbCopy } from '../../scripts/period-copy-lint';
import {
  locales,
  views,
  type Locale,
  type View,
} from '../../scripts/period-views';
import { bar, rubric, writePack } from '../../scripts/period-review-pack';

const cases: Record<Locale, [string, ...string[]]> = {
  en: [
    'You may take a little more time today.',
    'Bad luck', 'natal point', 'Midheaven', 'rising', '{unknown}', '{Planet}',
    'A green rating',
    'A score of five',
    'Buy a gemstone.',
    'Tara and vedha',
    'Try a different route. You may have time.',
  ],
  kn: [
    'ಇಂದು ಸ್ವಲ್ಪ ಸಮಯ ತೆಗೆದುಕೊಳ್ಳಬಹುದು.',
    'ಇಂದು ಅಪಾಯ', 'ವಾಚನ', 'ಬೆಂಬಲದಾಯಕ',
    'ಕೆಂಪು ಮಟ್ಟ',
    'ಶೇಕಡ ಹತ್ತು',
    'ರತ್ನ ಧರಿಸಿ',
    'ಚಂದ್ರಾಷ್ಟಮ',
    'ಮೊದಲ ಸಾಲನ್ನು ಬರೆಯಿರಿ.',
  ],
  hi: [
    'आज कुछ समय ले सकते हैं।',
    'यह खतरा है।', 'पाठ', 'सहायक',
    'लाल रेटिंग',
    'पाँच प्रतिशत',
    'रत्न पहनें।',
    'चंद्राष्टम',
    'आज थोड़ा आराम करें।',
  ],
};
it.each(locales)(
  'lints consumer sentences and missing copy in %s',
  (locale) => {
    const [good, ...bad] = cases[locale];
    expect(lintText(locale, good)).toEqual([]);
    for (const value of [...bad, '✦ AI', '75%', undefined, '  '])
      expect(lintText(locale, value), String(value)).not.toEqual([]);
  },
);
it('allows the Hindi word for a page in writing advice', () => {
  expect(lintText('hi', 'आप एक पन्ना लिख सकते हैं।')).toEqual([]);
  expect(lintText('hi', 'ध्यान रखें', true)).toEqual([]);
  expect(lintText('en', 'Take care', true)).toEqual([]);
  expect(lintText('en', 'Take a risk', true)).toContain('advice needs may/can');
});
it('enumerates the home variants and Western and numerology readings in every required locale', () => {
  const copy = [...kbCopy()];
  for (const id of [
    'modules/home/copy.yaml#Supportive-1',
    'modules/home/composer.yaml#agreement-1',
    'western.transit-pairs.moon-sun-harmonious',
    'numerology.pythagorean.personal-day-1',
  ]) {
    expect(copy.filter((c) => c.key === id).map((c) => c.locale)).toEqual(
      locales,
    );
  }
});
it('writes 45 independently scorable views per locale exclusively in the ignored pack directory', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'period-pack-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: tmp, encoding: 'utf8' });
  try {
    git('init', '-q');
    writeFileSync(join(tmp, '.gitignore'), '/review-pack/\n');
    git('add', '.gitignore');
    const rows: View[] = [];
    for await (const r of views('pack')) rows.push(r);
    writePack(rows, tmp);
    expect(readdirSync(join(tmp, 'review-pack')).sort()).toEqual(
      locales
        .flatMap((l) =>
          ['csv', 'md'].map((ext) => 'period-review-' + l + '.' + ext),
        )
        .sort(),
    );
    for (const l of locales) {
      const file = join(tmp, 'review-pack', 'period-review-' + l);
      const csv = JSON.parse(
        execFileSync(
          'python3',
          [
            '-c',
            'import csv,json,sys; print(json.dumps(list(csv.reader(open(sys.argv[1], encoding="utf8", newline="")))))',
            file + '.csv',
          ],
          { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
        ),
      ) as string[][];
      expect(csv[0]).toEqual([
        'Fixture',
        'Date',
        'View',
        'Consumer text',
        'Admin evidence chain',
        ...rubric,
      ]);
      const records = csv.slice(1);
      expect(records).toHaveLength(45);
      for (const name of ['Asha', 'Ravi', 'Meera', 'Kabir', 'Dev']) {
        const group = records.filter((r) => r[0] === name);
        expect(group.map((r) => r[2])).toEqual([
          ...Array(7).fill('day'),
          'week',
          'month',
        ]);
        const days = group.slice(0, 7).map((r) => Date.parse(r[1]));
        for (let i = 1; i < 7; i++)
          expect(days[i] - days[i - 1]).toBe(86400000);
      }
      for (const r of records) {
        expect(r.slice(5)).toEqual(rubric.map(() => ''));
        expect(r[3].length).toBeGreaterThan(0);
        expect(r[4]).toMatch(/vedic-(today|week|month)/);
        expect(r[4]).toContain('numerology.pythagorean.');
      }
      const md = readFileSync(file + '.md', 'utf8');
      expect(md).toContain(bar);
      expect(md.match(/^## /gm)).toHaveLength(45);
    }
    expect(git('ls-files', '--others', '--exclude-standard')).toBe('');
    expect(git('diff', '--name-only')).toBe('');
    git('add', '-f', 'review-pack/period-review-en.md');
    expect(() => writePack(rows, tmp)).toThrow('Tracked review-pack');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}, 60000);
