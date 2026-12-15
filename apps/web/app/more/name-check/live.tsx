'use client';

import { useEffect, useState } from 'react';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon, ProfileSwitcher } from '@bhava360/ui';
import type { NameDecisionDTO } from '../../../../api/src/consumer/name-decision';
import { deviceSession, invalidateDevice } from '../../../lib/consumer-device';
import { consumerFetch } from '../../../lib/consumer-fetch';
import { useDailyView } from '../../../lib/use-daily-view';
import { AccountStatus } from '../account-status';
import { useAccount } from '../account';
import { ToolsShell, toolsHref, useToolsOffline } from '../tools-shell';
import { nameDisplay } from './display';
import { NameCheck, type NameType } from './view';

type Choice = { name: string; nameType: NameType; confirmedLatin?: string };
type View = { state: 'loading' | 'ready'; response?: NameDecisionDTO };
const initial: View = { state: 'loading' };

export function LiveNameCheck({ locale }: { locale: Locale }) {
  const c = catalogue(locale);
  const account = useAccount(locale);
  const profile = account.profiles.find(item => item.id === account.active);
  const id = profile?.id;
  const defaultName = profile?.display_name;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<Choice>();
  const [switcher, openSwitcher] = useState(false);
  const offline = useToolsOffline();
  const [view, setView] = useDailyView(initial, 'name-check', locale);
  const visibleId = id ?? (offline ? deviceSession()?.active_profile_id : null);
  const current = view.response?.profileId === visibleId ? view.response : undefined;
  const preview = current && 'preview' in current ? current.preview : undefined;
  const result = current && 'result' in current ? current.result : undefined;

  useEffect(() => {
    if (!id || !defaultName || offline) return;
    const checked = choice ?? { name: defaultName, nameType: 'person' };
    const controller = new AbortController();
    const { signal } = controller;
    setBusy(true);
    setFailed(false);
    void (async () => {
      try {
        const response = await consumerFetch('decisions?' + new URLSearchParams({ lang: locale }), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...checked, kind: 'name', profileId: id }),
          signal,
        });
        if (signal.aborted) return;
        if (response.status === 401 || response.status === 409) {
          invalidateDevice();
          account.refresh();
        }
        if (!response.ok) throw response.status;
        const data: NameDecisionDTO = await response.json();
        if (!signal.aborted && data.profileId === id) setView({ state: 'ready', response: data });
      } catch {
        if (!signal.aborted) setFailed(true);
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    })();
    return () => controller.abort();
  }, [id, defaultName, choice, locale, offline, setView]);

  const add = () => window.location.assign(toolsHref('/more/me/family', locale));
  if (account.status !== 'ready' && !result) return <ToolsShell title={c.toolsNameCheck} locale={locale} back="/more">
    <AccountStatus status={account.status} locale={locale} retry={account.refresh} />
    {account.status === 'empty' && <a className="button primary" href={toolsHref('/more/me/family', locale)}>{c.addProfile}</a>}
  </ToolsShell>;

  return <>
    <NameCheck key={id ?? result?.name} locale={locale} entry={choice?.name ?? result?.name ?? defaultName}
      result={result ? nameDisplay(result, locale) : undefined} offline={offline} preview={preview}
      busy={busy && !offline} error={failed && !offline ? c.homeLiveError : undefined}
      onCheck={(name, nameType) => setChoice({ name, nameType,
        confirmedLatin: preview && (choice?.name ?? defaultName) === name ? preview : undefined })}
      action={<button type="button" onClick={() => openSwitcher(true)} disabled={offline} aria-label={brandsCatalogue(locale).text('brandsSwitchProfile')}>
        <GlyphIcon name="swap" size={20} />
      </button>} />
    <ProfileSwitcher locale={locale} open={switcher} onClose={() => openSwitcher(false)} selected={id ?? ''}
      profiles={account.profiles.map(item => ({ id: item.id, name: item.display_name }))}
      onSelect={selected => { setChoice(undefined); void account.select(selected); }} onAdd={add} addLabel={c.addProfile} />
  </>;
}
