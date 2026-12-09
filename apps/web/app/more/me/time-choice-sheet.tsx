'use client';

import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button, Sheet } from '@bhava360/ui';
import { onboardingCopy } from '../../welcome/onboarding-views';

export type TimeChoice = 'earlier' | 'later';

export function TimeChoiceSheet({ locale, time, pending, disabled, onClose, onConfirm }: {
  locale: Locale;
  time: string;
  pending: boolean;
  disabled?: boolean;
  onClose: () => void;
  onConfirm: (choice: TimeChoice) => void;
}) {
  const t = onboardingCopy(locale);
  const [choice, setChoice] = useState<TimeChoice>();
  const timeLabel = new Intl.DateTimeFormat(locale, { ...(locale === 'en' ? {} : { hourCycle: 'h23' as const }), timeStyle: 'short', timeZone: 'UTC' })
    .format(new Date(`2000-01-01T${time}Z`));
  return <Sheet open title={t('which-time-did-you-mean.title')} closeLabel={catalogue(locale).closeSheet}
    onClose={() => { if (!pending) onClose(); }}>
    <p>{t('which-time-did-you-mean.1')}</p>
    {(['earlier', 'later'] as const).map((option, index) => <label className="onboarding-option" key={option}>
      <input type="radio" name="time-disambiguation" checked={choice === option}
        disabled={pending} onChange={() => setChoice(option)} />
      <span>{t(`which-time-did-you-mean.${option}`).replace('{time}', timeLabel)}
        <small>{t(index === 0 ? 'which-time-did-you-mean.2' : 'which-time-did-you-mean.3')}</small>
      </span>
    </label>)}
    <Button disabled={!choice || disabled} loading={pending} onClick={() => { if (choice) onConfirm(choice); }}>
      {t('which-time-did-you-mean.4')}
    </Button>
  </Sheet>;
}
