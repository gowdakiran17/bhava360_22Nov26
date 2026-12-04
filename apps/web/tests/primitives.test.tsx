import { renderToStaticMarkup as render } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { catalogue, type Locale } from '@bhava360/i18n';
import {
  AIBadge,
  AINote,
  Button,
  DatePicker,
  FitLabel,
  GlyphIcon,
  Select,
  TextField,
  Toggle,
  TraditionalNote,
} from '@bhava360/ui';
describe.each(['en', 'kn', 'hi'] as Locale[])('%s primitives', (locale) => {
  const c = catalogue(locale);
  it('pairs each fit word with its distinct glyph', () => {
    const output = (['harmonious', 'neutral', 'different'] as const).map(
      (kind) => render(<FitLabel kind={kind} locale={locale} />),
    );
    for (const [i, key] of (
      ['dsHarmonious', 'dsNeutral', 'dsDifferent'] as const
    ).entries())
      expect(output[i]).toContain(c[key]);
    expect(
      new Set(output.map((s) => s.match(/<svg.*?<\/svg>/)?.[0])).size,
    ).toBe(3);
  });
  it('reserves the AI marker for nonempty AI notes', () => {
    expect(render(<AIBadge label="" />)).toBe('');
    expect(render(<AINote locale={locale}> </AINote>)).toBe('');
    const note = render(<AINote locale={locale}>{c.devGalleryText}</AINote>);
    expect(note).toContain('>' + c.dsAIReading + '</span><p>');
    expect(note.match(/✦/g)).toHaveLength(1);
    expect(note).not.toContain('<strong>');
    expect(render(<TraditionalNote locale={locale} />)).not.toContain('✦');
  });
  it('uses labelled native fields and exposes switch and busy states', () => {
    expect(render(<DatePicker label={c.dsDate} />)).toContain('type="date"');
    expect(render(<TextField label={c.dsName} error={c.invalid} />)).toContain(
      'aria-invalid="true"',
    );
    expect(render(<Select label={c.dsName} />)).toContain('<select');
    expect(
      render(<Toggle checked label={c.dsList} onChange={() => {}} />),
    ).toContain('aria-checked="true"');
    expect(render(<Button loading>{c.dsSave}</Button>)).toMatch(
      /disabled="".*aria-busy="true"/,
    );
    expect(render(<GlyphIcon name="nav-home" />)).toContain('0 0 24 24');
  });
});

import CanonicalGallery from '../app/design-system/page';
import DevGallery from '../app/dev/gallery/page';
it('both production gallery routes throw the Next 404 before loading gallery data', async () => {
  vi.stubEnv('APP_ENV', 'production');
  try {
    for (const page of [CanonicalGallery, DevGallery])
      await expect(
        page({ searchParams: Promise.resolve({ screen: 'me' }) }),
      ).rejects.toMatchObject({
        digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
      });
  } finally {
    vi.unstubAllEnvs();
  }
});
