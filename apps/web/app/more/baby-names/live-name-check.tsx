'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { BabyNameCheckDTO } from '../../../../api/src/consumer/baby-names';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { Note } from './chrome';
import { NameReportSummary, type CheckedName } from './live-name-report';
import { useSoundLabel } from './sound-labels';
import { format } from './copy';

export function LiveNameCheck({ profile, locale, pada, canChoosePada, onReport, onRefreshProfile }: {
  profile: string;
  locale: Locale;
  pada?: number;
  canChoosePada: boolean;
  onRefreshProfile?: () => void;
  onReport: (checked: CheckedName) => void;
}) {
  const c = catalogue(locale);
  const soundLabel = useSoundLabel();
  const [name, setName] = useState('');
  const [check, setCheck] = useState<BabyNameCheckDTO['check']>();
  const [status, setStatus] = useState<'idle' | 'loading' | 'server' | 'unreadable' | 'profile'>('idle');
  const [character, setCharacter] = useState<string>();
  const pending = useRef<AbortController>(null);
  useEffect(() => {
    setCheck(undefined);
    setStatus('idle');
    return () => pending.current?.abort();
  }, [profile, locale, pada]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    setCheck(undefined);
    setStatus('loading');
    try {
      const params = new URLSearchParams({ profile, lang: locale });
      const response = await consumerFetch('baby-names/check?' + params, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, pada }),
        signal: request.signal,
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (request.signal.aborted) return;
        if (response.status === 422 && failure?.error === 'namesCheckUnreadable') {
          const unreadable = typeof failure.character === 'string' ? failure.character : undefined;
          setCharacter(unreadable && /\p{C}/u.test(unreadable)
            ? [...unreadable].map(c => 'U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')).join(' ')
            : unreadable);
          setStatus('unreadable');
        } else {
          setStatus(failure?.error === 'namesCheckProfile' || failure?.error === 'addProfile' ? 'profile' : 'server');
        }
        return;
      }
      const result: BabyNameCheckDTO = await response.json();
      if (request.signal.aborted) return;
      if (result.profileId !== profile || result.check === undefined) throw new Error();
      setCheck(result.check);
      setStatus('idle');
    } catch {
      if (!request.signal.aborted) setStatus('server');
    }
  }

  return <section className="names-check">
    <form className="names-search names-check-form" onSubmit={submit}>
      <input id="names-check-spelling" type="text" maxLength={100} autoComplete="off"
        value={name} aria-label={c.namesCheckName} placeholder={c.namesCheckName} aria-describedby="names-check-hint" onChange={event => {
          pending.current?.abort();
          setName(event.target.value);
          setCheck(undefined);
          setStatus('idle');
        }} />
      <button type="submit" className="names-chip" disabled={!name.trim() || status === 'loading'}>
        {c.namesCheckSubmit}
      </button>
    </form>
    <p className="names-check-hint" id="names-check-hint">{c.namesCheckLatin}</p>
    <div role="status" className="names-check-result">
      {status === 'loading' && <Note>{c.namesCheckLoading}</Note>}
      {status === 'server' && <Note>{c.namesCheckServer}</Note>}
      {status === 'profile' && <Note>{c.namesCheckProfile}{' '}
        {onRefreshProfile && <button className="names-chip" type="button" onClick={onRefreshProfile}>{c.homeLiveRetry}</button>}
      </Note>}
      {status === 'unreadable' && <Note>{character ? format(c.namesCheckCharacter, { character }) : c.namesCheckUnreadable}</Note>}
      {check === null && <Note>{c.namesCheckDisabled}</Note>}
      {check?.report && <NameReportSummary locale={locale} value={{ name: name.trim(), check }}
        onOpen={() => onReport({ name: name.trim(), check })} />}
      {check && !check.report && <>
        {check.sound && check.soundMatch !== null
          ? <Note>{format(check.soundMatch ? c.namesCheckSoundMatch : c.namesCheckSoundDifferent,
              { sound: soundLabel(check.sound) })}</Note>
          : <Note>{check.sound ? c.namesCheckLatin : canChoosePada ? c.namesCheckPickPada : c.namesCheckSoundUnavailable}</Note>}
        {check.nameNumber !== null && check.lifePathNumber !== null
          ? <Note>{format(check.fitsNumerology ? c.namesCheckNumberMatch : c.namesCheckNumberDifferent,
              { name: check.nameNumber, life: check.lifePathNumber })}</Note>
          : <Note>{c.namesCheckNumberUnavailable}</Note>}
        {check.reflection && <Note>{check.reflection}</Note>}
      </>}
    </div>
  </section>;
}
