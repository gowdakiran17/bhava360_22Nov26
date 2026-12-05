'use client';

import { useState, type RefObject } from 'react';
import { Sheet } from '@bhava360/ui';
import { SaveReport } from './saved';
import { ReportActionIcon } from './action-icon';
import type { ReportProps } from './display';

export function useReportActions(c: ReportProps['c'], content: RefObject<HTMLElement | null>) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState('');
  function close() {
    setOpen(false);
    setResult('');
  }
  async function copy(link: boolean) {
    const location = new URL(window.location.href);
    const lang = location.searchParams.get('lang');
    const reportLink = location.origin + location.pathname
      + (lang ? '?' + new URLSearchParams({ lang }) : '');
    const text = link ? reportLink : content.current?.innerText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setResult(c.reportLiveCopied);
    } catch {
      setResult(c.reportLiveCopyFailed);
    }
  }
  function print() {
    close();
    window.print();
  }
  return { open, show: () => setOpen(true), close, copy, print, result };
}

export function ReportActions({ c, actions, reportId, profileId }: Pick<ReportProps, 'c'> & {
  reportId: string;
  profileId?: string;
  actions: ReturnType<typeof useReportActions>;
}) {
  return (
    <div className="reports-panel reports-share">
      <div>
        <button type="button" className="reports-primary" onClick={actions.show}>
          <ReportActionIcon kind="share" size={16} />
          {c.reportsShare}
        </button>
        <button type="button" className="reports-control" onClick={actions.print}>
          <ReportActionIcon kind="pdf" size={16} />
          {c.reportsPDF}
        </button>
        <SaveReport c={c} id={reportId} profileId={profileId} />
      </div>
      <p>{c.reportLiveLocalShare}</p>
      <Sheet open={actions.open} title={c.reportsShare} onClose={actions.close} closeLabel={c.closeSheet}>
        <div className="reports-stack">
          <button type="button" className="reports-control" onClick={() => void actions.copy(false)}>{c.reportLiveCopyText}</button>
          <button type="button" className="reports-control" onClick={() => void actions.copy(true)}>{c.reportLiveCopyLink}</button>
          <button type="button" className="reports-control" onClick={actions.print}>{c.reportsPDF}</button>
          <p role="status">{actions.result}</p>
        </div>
      </Sheet>
    </div>
  );
}
