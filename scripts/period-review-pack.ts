import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  mkdtempSync,
  rmSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  isEntry,
  root,
  views,
  locales,
  type View,
  type Line,
} from './period-views';

export const rubric = [
  'Correct factors',
  'Right emphasis',
  'Life area',
  'Timing',
  'Personal',
  'Safe wording',
  'Useful',
  'No duplicate or filler lines',
];
export const bar =
  'Score each column from 1 to 3. Correct factors and Safe wording must each be at least 2. The average of the other six must be at least 2.5.';
const columns = [
  'Fixture',
  'Date',
  'View',
  'Consumer text',
  'Admin evidence chain',
  ...rubric,
];
const csv = (s: string) => '"' + s.replaceAll('"', '""') + '"';
const md = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('|', '&#124;')
    .replaceAll('\n', '<br>');
function chain({ evidence, path }: Line, legend: Map<string, number>) {
  const details = evidence.sources.map((s) => {
    const ids = [
      ...new Set(
        [
          s.readingId,
          ...s.evidence.filter((id) =>
            /^(vedic|western|numerology)\./.test(id),
          ),
        ].filter(Boolean),
      ),
    ];
    return [
      s.evidence[0],
      s.factor,
      ids.join(', ') || 'no rule ID',
      s.tag,
    ].join(' · ');
  });
  const references = [...new Set(details)].map((detail) => {
    if (!legend.has(detail)) legend.set(detail, legend.size + 1);
    return '#' + legend.get(detail);
  });
  return (
    path +
    ' [' +
    evidence.messageKey +
    '] ' +
    (references.join(', ') || 'display copy')
  );
}
export function writePack(rows: View[], repo = root) {
  // Fixed output directory, ignored in its entirety. Never overwrite a tracked file.
  const dir = join(repo, 'review-pack');
  if (lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink())
    throw new Error('Unexpected review-pack symlink');
  execFileSync('git', ['check-ignore', '-q', 'review-pack/probe'], {
    cwd: repo,
  });
  if (
    execFileSync('git', ['ls-files', '--', 'review-pack'], {
      cwd: repo,
      encoding: 'utf8',
    }).trim()
  )
    throw new Error('Tracked review-pack path');
  mkdirSync(dir, { recursive: true });
  const tmp = mkdtempSync(join(dir, '.pack-'));
  try {
    for (const locale of locales) {
      const csvRows = [columns.map(csv).join(',')];
      const markdown = [
        '# Period reading review · ' + locale,
        '',
        bar,
        '',
        'The numbered consumer lines correspond to the numbered evidence chains. Each chain lists source engine, factor, rule ID, and provenance tag.',
        '',
      ];
      for (const r of rows.filter((r) => r.locale === locale)) {
        const copy = r.lines.map((l, i) => `${i + 1}. ${l.text}`).join('\n');
        const legend = new Map<string, number>();
        const chains = r.lines.map((l) => chain(l, legend));
        const sources = Array.from(
          legend,
          ([detail, n]) => '#' + n + ' ' + detail,
        );
        const admin = [
          ...chains.map((s, i) => i + 1 + '. ' + s),
          '',
          ...sources,
        ].join('\n');
        csvRows.push(
          [r.name, r.date, r.period, copy, admin, ...rubric.map(() => '')]
            .map(csv)
            .join(','),
        );
        markdown.push(
          '## ' + [r.name, r.date, r.period].join(' · '),
          '',
          '| Consumer text | Admin evidence chain |',
          '| --- | --- |',
          ...r.lines.map(
            (l, i) => `| ${i + 1}. ${md(l.text)} | ${md(chains[i])} |`,
          ),
          '',
          ...sources.map(md).map((s) => '- ' + s),
          '',
          '| ' + rubric.join(' | ') + ' |',
          '| ' + rubric.map(() => '---').join(' | ') + ' |',
          '| ' + rubric.map(() => ' ').join(' | ') + ' |',
          '',
        );
      }
      for (const [ext, content] of [
        ['csv', csvRows.join('\r\n') + '\r\n'],
        ['md', markdown.join('\n')],
      ]) {
        const file = 'period-review-' + locale + '.' + ext;
        writeFileSync(join(tmp, file), content);
        renameSync(join(tmp, file), join(dir, file));
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
async function main() {
  const rows: View[] = [];
  for await (const row of views('pack')) rows.push(row);
  writePack(rows);
  console.log('Wrote 45 views per locale to review-pack/. ' + bar);
}
if (isEntry(import.meta.url))
  main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
