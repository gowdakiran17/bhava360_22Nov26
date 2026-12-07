'use client';

import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Chip } from '@bhava360/ui';
import { useState } from 'react';
import { AccountActions, AccountRow, AccountScreen } from '../more/account-screen';

export function Support({ locale }: { locale: Locale }) {
  const copy = accountPremiumCopy[locale];
  const c = catalogue(locale);
  const [topic, setTopic] = useState<string>();
  const [open, setOpen] = useState<string>();
  const questions = [copy['support.2'], copy['support.3'], copy['support.4']];
  const topics = [copy['support.7'], copy['support.8'], copy['support.9'], copy['support.10']];

  return <AccountScreen title={copy['support.title']} locale={locale}>
    <Card>
      <h2>{copy['support.1']}</h2>
      {questions.map(question => <div key={question}>
        <AccountRow title={question} onClick={() => setOpen(open === question ? undefined : question)} />
        {open === question && <p>{c.comingSoon}</p>}
      </div>)}
      <AccountRow title={copy['support.5']} href={'/more/me?view=privacy&lang=' + locale} />
    </Card>
    <h2>{copy['support.6']}</h2>
    <div className="account-chips">
      {topics.map((label, index) => <Chip key={index} selected={topic === String(index)}
        onClick={() => setTopic(String(index))}>{label}</Chip>)}
    </div>
    <label className="account-fields">
      {copy['support.11']}
      <textarea rows={4} placeholder={copy['support.12']} />
    </label>
    <small>{copy['support.13']}</small>
    <AccountActions><Button disabled>{copy['support.14']}</Button><p role="status">{c.comingSoon}</p></AccountActions>
  </AccountScreen>;
}
