'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { fill } from './chrome';
import './v14.css';

import { areaOptions, areas, type Area, type HomeChoice } from './choice';

type CopyKey = keyof ReturnType<typeof catalogue>;
export function HomePicker({ locale, initial, onSave, editing = false }: {
  locale: Locale;
  initial: HomeChoice;
  editing?: boolean;
  onSave: (choice: HomeChoice) => void;
}) {
  const c = catalogue(locale);
  const [choice, setChoice] = useState(initial);
  const first = choice.areas[0];
  const focus = first && areaOptions[first];
  const toggleArea = (area: Area) => setChoice(previous => {
    if (editing && previous.areas.length >= 3 && !previous.areas.includes(area)) return previous;
    const chosen = previous.areas.includes(area)
      ? previous.areas.filter(item => item !== area)
      : [...previous.areas, area];
    return { areas: chosen, topics: chosen[0] === previous.areas[0] ? previous.topics : [] };
  });
  const toggleTopic = (topic: string) => setChoice(previous => ({
    ...previous,
    topics: previous.topics.includes(topic)
      ? previous.topics.filter(item => item !== topic)
      : [...previous.topics, topic],
  }));

  if (editing) return <div className="v14-sheet">
    <p>{c.homeFigChangeLead}</p>
    <div className="v14-area-chips">{areas.map(area => <button type="button" key={area} className="v14-chip"
      aria-pressed={choice.areas.includes(area)} onClick={() => toggleArea(area)}>{c[`homeV14Chip${areaOptions[area].label}`]}</button>)}</div>
    {focus && <fieldset className="v14-picker-focus">
      <legend>{fill(c.homeFigChangeTopic, { area: c[`homeV14Chip${focus.label}`] })}</legend>
      {focus.topics.map(topic => <button type="button" key={topic} className="v14-chip" aria-pressed={choice.topics.includes(topic)}
        onClick={() => toggleTopic(topic)}>{c[`homeV14Topic${focus.label}${topic}` as CopyKey]}</button>)}
    </fieldset>}
    <button type="button" className="v14-picker-save" onClick={() => onSave(choice)}>{c.dsSave}</button>
  </div>;

  return <section className="v14-picker">
    <div className="v14-picker-rule" aria-hidden="true"><i /><i /><i /></div>
    <h1>{c.homeV14PickTitle}</h1>
    <p>{c.homeV14PickLead}</p>
    <div className="v14-picker-grid" role="group" aria-label={c.homeV14ChipsAria}>
      {areas.map(area => {
        const { label, icon } = areaOptions[area];
        const picked = choice.areas.includes(area);
        return <button key={area} type="button" aria-pressed={picked} onClick={() => toggleArea(area)}>
          <span aria-hidden="true" className="v14-picker-icon">{icon}</span>
          <span className="v14-picker-check" aria-hidden="true">{picked ? '✓' : ''}</span>
          <strong>{c[`homeV14Area${label}`]}</strong>
          <span>{c[`homeV14Area${label}Desc`]}</span>
        </button>;
      })}
    </div>
    {focus && <fieldset className="v14-picker-focus">
      <legend>{fill(c.homeV14PickTopics, { area: c[`homeV14Chip${focus.label}`] })}</legend>
      {focus.topics.map(topic => <button type="button" className="v14-chip" key={topic}
        aria-pressed={choice.topics.includes(topic)} onClick={() => toggleTopic(topic)}>
        {c[`homeV14Topic${focus.label}${topic}` as CopyKey]}
      </button>)}
    </fieldset>}
    <button type="button" className="v14-picker-save" disabled={!first} onClick={() => onSave(choice)}>
      {fill(c.homeV14PickCta, { count: new Intl.NumberFormat(locale).format(choice.areas.length) })}
    </button>
    <p className="v14-picker-note">{c.homeV14PickPerProfile}</p>
    <button type="button" className="today-action" onClick={() => onSave({ areas: [], topics: [] })}>
      {c.homeV14PickSkip}
    </button>
  </section>;
}
