'use client';

import { useEffect, useState } from 'react';
import { GlyphIcon } from '@bhava360/ui';
import { addSaved, listSaved, removeSaved, savedChangeEvent, type SavedItems } from '../../saved/store';
import { hubAreas, type ReportProps } from './display';

const titles = {
  ...Object.fromEntries(hubAreas.map(({ slug, title }) => [slug, title])),
  'year-2027': 'reportsFeatured',
  numerology: 'reportsProfile',
  western: 'reportsWesternTitle',
} as Record<string, keyof ReportProps['c']>;

function useSavedReports(profileId?: string) {
  const [view, setView] = useState<{ profileId: string; items: SavedItems['report'][] }>();
  useEffect(() => {
    if (!profileId) return;
    const load = () => setView({ profileId, items: listSaved('report', profileId) });
    load();
    window.addEventListener(savedChangeEvent, load);
    return () => window.removeEventListener(savedChangeEvent, load);
  }, [profileId]);
  return view?.profileId === profileId ? view?.items ?? [] : [];
}

export function SaveReport({ c, profileId, id }: Pick<ReportProps, 'c'> & { profileId?: string; id: string }) {
  const items = useSavedReports(profileId);
  const [failed, setFailed] = useState(false);
  if (!profileId || !Object.hasOwn(titles, id)) return null;
  const saved = items.some(item => item.id === id);
  return (
    <>
      <button type="button" className="reports-control" aria-pressed={saved} onClick={() => {
        setFailed(!addSaved('report', profileId, { id, title: c[titles[id]] }));
      }}>
        <GlyphIcon name="bookmark" size={16} />
        {saved ? c.reportLiveSavedHere : c.reportLiveSave}
      </button>
      {failed && <p role="status">{c.reportLiveSavedError}</p>}
    </>
  );
}

export function SavedReports({ c, localized, profileId }: Pick<ReportProps, 'c' | 'localized'> & { profileId: string }) {
  const [failed, setFailed] = useState(false);
  const items = useSavedReports(profileId).filter(({ id }) => Object.hasOwn(titles, id));
  return (
    <details className="reports-panel reports-section reports-saved">
      <summary className="reports-row">
        <span className="reports-art reports-art-small"><GlyphIcon name="bookmark" size={16} /></span>
        <strong>{c.reportsSaved}</strong>
        <GlyphIcon name="chev" size={14} />
      </summary>
      <section className="reports-stack">
        <h2>{c.reportLiveSavedTitle}</h2>
        {!items.length && <p>{c.reportLiveSavedEmpty}</p>}
        {items.map(({ id }) => (
          <article className="reports-panel reports-area" key={id}>
            <h3>{c[titles[id]]}</h3>
            <div className="reports-saved-actions">
              <a className="reports-control" href={localized('/more/reports/' + id)}>{c.reportLiveOpen}</a>
              <button type="button" className="reports-control" onClick={() => {
                setFailed(!removeSaved('report', profileId, id));
              }}>{c.reportLiveRemove}</button>
            </div>
          </article>
        ))}
        {failed && <p role="status">{c.reportLiveSavedError}</p>}
      </section>
    </details>
  );
}
