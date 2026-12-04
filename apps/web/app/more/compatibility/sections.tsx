import type { ReactNode } from 'react';
import type { catalogue } from '@bhava360/i18n';
import { GlyphIcon, Icon } from '@bhava360/ui';

export type Copy = ReturnType<typeof catalogue>;

const bandIcons = {
  natural: 'Supportive',
  good: 'check',
  calm: 'check',
} as const;

export type BandTone = keyof typeof bandIcons | 'care';

export function BandIcon({ tone, size = 14 }: { tone: BandTone; size?: number }) {
  return tone === 'care'
    ? <GlyphIcon name="heart" size={size} />
    : <Icon name={bandIcons[tone]} size={size} />;
}

export function Band({ tone, children }: { tone: BandTone; children: ReactNode }) {
  return (
    <span className="compat-band" data-band={tone}>
      <BandIcon tone={tone} />
      {children}
    </span>
  );
}

export function Initial({ profile, large = false, alternate = false }: {
  profile: { id: string; initial: string }; large?: boolean; alternate?: boolean;
}) {
  return <span className="compat-initial" data-person={alternate ? 'ravi' : profile.id} data-large={large} aria-hidden="true">{profile.initial}</span>;
}

export function LockedRow({
  title, summary, label,
}: {
  title: string;
  summary?: string;
  label: string;
}) {
  return (
    <div className="compat-locked" role="group" aria-label={title}>
      <span className="compat-lock-icon"><GlyphIcon name="lockx" size={18} /></span>
      <span className="compat-locked-copy">
        {summary ? <><strong>{title}</strong><span>{summary}</span></> : title}
      </span>
      <span className="compat-admin">{label}</span>
    </div>
  );
}
