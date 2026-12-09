'use client';
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
} from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { SegmentedControl, Sheet } from './components';
import { useTheme } from './theme';
import { GlyphIcon } from './glyph-icon';
export function ThemeToggle({ locale }: { locale: Locale }) {
  const { choice, choose } = useTheme(),
    c = catalogue(locale);
  return (
    <SegmentedControl
      label={c.settingsAppearance}
      value={choice}
      onChange={choose}
      options={[
        { key: 'system', label: c.themeSystem },
        { key: 'light', label: c.themeLight },
        { key: 'dark', label: c.themeDark },
      ]}
    />
  );
}
export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <header className="section-title">
      <h2>{title}</h2>
      {action}
    </header>
  );
}
const fits = {
  harmonious: ['heart', 'dsHarmonious'],
  neutral: ['pause', 'dsNeutral'],
  different: ['swap', 'dsDifferent'],
} as const;
export function FitLabel({
  kind,
  locale,
}: {
  kind: keyof typeof fits;
  locale: Locale;
}) {
  const [icon, key] = fits[kind];
  return (
    <span className="fit-label" data-fit={kind}>
      <GlyphIcon name={icon} size={16} />
      {catalogue(locale)[key]}
    </span>
  );
}
export function ListGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <ul className="list-group" aria-label={label}>
      {children}
    </ul>
  );
}
export function ListRow({
  title,
  description,
  icon,
  end,
  onClick,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  end?: ReactNode;
  onClick?: () => void;
}) {
  const content = (
    <>
      {icon && <span className="row-icon">{icon}</span>}
      <span className="row-copy">
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
    </>
  );
  return (
    <li>
      {onClick ? (
        <button className="list-row" type="button" onClick={onClick}>
          {content}
          <GlyphIcon name="chev" />
        </button>
      ) : (
        <div className="list-row">
          {content}
          {end}
        </div>
      )}
    </li>
  );
}
export function Toggle({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="toggle"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span aria-hidden="true" />
    </button>
  );
}
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly { key: T; label: string; panel: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const id = useId(),
    refs = useRef<(HTMLButtonElement | null)[]>([]);
  return (
    <div>
      <div className="ds-tabs" role="tablist" aria-label={label}>
        {items.map((item, i) => (
          <button
            key={item.key}
            type="button"
            ref={(e) => {
              refs.current[i] = e;
            }}
            id={id + item.key}
            role="tab"
            aria-controls={id + 'panel' + item.key}
            aria-selected={value === item.key}
            tabIndex={value === item.key ? 0 : -1}
            onClick={() => onChange(item.key)}
            onKeyDown={(e) => {
              const targets: Record<string, number> = {
                ArrowRight: (i + 1) % items.length,
                ArrowLeft: (i + items.length - 1) % items.length,
                Home: 0,
                End: items.length - 1,
              };
              if (e.key in targets) {
                e.preventDefault();
                const next = targets[e.key];
                onChange(items[next].key);
                refs.current[next]?.focus();
              }
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          className="ds-panel"
          key={item.key}
          role="tabpanel"
          hidden={item.key !== value}
          tabIndex={0}
          aria-labelledby={id + item.key}
          id={id + 'panel' + item.key}
        >
          {item.panel}
        </div>
      ))}
    </div>
  );
}
type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};
export function TextField({
  label,
  error,
  id: external,
  ...props
}: FieldProps) {
  const generated = useId(),
    id = external || generated;
  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...props}
        id={id}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={
          [props['aria-describedby'], error && id + '-error']
            .filter(Boolean)
            .join(' ') || undefined
        }
      />
      {error && <small id={id + '-error'}>{error}</small>}
    </div>
  );
}
export function DatePicker(props: Omit<FieldProps, 'type'>) {
  return <TextField {...props} type="date" />;
}
export function Select({
  label,
  id: external,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const generated = useId(),
    id = external || generated;
  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      <select {...props} id={id} />
    </div>
  );
}
export function EmptyState({
  title,
  children,
  icon,
  heading = 'h3',
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  heading?: 'h2' | 'h3';
}) {
  const Heading = heading;
  return (
    <div className="empty-state">
      {icon}
      <Heading>{title}</Heading>
      {children}
    </div>
  );
}
type ToastAction = { label: string; onClick: () => void };
export function Toast({
  message,
  action,
}: {
  message: string;
  action?: ToastAction;
}) {
  return (
    <div className={'ds-toast' + (message ? ' visible' : '')} role="status">
      {message}
      {message && action && (
        <button onClick={action.onClick} type="button">
          {action.label}
        </button>
      )}
    </div>
  );
}
const ToastContext = createContext<
  ((text: string, action?: ToastAction) => void) | null
>(null);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; action?: ToastAction }>();
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(undefined),
      toast.action ? 6000 : 4000,
    );
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext.Provider value={(text, action) => setToast({ text, action })}>
      {children}
      <Toast
        message={toast?.text || ''}
        action={
          toast?.action && {
            label: toast.action.label,
            onClick: () => {
              toast.action?.onClick();
              setToast(undefined);
            },
          }
        }
      />
    </ToastContext.Provider>
  );
}
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('ToastProvider required');
  return show;
}
export function Avatar({
  name,
  size = 'md',
}: {
  name: string;
  size?: 'sm' | 'md' | 'xl';
}) {
  return (
    <span aria-hidden="true" className={'ds-avatar ' + size}>
      {Array.from(name.trim())[0]}
    </span>
  );
}
export function ProfileSwitcher({
  open,
  onClose,
  profiles,
  selected,
  onSelect,
  locale,
  onAdd,
  addLabel,
  showDetails = false,
  manageHref,
}: {
  open: boolean;
  onClose: () => void;
  profiles: readonly { id: string; name: string; relation?: string; detail?: string }[];
  selected: string;
  onSelect: (id: string) => void;
  locale: Locale;
  onAdd?: () => void;
  addLabel?: string;
  showDetails?: boolean;
  manageHref?: string;
}) {
  const c = catalogue(locale);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={showDetails ? c.homeFigWhoseDay : c.dsSwitch}
      closeLabel={c.devGalleryClose}
    >
      <div className="profile-options" data-details={showDetails || undefined}>
        {profiles.map((p) => (
          <button
            type="button"
            key={p.id}
            aria-pressed={p.id === selected}
            onClick={() => {
              onSelect(p.id);
              onClose();
            }}
          >
            <Avatar name={p.name} size="sm" />
            {showDetails ? <span>
              <strong>{[p.name, p.relation].filter(Boolean).join(' · ')}</strong>
              {p.detail && <small>{p.detail}</small>}
            </span> : p.name}
            {p.id === selected && (showDetails ? <span>{c.peopleActive}</span> : <GlyphIcon name="check2" />)}
          </button>
        ))}
        {onAdd && addLabel && (
          <button type="button" onClick={onAdd}>
            {showDetails && <span aria-hidden="true">+</span>}{addLabel}
          </button>
        )}
        {manageHref && <a href={manageHref}>{c.homeFigManageProfiles}</a>}
      </div>
    </Sheet>
  );
}
