import { catalogue, type Locale } from '@bhava360/i18n';
import { Avatar, Button, Card, ToneTag } from '@bhava360/ui';
import { FlowHero, type LabelledTone } from '../../compatibility/flow';

export type FamilyRow = { id: string; name: string; label: string; detail: string; badge?: string };
export type FamilyDay = {
  title: string;
  date: string;
  heading: string;
  tone?: LabelledTone;
  toneLabel?: string;
  detail?: string | null;
  rows: { title: string; detail?: string; tone?: LabelledTone }[];
};

export function FamilyList({ locale, rows, onMember, onAdd, onCompare, disabled }: {
  locale: Locale; rows: FamilyRow[]; onMember: (id: string) => void;
  onAdd: () => void; onCompare: () => void; disabled?: boolean;
}) {
  const c = catalogue(locale);
  return <>
    <h1 className="sr-only">{c.familyFriends}</h1>
    <p>{c.familyIntro}</p>
    {rows.length ? <Card><ul className="cf-family-profiles">{rows.map(row => <li key={row.id} className="cf-row">
      <button type="button" className="cf-row-button" onClick={() => onMember(row.id)} disabled={disabled}>
        <span className="cf-person">
          <Avatar name={row.name} size="md" />
          <span><strong>{row.label}</strong><br /><small>{row.detail}</small></span>
        </span>
      </button>
      {row.badge && <span className="cf-pill">{row.badge}</span>}
    </li>)}</ul></Card> : null}
    <div className="cf-actions">
      <Button onClick={onAdd} disabled={disabled}>{c.familyAdd}</Button>
      <Button variant="ghost" onClick={onCompare}>{c.matchCheck}</Button>
    </div>
  </>;
}

export function FamilyDayView({ locale, day, switchLabel, compareLabel, onSwitch, onCompare, disabled }: {
  locale: Locale; day: FamilyDay; switchLabel: string; compareLabel: string;
  onSwitch: () => void; onCompare: () => void; disabled?: boolean;
}) {
  const c = catalogue(locale);
  const rows = day.rows.filter(row => row.detail || row.tone);
  return <>
    <FlowHero locale={locale} eyebrow={day.date} heading={day.heading} tone={day.tone} label={day.toneLabel}>
      {day.detail && <p>{day.detail}</p>}
      {!day.detail && !day.tone && !rows.length && day.heading === day.title && <p>{c.homeV15Unavailable}</p>}
    </FlowHero>
    {!!rows.length && <Card>{rows.map(row => <div key={row.title} className="cf-row">
      <div><h2>{row.title}</h2>{row.detail && <p>{row.detail}</p>}</div>
      {row.tone && <ToneTag tone={row.tone} locale={locale} />}
    </div>)}</Card>}
    <div className="cf-actions">
      <Button onClick={onSwitch} disabled={disabled}>{switchLabel}</Button>
      <Button variant="ghost" onClick={onCompare}>{compareLabel}</Button>
    </div>
  </>;
}
