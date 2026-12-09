'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Card, Sheet } from '@bhava360/ui';
import { PlacePicker, type PlaceSelection } from '../more/me/place-picker';

export function TimingLocation({ locale, city, open, close, onSave, savedCity }: {
  locale: Locale;
  city?: string;
  open: boolean;
  close: () => void;
  onSave?: (city: string) => void;
  savedCity?: string;
}) {
  const c = catalogue(locale);
  const [search, setSearch] = useState(false);
  const [value, setValue] = useState('');
  const [selection, setSelection] = useState<PlaceSelection>();
  const dismiss = () => {
    setSearch(false);
    setValue('');
    setSelection(undefined);
    close();
  };
  return <Sheet open={open} title={c.homeFigLocation} closeLabel={c.closeSheet} onClose={dismiss}>
    {open && <div className="v14-sheet">
      <p>{c.homeFigLocationLead}</p>
      <Card>
        <strong>{city ?? c.comingSoon}</strong>
        {savedCity && city && <p>{c.homeTimesPlaceFor.replace('{place}', city)}</p>}
        <p>{c.homeFigCurrentCity}{savedCity && ' · ' + savedCity}</p>
        <button type="button" disabled className="v14-chip">{c.homeFigUseLocation} · {c.comingSoon}</button>
        <p>{c.homeFigCityLocal}</p>
        {search ? <PlacePicker locale={locale} value={value} selection={selection} cityOnly
          onChange={(label, place) => { setValue(label); setSelection(place); }} />
          : <button type="button" className="v14-chip" onClick={() => setSearch(true)}>{c.homeFigPickCity}</button>}
      </Card>
      <button type="button" className="v14-picker-save" disabled={search && !selection} onClick={() => {
        if (selection) onSave?.(value);
        dismiss();
      }}>{c.homeV13Done}</button>
    </div>}
  </Sheet>;
}

export function WhyAnswer({ locale, reasons, open, close }: {
  locale: Locale;
  reasons?: string[];
  open: boolean;
  close: () => void;
}) {
  const c = catalogue(locale);
  return <Sheet open={open} title={c.homeFigWhyTitle} closeLabel={c.closeSheet} onClose={close}>
    <div className="v14-sheet">
      <p>{c.homeFigWhyLead}</p>
      {reasons?.length ? <ul>{reasons.map(reason => <li key={reason}>{reason}</li>)}</ul> : <p>{c.comingSoon}</p>}
      <p><small>{c.homeFigWhyFoot}</small></p>
      <button type="button" className="v14-picker-save" onClick={close}>{c.homeFigGotIt}</button>
    </div>
  </Sheet>;
}

export function ShareToday({ locale, open, close, heading, line, next, onShare }: {
  locale: Locale;
  open: boolean;
  close: () => void;
  heading?: string;
  line?: string;
  next?: string;
  onShare: (action: 'whatsapp' | 'copy' | 'more') => void;
}) {
  const c = catalogue(locale);
  return <Sheet open={open} onClose={close} title={c.homeV14Share} closeLabel={c.closeSheet}>
    <div className="v14-sheet">
      <Card>
        <strong>{heading ?? c.appName}</strong>
        <p>{line ?? c.comingSoon}</p>
        {next && <p>{next}</p>}
      </Card>
      <small>{c.homeFigSharePrivacy}</small>
      <div className="v14-area-chips">
        <button type="button" className="v14-chip" onClick={() => onShare('whatsapp')}>{c.homeFigWhatsApp}</button>
        <button type="button" className="v14-chip" onClick={() => onShare('copy')}>{c.homeFigCopyLink}</button>
        <button type="button" className="v14-chip" onClick={() => onShare('more')}>{c.navMore}</button>
      </div>
    </div>
  </Sheet>;
}

export type ReminderLead = 20 | 60 | 'morning';

export function ReminderSet({ locale, open, close, title, when, window, lead, setLead, save, remove }: {
  locale: Locale;
  open: boolean;
  close: () => void;
  title?: string;
  when?: string;
  window?: string;
  lead: ReminderLead;
  setLead: (lead: ReminderLead) => void;
  save: () => void;
  remove: () => void;
}) {
  const c = catalogue(locale);
  const leads = [[20, c.homeFigReminder20], [60, c.homeFigReminder60], ['morning', c.homeFigReminderMorning]] as const;
  return <Sheet open={open} onClose={close} title={c.homeFigReminderSet} closeLabel={c.closeSheet}>
    <div className="v14-sheet">
      <Card>
        {when && <p>{when}</p>}
        <strong>{title ?? c.comingSoon}</strong>
        {window && <p>{c.homeFigReminderBody.replace('{window}', window)}</p>}
      </Card>
      <div className="v14-area-chips">{leads.map(([value, label]) =>
        <button key={value} type="button" className="v14-chip" aria-pressed={lead === value} onClick={() => setLead(value)}>{label}</button>)}</div>
      <div className="v14-area-chips">
        <button type="button" className="v14-picker-save" onClick={save}>{c.homeV13Done}</button>
        <button type="button" className="v14-chip" onClick={remove}>{c.homeFigRemoveReminder}</button>
      </div>
    </div>
  </Sheet>;
}
