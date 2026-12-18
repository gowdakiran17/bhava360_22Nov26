'use client';

import { returnToPath, withReturnTo } from '../lib/return-to';
import { StateLink, StateMessage } from './global-states';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Button } from '@bhava360/ui';
import { consumerScope, invalidateDevice, setBackNavigation } from '../lib/consumer-device';

const screens = /^(?:\/|\/(?:ask|chart|planning|practices|more(?:\/(?:brands|reports|compatibility|me))?)(?:\/[^/]+)*)$/;

export function ConsumerNavigation({ locale }: { locale: Locale }) {
  const router = useRouter();
  const path = usePathname();
  const search = useSearchParams()?.toString();
  const sessionDialog = useRef<HTMLDialogElement>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState<{ href: string; phase: number }>();
  const tapped = useRef<HTMLAnchorElement>(null);
  const c = catalogue(locale);

  useEffect(() => {
    const expire = () => setExpired(true);
    window.addEventListener('bhava360:session-expired', expire);
    return () => window.removeEventListener('bhava360:session-expired', expire);
  }, []);

  useEffect(() => {
    if (!consumerScope()) invalidateDevice();
    function open(event: MouseEvent) {
      if (!consumerScope() || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute('download') ||
        anchor.relList.contains('external')) return;
      const destination = new URL(anchor.href);
      if (destination.origin !== location.origin || destination.hash || !screens.test(destination.pathname) ||
        destination.pathname + destination.search === location.pathname + location.search) return;
      event.preventDefault();
      tapped.current?.removeAttribute('data-navigating');
      tapped.current = anchor;
      anchor.setAttribute('data-navigating', '');
      setBackNavigation(false);
      const href = destination.pathname + destination.search + destination.hash;
      setLoading({ href, phase: 0 });
      router.push(href);
    }
    function revealFocus(event: FocusEvent) {
      const target = event.target;
      if (!(target instanceof HTMLElement) || target.closest('.bottom-nav, dialog')) return;
      // Tab can leave a target in the viewport even when the fixed bar covers it.
      requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const nav = document.querySelector('.bottom-nav.floating');
        if (!nav || getComputedStyle(nav).position !== 'fixed' || !nav.getClientRects().length) return;
        if (target.getBoundingClientRect().bottom + 5 > nav.getBoundingClientRect().top) {
          target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        }
      });
    }
    const back = () => setBackNavigation(true);
    document.addEventListener('focusin', revealFocus);
    document.addEventListener('click', open);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('click', open);
      document.removeEventListener('focusin', revealFocus);
      window.removeEventListener('popstate', back);
    };
  }, [router]);

  useEffect(() => {
    tapped.current?.removeAttribute('data-navigating');
    tapped.current = null;
    setLoading(undefined);
  }, [path, search]);

  const href = loading?.href;
  useEffect(() => {
    if (!href) return;
    const advance = (phase: number) => setLoading(current =>
      current?.href === href ? { href, phase } : current);
    const slow = window.setTimeout(() => advance(1), 5_000);
    const timedOut = window.setTimeout(() => advance(2), 20_000);
    return () => {
      window.clearTimeout(slow);
      window.clearTimeout(timedOut);
    };
  }, [href]);

  useEffect(() => {
    if (expired && !sessionDialog.current?.open) sessionDialog.current?.showModal();
  }, [expired]);

  if (expired) return <dialog ref={sessionDialog} onCancel={event => event.preventDefault()} className="state-fullpage state-session" aria-modal="true"
    aria-label={c.stateSessionTitle}>
    <StateMessage icon="lockx" title={c.stateSessionTitle} body={c.stateSessionBody}>
      <StateLink href={withReturnTo('/signin?lang=' + locale, returnToPath(location.pathname + location.search + location.hash))}>
        {c.sessionSignInAgain}
      </StateLink>
    </StateMessage>
  </dialog>;
  if (!loading) return null;
  return (
    <div className="route-loading">
      <div className="route-loading-bar" role="progressbar" aria-label={c.loadingContent} />
      {loading.phase > 0 && <p role="status">{c.stillLoading}</p>}
      {loading.phase === 2 &&
        <Button variant="secondary" onClick={() => location.assign(loading.href)}>{c.homeLiveRetry}</Button>}
    </div>
  );
}
