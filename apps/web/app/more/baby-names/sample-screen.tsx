'use client';

import type { Locale } from '@bhava360/i18n';
import { BabyNames, type View } from './baby-names';
import { GalleryData } from './gallery-data';
import * as sample from './sample';

export function BabyNamesSample({
  locale,
  initial,
  root,
}: {
  locale: Locale;
  initial?: View;
  root?: string;
}) {
  return (
    <GalleryData.Provider value={sample}>
      <BabyNames locale={locale} initial={initial} root={root} />
    </GalleryData.Provider>
  );
}
