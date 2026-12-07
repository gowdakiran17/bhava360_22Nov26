import { useState } from 'react';
import type { Copy, WeekDay } from './display';

export function offsetDay(day: string, offset: number) {
  const value = new Date(day + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

export function yearBound(day: string, years: number) {
  const value = new Date(day + 'T12:00:00Z');
  const month = value.getUTCMonth();
  value.setUTCFullYear(value.getUTCFullYear() + years);
  if (value.getUTCMonth() !== month) value.setUTCDate(0);
  return value.toISOString().slice(0, 10);
}

export function PickDate({ c, date, today, week, submit }: {
  c: Copy; date: string; today: string; week: WeekDay[]; submit: (day: string) => void;
}) {
  const [choice, select] = useState(date);
  const min = yearBound(today, -5);
  const max = yearBound(today, 5);
  const sunday = offsetDay(today, (7 - new Date(today + 'T12:00:00Z').getUTCDay()) % 7);
  return <form className="pan-date-form" onSubmit={event => {
    event.preventDefault();
    if (choice >= min && choice <= max && navigator.onLine) submit(choice);
  }}>
    <div className="pan-date-quick">
      {[[c.today, today], [c.figDateTomorrow, offsetDay(today, 1)], [c.figDateSunday, sunday]].map(([label, day]) =>
        <button key={label} type="button" aria-pressed={choice === day} onClick={() => select(day)}>{label}</button>)}
    </div>
    <div className="pan-date-week">
      {week.map(day => <button key={day.date} type="button" aria-pressed={choice === day.date}
        aria-label={day.label} data-tone={day.tone} onClick={() => select(day.date)}>{day.short}<br />{day.day}</button>)}
    </div>
    <label>{c.panPickDate}
      <input name="date" type="date" value={choice} min={min} max={max} onChange={event => select(event.target.value)} required />
    </label>
    <button type="submit">{c.figDateShow}</button>
  </form>;
}
