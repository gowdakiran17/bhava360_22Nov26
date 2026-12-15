import { useState } from 'react';
import { horaryCopy, horaryQuestion, type HoraryTopic, type Locale } from '@bhava360/i18n';
import type { HomeDTO } from '../../../api/src/consumer/home';
import './horary.css';

type Options = NonNullable<NonNullable<HomeDTO['feed']>['horary']>;

export function Horary({ options, locale, city, submit }: {
  options: Options; locale: Locale; city: string; submit: (text: string) => boolean;
}) {
  const c = horaryCopy[locale];
  const [kp, setKp] = useState(!options.standard);
  const [topic, setTopic] = useState<HoraryTopic>(options.categories[0]);
  return <details className="ask-horary">
    <summary>{[options.standard && c.title, options.kp && c.kp].filter(Boolean).join(' · ')}</summary>
    <form onSubmit={event => {
      event.preventDefault();
      const number = kp ? Number(new FormData(event.currentTarget).get('number')) : undefined;
      submit(horaryQuestion(locale, topic, number));
    }}>
      <p>{c.place} <strong>{city}</strong></p>
      {options.kp && options.standard && <label>
        <input type="checkbox" checked={kp} onChange={event => setKp(event.target.checked)} /> {c.kp}
      </label>}
      {options.categories.map(key => <label key={key}>
        <input type="radio" name="topic" checked={topic === key} onChange={() => setTopic(key)} />
        {c.questions[key]}
      </label>)}
      {kp && <label>{c.number}
        <input type="number" name="number" min="1" max="249" step="1" required inputMode="numeric" />
      </label>}
      <button type="submit">{c.action}</button>
    </form>
  </details>;
}
