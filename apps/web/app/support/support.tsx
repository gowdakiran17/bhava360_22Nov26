'use client';

import { accountPremiumCopy, catalogue, type Locale } from '@bhava360/i18n';
import { Button, Card, Chip } from '@bhava360/ui';
import { consumer, ConsumerError } from '../signin/consumer';
import { useState } from 'react';
import { AccountActions, AccountRow, AccountScreen } from '../more/account-screen';

export function Support({ locale }: { locale: Locale }) {
  const copy = accountPremiumCopy[locale];
  const c = catalogue(locale);
  const [topic, setTopic] = useState<string>();
  const [open, setOpen] = useState<string>();
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'received' | 'signIn' | 'limit' | 'error'>('idle');
  const sending = status === 'sending';
  const answers = [copy['support.day'], copy['support.time'], copy['support.billing']];
  async function send() {
    if (!topic || !message.trim() || sending) return;
    setStatus('sending');
    try {
      await consumer(locale, 'support', { body: { topic, message: message.trim() } });
      setStatus('received');
      setTopic(undefined);
      setMessage('');
    } catch (error) {
      const code = error instanceof ConsumerError ? error.status : 0;
      setStatus(code === 401 ? 'signIn' : code === 429 ? 'limit' : 'error');
    }
  }
  const questions = [copy['support.2'], copy['support.3'], copy['support.4']];
  const topics = [copy['support.7'], copy['support.8'], copy['support.9'], copy['support.10']];

  return <AccountScreen title={copy['support.title']} locale={locale}>
    <Card>
      <h2>{copy['support.1']}</h2>
      {questions.map((question, index) => <div key={question}>
        <AccountRow title={question} onClick={() => setOpen(open === question ? undefined : question)} />
        {open === question && <p>{answers[index]}</p>}
      </div>)}
      <AccountRow title={copy['support.5']} href={'/more/me?view=privacy&lang=' + locale} />
    </Card>
    <h2>{copy['support.6']}</h2>
    <div className="account-chips">
      {topics.map((label, index) => {
        const key = ['chart', 'account', 'payments', 'other'][index];
        return <Chip key={key} disabled={sending} selected={topic === key}
          onClick={() => { setTopic(key); setStatus('idle'); }}>{label}</Chip>;
      })}
    </div>
    <label className="account-fields">
      {copy['support.11']}
      <textarea rows={4} maxLength={2000} disabled={sending} value={message}
        onChange={event => { setMessage(event.target.value); setStatus('idle'); }} placeholder={copy['support.12']} />
    </label>
    <small>{copy['support.safe']}</small>
    <AccountActions>
      <Button loading={sending} disabled={!topic || !message.trim() || sending} onClick={() => void send()}>{copy['support.14']}</Button>
      {status === 'received' && <p role="status">{copy['support.received']}</p>}
      {status === 'signIn' && <a href={'/signin?lang=' + locale}>{c.signIn}</a>}
      {status === 'error' && <p role="alert">{c.meLaneRetry}</p>}
      {status === 'limit' && <p role="alert">{copy['support.limit']}</p>}
    </AccountActions>
  </AccountScreen>;
}
