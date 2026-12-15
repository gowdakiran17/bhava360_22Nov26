import type { ReactNode } from 'react';
import { Button, GlyphIcon, type GlyphName } from '@bhava360/ui';
import { languages, type Copy } from './copy';

export function Action({
  children,
  icon,
  secondary = false,
  onClick,
}: {
  children: ReactNode;
  icon?: GlyphName;
  secondary?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      className={'button names-action' + (secondary ? ' names-outline' : '')}
      onClick={onClick}
    >
      {icon && <GlyphIcon name={icon} size={17} />}
      {children}
    </Button>
  );
}

export function Row({
  icon,
  title,
  detail,
  field = false,
  tone,
  href,
  onClick,
}: {
  icon: GlyphName;
  title: string;
  detail: string;
  field?: boolean;
  tone?: string;
} & (
  | { href: string; onClick?: never }
  | { href?: never; onClick?: () => void }
)) {
  const content = (
    <>
      <span className="names-row-icon" data-tone={tone}>
        <GlyphIcon name={icon} size={19} />
      </span>
      <span className="names-row-copy">
        <strong>{title}</strong>
        <span>{detail}</span>
      </span>
      {(href || onClick) && <GlyphIcon name="chev" size={17} />}
    </>
  );
  const className = field ? 'names-row names-field' : 'names-row';
  return href ? (
    <a className={className} href={href}>
      {content}
    </a>
  ) : onClick ? (
    <button className={className} type="button" onClick={onClick}>
      {content}
    </button>
  ) : <div className={className}>{content}</div>;
}

export function Note({
  children,
  icon = 'info',
}: {
  children: ReactNode;
  icon?: GlyphName;
}) {
  return (
    <p className="names-note">
      <GlyphIcon name={icon} size={16} />
      <span>{children}</span>
    </p>
  );
}

export function Consent({ c }: { c: Copy }) {
  return <Note>{c.namesConsent}</Note>;
}

export function Pill({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className="names-pill" data-tone={tone}>
      {children}
    </span>
  );
}

export function FilterChip({
  children,
  count,
  selected,
  onClick,
}: {
  children: ReactNode;
  count?: number | string;
  selected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="names-chip"
      type="button"
      aria-pressed={selected}
      onClick={onClick}
    >
      {children}
      {count !== undefined && <span>{count}</span>}
    </button>
  );
}

export function ScriptCards({
  c,
  values,
  compact = false,
  unavailable,
}: {
  c: Copy;
  values: Record<keyof typeof languages, string | null>;
  compact?: boolean;
  unavailable?: string;
}) {
  return (
    <div
      className={'names-scripts' + (compact ? ' names-scripts-compact' : '')}
    >
      {(['en', 'kn', 'hi'] as const).map((lang) => (
        <div className="names-script" key={lang}>
          <strong className="display" lang={lang}>{values[lang] ?? '–'}</strong>
          <span title={values[lang] === null ? c[languages[lang]] : undefined}>
            {values[lang] === null ? unavailable : c[languages[lang]]}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Mandala() {
  return (
    <svg
      className="names-mandala"
      aria-hidden="true"
      viewBox="0 0 192 192"
      fill="none"
      stroke="currentColor"
    >
      <circle cx="96" cy="96" r="92" />
      <circle cx="96" cy="96" r="75" />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30} 96 96)`}>
          <ellipse cx="96" cy="50" rx="11" ry="43" />
          <circle cx="96" cy="10" r="2" fill="currentColor" stroke="none" />
          <circle cx="118" cy="12" r="2" fill="currentColor" stroke="none" />
        </g>
      ))}
    </svg>
  );
}

export function LotusPot() {
  return (
    <svg className="names-lotus-pot" aria-hidden="true" viewBox="0 0 64 64">
      <circle
        cx="32"
        cy="32"
        r="30.5"
        fill="var(--names-pot)"
        stroke="var(--gold)"
      />
      <g stroke="var(--ink-ill)" strokeWidth="1.4">
        <path
          d="M32 26q-10-3-10-12 8 0 10 9 3-8 10-9-1 8-10 12Z"
          fill="var(--leaf)"
        />
        <circle cx="32" cy="16" r="5.6" fill="var(--paper)" />
        <path d="M24 26h16v4H24z" fill="var(--gold2)" />
        <path d="M23 30c-13 12 1 23 9 23s22-11 9-23Z" fill="var(--gold2)" />
      </g>
      <path d="M20 41q12 4 24 0" fill="none" stroke="var(--orbline)" />
      <circle cx="32" cy="42" r="2.1" fill="var(--paper)" />
    </svg>
  );
}

export function Orb() {
  return <span className="names-orb" aria-hidden="true" />;
}
