'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { learnTopics } from './topic-data';
import { GlyphIcon, Sheet } from '@bhava360/ui';
import { ToolsShell } from '../tools-shell';

export function LearnTopics({ locale, topics, children }: { children: React.ReactNode; locale: Locale; topics: ReturnType<typeof learnTopics> }) {
  const c = catalogue(locale);
  const [active, setActive] = useState<number | null>(null);
  const showing = active === null ? undefined : topics[active];
  return <ToolsShell title={c.toolsLearn} locale={locale} back="/more">
    <div className="more-support-card">
      {topics.map(({ title, subtitle }, index) => <button className="more-support-row" type="button" key={title}
        onClick={() => setActive(index)}>
        <span className="more-support-copy"><strong>{title}</strong><span className="more-description">{subtitle}</span></span>
        <GlyphIcon name="chev" size={16} />
      </button>)}
    </div>
    <div className="learn-shell">{children}</div>
    <Sheet title={showing?.title ?? ''} open={!!showing} onClose={() => setActive(null)} closeLabel={c.closeSheet}>
      <p>{showing?.body ?? c.readingMissing}</p>
    </Sheet>
  </ToolsShell>;
}
