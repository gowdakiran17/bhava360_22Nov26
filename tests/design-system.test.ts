import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
// @ts-expect-error The CSS colour keyword dictionary has no declaration file.
import colorNames from 'color-name';
import { ToneTag, tones } from '../packages/ui/src/components';
import { galleryEnabled } from '../apps/web/app/dev/gallery/access';
const tokenFile = 'packages/ui/src/tokens.css';
const tokens = readFileSync(tokenFile, 'utf8');
const named = Object.keys(colorNames).join('|');
function scan(path: string): string[] {
  return readdirSync(path, { withFileTypes: true }).flatMap((e) => {
    const file = join(path, e.name);
    if (e.isDirectory()) return scan(file);
    if (file === tokenFile || !/\.(ts|tsx|css|svg)$/.test(file)) return [];
    const text = readFileSync(file, 'utf8');
    const literals =
      /#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})\b|\b(?:rgba?|hsla?)\s*\(/i;
    const keywords = new RegExp('(?<![\\w-])(?:' + named + ')(?![\\w-])', 'i');
    return text
      .split('\n')
      .flatMap((line, i) =>
        literals.test(line) || keywords.test(line)
          ? [file + ':' + (i + 1)]
          : [],
      );
  });
}
it('keeps colour literals inside tokens.css', () =>
  expect([...scan('packages/ui/src'), ...scan('apps/web/app')]).toEqual([]));
it('permits the gallery only in local development and test', () => {
  for (const env of ['production', 'staging', '', undefined])
    expect(galleryEnabled(env)).toBe(false);
  for (const env of ['development', 'test'])
    expect(galleryEnabled(env)).toBe(true);
});
it('accepts the three localized tone identities', () => {
  expect(tones).toEqual(['Supportive', 'Steady', 'Take care']);
  expect(() => ToneTag({ tone: 'other' as never, locale: 'en' })).toThrow();
});
function luminance(hex: string) {
  return [0, 2, 4].reduce((sum, offset, i) => {
    const x = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return (
      sum +
      [0.2126, 0.7152, 0.0722][i] *
        (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
it.each(['light', 'dark'])('%s token text pairs meet AA', (theme) => {
  const block = tokens.split('[data-theme="' + theme + '"] {')[1].split('}')[0];
  const palette = Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*#([\da-f]+)/gi)].map((m) => [
      m[1],
      luminance(m[2]),
    ]),
  );
  const pairs: Record<string, string[]> = {
    ink: ['card', 'card2', 'page', 'hero1', 'hero2', 'ask-surface', 'ask-today', 'ask-chrome', 'me-page-top', 'me-hero-top', 'me-about-start', 'me-option-selected', 'more-page', 'more-header', 'more-panel', 'more-panchang-tint'],
    ink2: ['card', 'card2', 'hero1', 'hero2', 'goodbg', 'calmbg', 'carebg', 'pan-ai-surface', 'me-hero-top', 'me-option-selected', 'more-panel', 'more-page', 'more-panchang-tint', 'more-status-bg'],
    muted: ['card', 'card2', 'navbg'],
    plum: ['card', 'navon', 'plumfill', 'more-panel'],
    card: ['plum'],
    goldtext: ['chip', 'ask-surface', 'ask-today', 'page', 'me-about-start', 'more-status-bg', 't-love', 'more-panel'],
    'ask-on-bubble': ['ask-bubble', 'ask-bubble-end', 'ask-send-end', 'plum'],
    good: ['goodbg', 'gt', 'card', 'card2'],
    calm: ['calmbg', 'card', 'card2'],
    care: ['carebg', 'card'],
  };
  for (const key of ['ink', 'ink2'])
    pairs[key].push(...Object.keys(palette).filter((k) => k.startsWith('t-')));
  for (const [a, list] of Object.entries(pairs))
    for (const b of list) {
      const values = [palette[a], palette[b]].sort((x, y) => y - x);
      expect(
        (values[0] + 0.05) / (values[1] + 0.05),
        a + '/' + b,
      ).toBeGreaterThanOrEqual(4.5);
    }
});

it('has the same base palette for both explicit themes and the system fallback', () => {
  const declarations = (block: string) =>
    Object.fromEntries(
      [...block.matchAll(/(--[\w-]+):\s*(#[a-f\d]+);/gi)].map((m) => [
        m[1],
        m[2],
      ]),
    );
  const explicit = (name: string) =>
    declarations(
      tokens.split('[data-theme="' + name + '"] {')[1].split('}')[0],
    );
  const light = explicit('light'),
    dark = explicit('dark');
  expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort());
  expect(
    declarations(
      tokens.split('@media (prefers-color-scheme: dark)')[1].split('}')[0],
    ),
  ).toEqual(dark);
  expect(tokens).toMatch(/--tap:\s*44px/);
});

it.each(['light', 'dark'])('keeps all fit and note roles AA in %s', (theme) => {
  const palette = Object.fromEntries(
    [
      ...tokens
        .split('[data-theme="' + theme + '"] {')[1]
        .split('}')[0]
        .matchAll(/--([\w-]+):\s*#([a-f\d]+);/gi),
    ].map((m) => [m[1], luminance(m[2])]),
  );
  function resolve(token: string) {
    const alias = tokens.match(
      new RegExp('--' + token + ':\\s*var\\(--([\\w-]+)\\)'),
    )?.[1];
    if (!alias) throw new Error('Unresolved ' + token);
    return palette[alias];
  }
  for (const role of [
    'fit-harmonious',
    'fit-neutral',
    'fit-different',
    'ai',
    'trad',
  ]) {
    const [bright, dim] = [resolve(role + '-fg'), resolve(role + '-bg')].sort(
      (a, b) => b - a,
    );
    expect((bright + 0.05) / (dim + 0.05), role).toBeGreaterThanOrEqual(4.5);
  }
});
