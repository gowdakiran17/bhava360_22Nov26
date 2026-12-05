'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { consumerScope, invalidateDevice, setBackNavigation } from '../lib/consumer-device';

const screens = /^(?:\/|\/(?:ask|chart|planning|more(?:\/(?:brands|reports|compatibility|me))?)(?:\/[^/]+)*)$/;

export function ConsumerNavigation() {
  const router = useRouter();
  useEffect(() => {
    if (!consumerScope()) invalidateDevice();
    function open(event: MouseEvent) {
      if (!consumerScope() || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.download ||
        anchor.hasAttribute('download') || anchor.relList.contains('external')) return;
      const destination = new URL(anchor.href);
      if (destination.origin !== location.origin || destination.hash || !screens.test(destination.pathname) ||
        destination.href === location.href) return;
      event.preventDefault();
      setBackNavigation(false);
      router.push(destination.pathname + destination.search);
    }
    const back = () => setBackNavigation(true);
    document.addEventListener('click', open);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('click', open);
      window.removeEventListener('popstate', back);
    };
  }, [router]);
  return null;
}
