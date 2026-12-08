'use client';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from './glyph-icon';
import { AIBadge } from './notes';
import { Icon } from './icons';
export const tones = ['Supportive', 'Steady', 'Take care'] as const;
export type Tone = (typeof tones)[number];
const toneKeys = {
  Supportive: 'supportive',
  Steady: 'steady',
  'Take care': 'takeCare',
} as const;
export function ToneTag({
  tone,
  locale,
  size = 'pill',
  meaning,
}: {
  tone: Tone;
  locale: Locale;
  size?: 'pill' | 'banner';
  meaning?: ReactNode;
}) {
  const key = toneKeys[tone];
  if (!key) throw new RangeError('Unknown tone');
  return (
    <span data-testid="ToneTag" data-tone={key} className={'tone ' + size}>
      <Icon name={tone} />
      <strong>{catalogue(locale)[key]}</strong>
      {size === 'banner' && meaning && (
        <span className="meaning">{meaning}</span>
      )}
    </span>
  );
}
export function Card({
  title,
  link,
  children,
}: {
  title?: string;
  link?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section data-testid="Card" className="card">
      {title && (
        <header className="card-title">
          <h2>{title}</h2>
          {link}
        </header>
      )}
      {children}
    </section>
  );
}
type Click = { children: ReactNode; onClick?: () => void; disabled?: boolean };
export function Chip({
  children,
  onClick,
  lang,
  selected = false,
  disabled = false,
}: Click & { selected?: boolean; lang?: string }) {
  return onClick || disabled ? (
    <button
      lang={lang}
      data-testid="Chip"
      className="chip"
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  ) : (
    <span lang={lang} data-testid="Chip" className="chip">
      {children}
    </span>
  );
}
export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost';
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-testid="Button"
      className={'button ' + variant}
      {...props}
    />
  );
}
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  const name = useId();
  return (
    <div
      data-testid="SegmentedControl"
      className="segments"
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => (
        <label key={o.key}>
          <input
            type="radio"
            name={name}
            checked={value === o.key}
            onChange={() => onChange(o.key)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </div>
  );
}
export function AIText({
  children,
  label,
}: {
  children?: string;
  label: string;
}) {
  return children?.trim() ? (
    <p data-testid="AIText" className="ai-text">
      <AIBadge label={label} />
      {children}
    </p>
  ) : null;
}
type AppBarProps =
  | ({
      variant?: 'home';
      addLabel: string;
      bellLabel: string;
      bellDescription?: string;
      onAdd: () => void;
      onBell: () => void;
    } & (
      | {
          profile: string;
          initial: string;
          onProfile: () => void;
          appName?: never;
        }
      | { appName: string; profile?: never; initial?: never; onProfile?: never }
    ))
  | {
      variant: 'page';
      title: string;
      backLabel: string;
      onBack: () => void;
      action?: ReactNode;
    };
export function AppBar(props: AppBarProps) {
  if (props.variant === 'page')
    return (
      <header className="appbar ds-bar" data-testid="AppBar">
        <button aria-label={props.backLabel} onClick={props.onBack}>
          <GlyphIcon name="back" />
        </button>
        <strong className="display">{props.title}</strong>
        {props.action}
      </header>
    );
  const { profile, initial, addLabel, bellLabel, onProfile, onAdd, onBell } =
    props;
  return (
    <div data-testid="AppBar" className="appbar ds-bar">
      {props.appName !== undefined ? (
        <strong className="shell-brand display">{props.appName}</strong>
      ) : (
        <button onClick={onProfile}>
          <b>{initial}</b>
          {profile}
          <Icon name="down" />
        </button>
      )}
      <button aria-label={addLabel} onClick={onAdd}>
        <Icon name="plus" size={16} />
      </button>
      <button aria-label={bellLabel} aria-description={props.bellDescription}
        data-unread={props.bellDescription ? true : undefined} onClick={onBell}>
        <Icon name="bell" size={16} />
      </button>
    </div>
  );
}
export function Hero({
  bar,
  greeting,
  detail,
  art,
}: {
  bar?: ReactNode;
  greeting: ReactNode;
  detail: ReactNode;
  art: ReactNode;
}) {
  return (
    <header data-testid="Hero" className="hero">
      {bar}
      <div className="hero-copy">
        <h1>{greeting}</h1>
        <p>{detail}</p>
      </div>
      <div className="hero-art">{art}</div>
    </header>
  );
}
export const navItems = ['home', 'chart', 'planning', 'ask', 'more'] as const;
export type NavItem = (typeof navItems)[number];
export function BottomNav({
  labels,
  label,
  active,
  hrefs,
  onChange,
  floating = false,
}: {
  labels: Record<NavItem, string>;
  label: string;
  active?: NavItem;
  floating?: boolean;
} & (
  | { hrefs: Record<NavItem, string>; onChange?: never }
  | { hrefs?: never; onChange: (item: NavItem) => void }
)) {
  return (
    <nav
      data-testid="BottomNav"
      aria-label={label}
      className={'bottom-nav' + (floating ? ' floating' : '')}
    >
      {navItems.map((i) => {
        const content = (
          <>
            <GlyphIcon
              name={i === 'planning' ? 'nav-plan' : `nav-${i}`}
              size={21}
            />
            {labels[i]}
          </>
        );
        const current = active === i ? 'page' : undefined;
        return hrefs ? (
          <a key={i} href={hrefs[i]} aria-current={current}>
            {content}
          </a>
        ) : (
          <button
            key={i}
            type="button"
            aria-current={current}
            onClick={() => onChange(i)}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}
export type WeekDay = {
  label: string;
  date: number;
  accessibleDate: string;
  tone: Tone;
};
export function WeekStrip({
  days,
  selected,
  onSelect,
  locale,
}: {
  days: readonly WeekDay[];
  selected: number;
  onSelect: (index: number) => void;
  locale: Locale;
}) {
  return (
    <div data-testid="WeekStrip" className="week-strip">
      {days.map((d, i) => (
        <button
          key={d.accessibleDate}
          onClick={() => onSelect(i)}
          aria-pressed={i === selected}
          data-tone={toneKeys[d.tone]}
          aria-description={d.accessibleDate}
        >
          <span>{d.label}</span>
          <b>{d.date}</b>
          <Icon name={d.tone} />
          <small>{catalogue(locale)[toneKeys[d.tone]]}</small>
        </button>
      ))}
    </div>
  );
}
import type { Area } from './areas';
export function AreaTile({
  areaKey,
  label,
  tone,
  children,
  note,
}: {
  areaKey: Area;
  label: string;
  tone?: ReactNode;
  children: ReactNode;
  note?: string;
}) {
  return (
    <article
      data-testid="AreaTile"
      className="tile"
      style={{ background: 'var(--area-' + areaKey + ')' }}
    >
      <h3>{label}</h3>
      {tone}
      <p>{children}</p>
      {note && <small>{note}</small>}
    </article>
  );
}
export function InfoRow({
  kind,
  label,
  value,
}: {
  kind: 'clock' | 'avoid';
  label: string;
  value: string;
}) {
  return (
    <div data-testid="InfoRow" className="info-row" data-kind={kind}>
      <span>
        <Icon name={kind} />
        {label}
      </span>
      <b>{value}</b>
    </div>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <aside data-testid="Note" className="note">
      {children}
    </aside>
  );
}
export function Skeleton({ label, retry, locale, initialMessage, children }: {
  label: string;
  retry?: () => void;
  locale?: Locale;
  initialMessage?: string;
  children?: ReactNode;
}) {
  const [phase, setPhase] = useState(0);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setPhase(0);
    if (!locale) return;
    const slow = window.setTimeout(() => setPhase(1), 5_000);
    const timedOut = window.setTimeout(() => setPhase(2), 20_000);
    return () => {
      window.clearTimeout(slow);
      window.clearTimeout(timedOut);
    };
  }, [label, attempt, locale]);
  if (!locale) return (
    <div data-testid="Skeleton" role="status" aria-label={label} className="skeleton">
      <i aria-hidden="true" /><i aria-hidden="true" />
    </div>
  );
  const c = catalogue(locale);
  return (
    <div data-testid="Skeleton" className="skeleton">
      <div role="status" aria-label={phase ? undefined : label}>
        {children}
        <span>{phase ? c.stillLoading : initialMessage ?? c.loadingContent}</span>
        {!children && <><i aria-hidden="true" /><i aria-hidden="true" /></>}
      </div>
      {phase === 2 && retry && <Button variant="secondary" onClick={() => {
        setAttempt(value => value + 1);
        retry();
      }}>{c.homeLiveRetry}</Button>}
    </div>
  );
}
export function ComingSoon({
  title,
  icon,
  text,
  areaKey,
  heading: Heading = 'h3',
}: {
  heading?: 'h2' | 'h3';
  title: string;
  icon: ReactNode;
  text: string;
  areaKey: Area;
}) {
  return (
    <section
      data-testid="ComingSoon"
      className="coming"
      style={{ background: 'var(--area-' + areaKey + ')' }}
    >
      {icon}
      <div>
        <Heading>{title}</Heading>
        {text}
      </div>
    </section>
  );
}
export function Sheet({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      data-testid="Sheet"
      ref={ref}
      className="sheet"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return;
        const controls = Array.from(
          ref.current!.querySelectorAll<HTMLElement>(
            'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
          ),
        ).filter((el) => el.getClientRects().length);
        if (e.shiftKey && document.activeElement === controls[0]) {
          e.preventDefault();
          controls.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === controls.at(-1)) {
          e.preventDefault();
          controls[0]?.focus();
        }
      }}
    >
      <div>
        <header className="sheet-heading">
          <h2 id={id}>{title}</h2>
          <Button variant="ghost" aria-label={closeLabel} onClick={onClose}>
            <span aria-hidden="true">×</span>
          </Button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
