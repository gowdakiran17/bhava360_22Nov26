'use client';

import { useContext, useState } from 'react';
import { brandsNamesCopy, catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon, Sheet } from '@bhava360/ui';
import { Orb } from './chrome';
import { Inputs, Profile, type Mode } from './inputs';
import { Compare, Results, Shortlist, type Scope } from './results';
import type { DetailName, Name } from './sample';
import { GalleryData } from './gallery-data';
import { Detail, Filters, Share } from './sheets';

export type View = 'input' | 'profile' | 'results' | 'shortlist' | 'compare';
type Dialog = 'filters' | 'share' | DetailName;

export function BabyNames({
  locale,
  initial = 'input',
  root = '/more/baby-names',
}: {
  locale: Locale;
  initial?: View;
  root?: string;
}) {
  const c = catalogue(locale);
  const gallery = useContext(GalleryData);
  const samplePicks = gallery?.compareNames.map(({ en }) => en) ?? [];
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<Mode>('born');
  const [allPadas, setAllPadas] = useState(false);
  const [scope, setScope] = useState<Scope>('exact');
  const [picked, setPicked] = useState<readonly Name[]>(
    samplePicks,
  );
  const [dialog, setDialog] = useState<Dialog>();
  const [notice, setNotice] = useState('');
  const [unfilteredScope, setUnfilteredScope] = useState<'exact' | 'all'>(
    'exact',
  );

  function localize(url: string) {
    return url + (url.includes('?') ? '&' : '?') + 'lang=' + locale;
  }

  const routes = {
    home: localize('/'),
    chart: localize('/chart'),
    planning: localize('/planning'),
    ask: localize('/ask'),
    more: localize('/more'),
  };

  function move(next: View) {
    setDialog(undefined);
    setNotice('');
    setView(next);
    window.scrollTo(0, 0);
  }

  function changeScope(next: Scope) {
    setScope(next);
    if (next !== 'filtered') setUnfilteredScope(next);
  }

  function showDialog(name: Dialog) {
    window.scrollTo(0, 0);
    setDialog(name);
  }

  function openName(name: string) {
    if (name === 'Rajeev' || name === 'Raghav') showDialog(name);
    else setNotice(name);
  }

  function pick(name: Name) {
    if (picked.includes(name))
      setPicked(picked.filter((item) => item !== name));
    else if (picked.length < 3) setPicked([...picked, name]);
    else setNotice(c.namesCompareThree);
  }

  function addToCompare(name: DetailName) {
    if (!picked.includes(name)) {
      if (picked.length === 3) {
        setNotice(c.namesCompareThree);
        return;
      }
      setPicked([...picked, name]);
    }
    move('shortlist');
  }

  const backView = {
    results: 'input',
    shortlist: 'results',
    compare: 'shortlist',
  } as const;
  const canGoBack =
    view === 'results' || view === 'shortlist' || view === 'compare';
  const pageTitle =
    view === 'profile'
      ? c.namesBaby
      : view === 'shortlist'
        ? c.namesShortlist
        : view === 'compare'
          ? c.namesCompare
          : c.namesTitle;
  const sheetTitle =
    notice ||
    (dialog === 'filters'
      ? c.namesFilters
      : dialog === 'share'
        ? c.namesShare
        : (dialog ?? ''));

  return (
    <main className="phone-shell names-page" lang={locale} data-view={view}>
      <header className="names-header">
        {canGoBack ? (
          <button
            className="names-back"
            type="button"
            aria-label={c.namesBack}
            onClick={() => move(backView[view])}
          >
            <GlyphIcon name="back" size={25} />
          </button>
        ) : (
          <a className="names-back" aria-label={c.namesBack} href={routes.more}>
            <GlyphIcon name="back" size={25} />
          </a>
        )}
        <h1>{pageTitle}</h1>
        <a className="names-ask" aria-label={c.namesAsk} href={routes.ask}>
          <Orb />
        </a>
      </header>
      <div className="names-content">
        {view === 'input' && (
          <Inputs
            c={c}
            mode={mode}
            setMode={setMode}
            all={allPadas}
            setAll={setAllPadas}
            profileHref={localize(root + '/profile')}
            notice={setNotice}
            showResults={() => {
              changeScope(mode === 'known' && allPadas ? 'all' : 'exact');
              move('results');
            }}
          />
        )}
        {view === 'profile' && (
          <Profile
            c={c}
            resultsHref={localize(root + '?view=results')}
            shortlistHref={localize(root + '?view=shortlist')}
            notice={setNotice}
          />
        )}
        {view === 'results' && (
          <Results
            c={c}
            scope={scope}
            setScope={changeScope}
            openFilters={() =>
              showDialog('filters')
            }
            openShortlist={() => move('shortlist')}
            openName={openName}
            notice={setNotice}
          />
        )}
        {view === 'shortlist' && (
          <Shortlist
            c={c}
            picked={picked}
            pick={pick}
            openName={openName}
            notice={setNotice}
            openShare={() =>
              showDialog('share')
            }
            openCompare={() =>
              samplePicks.every((name) => picked.includes(name))
                ? move('compare')
                : setNotice(c.namesCompare)
            }
          />
        )}
        {view === 'compare' && (
          <Compare
            c={c}
            notice={setNotice}
            openShare={() =>
              showDialog('share')
            }
          />
        )}
        <footer>{c.footer}</footer>
      </div>
      <BottomNav
        floating
        active="more"
        hrefs={routes}
        label={c.navigation}
        labels={{
          home: c.navHome,
          chart: c.navChart,
          planning: c.navPlanning,
          ask: c.navAsk,
          more: c.navMore,
        }}
      />
      <div className="names-dialog" data-sheet={notice ? 'notice' : dialog}>
        <Sheet
          open={!!sheetTitle}
          onClose={() => {
            if (notice) setNotice('');
            else {
              setDialog(undefined);
            }
          }}
          title={sheetTitle}
          closeLabel={c.closeSheet}
        >
          <div hidden={!!notice}>
            {dialog === 'filters' && (
              <Filters
                c={c}
                notice={setNotice}
                apply={() => {
                  changeScope('filtered');
                  setDialog(undefined);
                }}
                clear={() => {
                  changeScope(unfilteredScope);
                  setDialog(undefined);
                }}
              />
            )}
            {dialog === 'share' && (
              <Share c={c} locale={locale} notice={setNotice} />
            )}
            {(dialog === 'Rajeev' || dialog === 'Raghav') && (
              <Detail
                c={c}
                name={dialog}
                notice={setNotice}
                compare={() => addToCompare(dialog)}
              />
            )}
          </div>
          {notice && <p>{brandsNamesCopy(locale).demoContinue}</p>}
        </Sheet>
      </div>
    </main>
  );
}
